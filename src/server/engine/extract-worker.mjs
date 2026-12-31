// One document per short-lived Node process. Only return text or controlled
// messages to the caller, never parser errors or user-supplied filenames.
class DocumentError extends Error {}

process.once('message', async ({ bytes, type, maxCharacters }) => {
  try {
    let text;
    if (type === 'pdf') {
      const result = await readPdf(bytes, maxCharacters);
      if (result.text.length > maxCharacters) throw new DocumentError('Choose a shorter PDF.');
      process.send(result);
      return;
    } else if (type === 'docx') {
      text = await readDocx(bytes);
    } else {
      if (
        bytes.length < 512 ||
        ![9, 12].includes(bytes.readUInt16LE(30)) ||
        bytes.readUInt16LE(32) !== 6 ||
        bytes.readUInt32LE(44) > bytes.length / 512
      ) {
        throw new DocumentError('This Word file is damaged. Export it as a new DOCX.');
      }
      const { default: WordExtractor } = await import('word-extractor');
      const doc = await new WordExtractor().extract(bytes);
      text = [doc.getHeaders(), doc.getBody(), doc.getTextboxes()].join('\n');
    }
    if (text.length > maxCharacters) {
      throw new DocumentError('Choose a shorter résumé with at most 150,000 characters.');
    }
    process.send({ text });
  } catch (error) {
    const message =
      error instanceof DocumentError
        ? error.message
        : error.name === 'PasswordException'
          ? 'Unlock the PDF and upload it again.'
          : 'Unable to read this document. Check that it opens without a password or save it as TXT.';
    process.send({ error: message });
  }
});

async function readPdf(bytes, limit) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: Uint8Array.from(bytes),
    isEvalSupported: false,
    useWorkerFetch: false,
    useWasm: false,
    useSystemFonts: false,
    disableFontFace: true,
    maxImageSize: 12_000_000,
    verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 50) throw new DocumentError('Choose a PDF with at most 50 pages.');
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      let previous;
      for (const item of content.items) {
        if (!('str' in item)) continue;
        if (previous && !previous.hasEOL) {
          const [x, y] = item.transform.slice(4);
          const [prevX, prevY] = previous.transform.slice(4);
          if (Math.abs(y - prevY) > item.height * 0.65) text += '\n';
          else if (x - prevX - previous.width > item.height * 0.15) text += ' ';
        }
        text += item.str + (item.hasEOL ? '\n' : '');
        previous = item;
        if (text.length > limit) throw new DocumentError('Choose a shorter PDF.');
      }
      text += '\n';
      page.cleanup();
    }
    if (text.trim().length >= 20) return { text };
    if (pdf.numPages > 3)
      throw new DocumentError(
        'Local OCR supports up to 3 scanned pages. Upload a text-based PDF instead.',
      );
    return { text: await readScan(pdf), ocr: true };
  } finally {
    await task.destroy();
  }
}

async function readScan(pdf) {
  const { createCanvas } = await import('@napi-rs/canvas');
  const {
    default: { createWorker },
  } = await import('tesseract.js');
  const {
    default: { langPath },
  } = await import('@tesseract.js-data/eng');
  const worker = await createWorker('eng', 1, { langPath, cacheMethod: 'none', gzip: true });
  try {
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const scale = 2000 / Math.max(width, height);
      if (!Number.isFinite(scale) || scale <= 0 || Math.min(width, height) * scale < 100)
        throw new DocumentError('Invalid scanned page dimensions.');
      const viewport = page.getViewport({ scale });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ viewport, canvasContext: canvas.getContext('2d'), annotationMode: 0 }).promise;
      const { data } = await worker.recognize(canvas.toBuffer('image/png'));
      if (data.confidence >= 40) pages.push(data.text);
      page.cleanup();
    }
    const text = pages.join('\n').trim();
    if (text.length < 20)
      throw new DocumentError(
        'OCR could not read this scan. Upload a clearer English scan or text-based résumé.',
      );
    return text;
  } finally {
    await worker.terminate();
  }
}

