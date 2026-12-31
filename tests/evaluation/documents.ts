// Builds small synthetic documents in memory for tests and benchmarks.
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { ZipFile } from 'yazl';

const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

export async function pdf(text: string, pages = 1) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  // The built-in font only covers Latin-1 punctuation.
  const lines = text.replace(/’/g, "'").replace(/[^\n\x20-\x7e\xa0-\xff–—•]/g, '-').split('\n');
  for (let i = 0; i < pages; i++) {
    const page = document.addPage();
    lines.forEach((line, row) => page.drawText(line, { x: 40, y: 780 - row * 16, size: 10, font }));
  }
  return Buffer.from(await document.save());
}

export async function wordDocument(body: string) {
  const archive = new ZipFile();
  archive.addBuffer(
    Buffer.from('<w:document xmlns:w="' + namespace + '"><w:body>' + body + '</w:body></w:document>'),
    'word/document.xml',
  );
  archive.addBuffer(
    Buffer.from('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),
    '[Content_Types].xml',
  );
  archive.end();
  const chunks: Buffer[] = [];
  for await (const chunk of archive.outputStream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

export function docx(text: string) {
  const escape = (line: string) => line.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return wordDocument(
    text
      .split('\n')
      .map((line) => '<w:p><w:r><w:t xml:space="preserve">' + escape(line) + '</w:t></w:r></w:p>')
      .join(''),
  );
}
