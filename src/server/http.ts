import { ZodError } from 'zod';

export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export function failure(error: unknown) {
  if (error instanceof Problem) return reply({ error: error.message }, error.status);
  if (error instanceof ZodError)
    return reply({ error: error.issues[0]?.message || 'Check the submitted fields.' }, 400);
  console.error('Recruiting request failed', error instanceof Error ? error.name : 'Unknown error');
  return reply({ error: 'The request could not be completed. Please try again.' }, 500);
}

export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  const fetchSite = req.headers.get('sec-fetch-site');
  const url = new URL(req.url);
  // Next.js can normalize a loopback IP to localhost in the request URL.
  // Only trust the exact loopback host and port the browser actually contacted.
  const host = req.headers.get('host');
  const port = url.port ? ':' + url.port : '';
  const local = ['localhost', '127.0.0.1', '[::1]'];
  const allowedOrigin =
    local.includes(url.hostname) && local.some((name) => host === name + port)
      ? url.protocol + '//' + host
      : url.origin;
  if (
    (origin && origin !== allowedOrigin && origin !== process.env.RECRUITER_ORIGIN) ||
    (fetchSite && !['same-origin', 'none'].includes(fetchSite))
  ) {
    throw new Problem(403, 'Request origin not allowed.');
  }
}

export async function readBytes(req: Request, limit: number) {
  const tooLarge = new Problem(413, 'File or request exceeds the size limit.');
  if (Number(req.headers.get('content-length')) > limit) throw tooLarge;
  if (!req.body) throw new Problem(400, 'Request is empty.');
  const reader = req.body.getReader();
  const pieces: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw tooLarge;
    }
    pieces.push(value);
  }
  if (!length) throw new Problem(400, 'The file or request is empty.');
  return Buffer.concat(pieces, length);
}

export async function readJson(req: Request) {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new Problem(415, 'Expected JSON.');
  }
  const bytes = await readBytes(req, 128 * 1024);
  try {
    return JSON.parse(bytes.toString('utf8')) as unknown;
  } catch {
    throw new Problem(400, 'Malformed JSON.');
  }
}