async function readDocx(bytes) {
  const { default: yauzl } = await import('yauzl');
  const { SaxesParser } = await import('saxes');
  const zip = await new Promise((resolve, reject) => {
    yauzl.fromBuffer(bytes, { lazyEntries: true, strictFileNames: true }, (error, file) =>
      error ? reject(error) : resolve(file),
    );
  });
  try {
    if (zip.entryCount > 1000) throw new DocumentError('This DOCX has too many embedded files.');
    const parts = new Map();
    let remaining = 4 * 1024 * 1024;
    // Read only the document and headers. Never unpack the archive to disk or
    // follow links, relationships, embedded objects or external references.
    await new Promise((resolve, reject) => {
      zip.once('error', reject);
      zip.once('end', resolve);
      zip.on('entry', async (entry) => {
        try {
          if (/^word\/(document|header\d+|footer\d+)\.xml$/.test(entry.fileName)) {
            if (entry.uncompressedSize > remaining || parts.has(entry.fileName)) {
              throw new DocumentError('This DOCX is too complex. Save it as a PDF or text file.');
            }
            const stream = await new Promise((open, fail) =>
              zip.openReadStream(entry, (err, result) => (err ? fail(err) : open(result))),
            );
            const chunks = [];
            for await (const chunk of stream) {
              remaining -= chunk.length;
              if (remaining < 0) throw new DocumentError('The expanded DOCX text is too large.');
              chunks.push(chunk);
            }
            const xml = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
            parts.set(entry.fileName, readWordXml(xml, SaxesParser));
          }
          zip.readEntry();
        } catch (error) {
          reject(error);
        }
      });
      zip.readEntry();
    });
    if (!parts.has('word/document.xml')) throw new DocumentError('Choose a valid Word document.');
    const names = Array.from(parts.keys());
    return [
      ...names.filter((name) => name.startsWith('word/header')),
      'word/document.xml',
      ...names.filter((name) => name.startsWith('word/footer')),
    ]
      .map((name) => parts.get(name))
      .join('\n');
  } finally {
    zip.close();
  }
}

function readWordXml(xml, SaxesParser) {
  const parser = new SaxesParser({ xmlns: true });
  const isWord = (tag) =>
    tag.uri === 'http://schemas.openxmlformats.org/wordprocessingml/2006/main' ||
    tag.uri === 'http://purl.oclc.org/ooxml/wordprocessingml/main';
  let text = '';
  let inText = false;
  let hidden = false;
  let runDepth = 0;
  let deletedDepth = 0;
  // Word writes w:val="0" to switch an inherited setting off.
  const enabled = (tag) => {
    const value = Object.values(tag.attributes).find((item) => item.local === 'val')?.value;
    return !['0', 'false', 'off'].includes(value);
  };
  parser.on('doctype', () => {
    throw new DocumentError('Unsupported Word XML declaration.');
  });
  parser.on('opentag', (tag) => {
    if (!isWord(tag)) return;
    if (tag.local === 'del' || tag.local === 'moveFrom') deletedDepth++;
    if (tag.local === 'r') runDepth++;
    // Outside a run this only hides the paragraph mark, not the paragraph's text.
    if ((tag.local === 'vanish' || tag.local === 'webHidden') && runDepth && enabled(tag)) hidden = true;
    if (tag.local === 't') inText = true;
    if (tag.local === 'tab') text += ' ';
    if (tag.local === 'noBreakHyphen' && !hidden && !deletedDepth) text += '-';
    if (tag.local === 'br' || tag.local === 'cr') text += '\n';
  });
  parser.on('text', (value) => {
    if (inText && !hidden && !deletedDepth) text += value;
  });
  parser.on('closetag', (tag) => {
    if (!isWord(tag)) return;
    if (tag.local === 'del' || tag.local === 'moveFrom') deletedDepth--;
    if (tag.local === 'r') {
      runDepth--;
      hidden = false;
    }
    if (tag.local === 't') inText = false;
    if (tag.local === 'p' || tag.local === 'tc') text += '\n';
  });
  parser.write(xml).close();
  return text;
}
