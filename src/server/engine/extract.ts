import { spawn } from 'node:child_process';
import path from 'node:path';

type BinaryType = 'pdf' | 'docx' | 'doc';
const maxCharacters = 150_000;
const headers = {
  pdf: Buffer.from('%PDF-'),
  docx: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  doc: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
};

export class ResumeExtractionError extends Error {}

export async function extractResume(
  bytes: Buffer,
  type: BinaryType | 'txt',
  onOcr?: () => void,
): Promise<string> {
  if (!bytes.length || bytes.length > 10 * 1024 * 1024) {
    throw new ResumeExtractionError('Choose a non-empty file no larger than 10 MB.');
  }
  let raw: string;
  if (type === 'txt') {
    if (bytes.length > maxCharacters * 4) throw tooLong();
    try {
      const bom = bytes.subarray(0, 2).toString('hex');
      const encoding = bom === 'fffe' ? 'utf-16le' : bom === 'feff' ? 'utf-16be' : 'utf-8';
      raw = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    } catch {
      throw new ResumeExtractionError('Save the text file as UTF-8 and try again.');
    }
    if (raw.includes('\0') || /^%PDF-|^PK\u0003\u0004/.test(raw)) {
      throw new ResumeExtractionError('This is not a plain text file. Check the file extension.');
    }
  } else {
    const header = headers[type];
    if (!header || !bytes.subarray(0, header.length).equals(header)) {
      throw new ResumeExtractionError('The file contents do not match the extension. Export it again.');
    }
    raw = await parseDocument(bytes, type, onOcr);
  }

  if (raw.length > maxCharacters) throw tooLong();
  const text = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00ad\u200b\ufeff]/g, '')
    .replace(/[\p{Cc}\p{Cf}]/gu, (char) => (char === '\n' ? '\n' : ' '))
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n[ \n]*/g, '\n')
    .trim();
  if (text.length < 20 || text.replace(/[^\p{L}]/gu, '').length < 5) {
    throw new ResumeExtractionError(
      'Too little readable text. For a scan, use OCR first or upload a text-based résumé.',
    );
  }
  return text;
}

function tooLong() {
  return new ResumeExtractionError('Choose a shorter résumé with at most 150,000 characters.');
}

// Decode binary formats outside the request process. A malformed document can
// block a parser synchronously, so racing it against an in-process timer is unsafe.
const waiting: Array<() => void> = [];
let running = 0;

async function parseDocument(bytes: Buffer, type: BinaryType, onOcr?: () => void) {
  if (running < 2) {
    running++;
  } else {
    if (waiting.length >= 24) {
      throw new ResumeExtractionError('Other files are still processing. Retry in a moment.');
    }
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  try {
    return await decode(bytes, type, onOcr);
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

function decode(bytes: Buffer, type: BinaryType, onOcr?: () => void) {
  return new Promise<string>((resolve, reject) => {
    const worker = path.join(process.cwd(), 'src/server/engine/extract-worker.mjs');
    const child = spawn(process.execPath, ['--max-old-space-size=192', worker], {
      env: { NODE_ENV: 'production', SystemRoot: process.env.SystemRoot, PATH: process.env.PATH },
      windowsHide: true,
      serialization: 'advanced',
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    const timer = setTimeout(
      () => {
        reject(new ResumeExtractionError('Reading took too long. Try a simpler document or text file.'));
        child.kill('SIGKILL');
      },
      type === 'pdf' ? 45_000 : 15_000,
    );
    const fail = () => {
      clearTimeout(timer);
      reject(new ResumeExtractionError('Could not read the document. Export it as PDF, DOCX or TXT.'));
    };
    child.once('error', fail);
    child.once('exit', fail);
    child.once('message', (result: { text?: string; error?: string; ocr?: boolean }) => {
      clearTimeout(timer);
      if (result.ocr) onOcr?.();
      if (result.text !== undefined) resolve(result.text);
      else if (result.error) reject(new ResumeExtractionError(result.error));
      else fail();
      child.kill();
    });
    child.send({ bytes, type, maxCharacters });
  });
}
