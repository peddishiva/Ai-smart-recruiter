// Fetch only the pinned public model assets. No applicant content leaves the server.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const revision = '751bff37182d3f1213fa05d7196b954e230abad9';
const files = {
  'tokenizer_config.json': '9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3',
  'tokenizer.json': 'da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0',
  'onnx/model_quantized.onnx': 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
};
const checksum = async (file) =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
await mkdir('.models', { recursive: true });
for (const [file, digest] of Object.entries(files)) {
  const path = '.models/' + file.split('/').pop();
  if ((await checksum(path).catch(() => null)) === digest) continue;
  const url = 'https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/' + revision + '/' + file;
  const tmp = path + '.' + process.pid + '.tmp';
  try {
    console.log('Downloading ' + file);
    execFileSync(
      'curl',
      [
        '--proto',
        '=https',
        '--proto-redir',
        '=https',
        '--fail',
        '--location',
        '--retry',
        '3',
        '--max-time',
        '180',
        '--output',
        tmp,
        url,
      ],
      { stdio: 'inherit' },
    );
    if ((await checksum(tmp)) !== digest) throw new Error('Unexpected model checksum for ' + file);
    await rename(tmp, path);
  } finally {
    await rm(tmp, { force: true });
  }
}
console.log('MiniLM assets verified. Local semantic search is ready.');
