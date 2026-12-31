import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { jobInput } from './helpers';

const text = Buffer.from('Avery Lane\navery@example.test\n5 years of experience with React and TypeScript.');
const upload = { headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': 'avery.txt' }, data: text };
const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
const interview = { startsAt: tomorrow, durationMinutes: 30, location: 'Room 1', notes: '' };

async function register(request: APIRequestContext) {
  const password = randomUUID();
  const email = randomUUID() + '@example.test';
  const response = await request.post('/api/auth/register', { data: { name: 'Riley Lane', email, password } });
  expect(response.status()).toBe(200);
  return { email, password };
}

test('every job and application route refuses other accounts and signed-out visitors', async ({
  request,
  playwright,
  baseURL,
}) => {
  await register(request);
  const job = (await (await request.post('/api/jobs', { data: jobInput })).json()).id;
  const list = '/api/jobs/' + job + '/applications';
  const { applicationId: id } = await (await request.post(list, upload)).json();
  const record = list + '/' + id;
  expect((await request.patch(record, { data: { note: 'Private note' } })).status()).toBe(200);
  const before = await (await request.get(record)).json();

  const stranger = await playwright.request.newContext({ baseURL });
  const visitor = await playwright.request.newContext({ baseURL });
  try {
    await register(stranger);
    const own = (await (await stranger.post('/api/jobs', { data: jobInput })).json()).id;
    const attempts = (client: APIRequestContext) => [
      client.get('/api/jobs/' + job),
      client.put('/api/jobs/' + job, { data: jobInput }),
      client.delete('/api/jobs/' + job),
      client.get(list),
      client.post(list, upload),
      client.get(record),
      client.get(record + '/resume'),
      client.patch(record, { data: { status: 'rejected' } }),
      client.patch(record, { data: { note: 'Intrusion' } }),
      client.patch(record, { data: { interview } }),
      client.delete(record),
      client.post(record + '/evidence', { data: { query: 'React' } }),
      client.post(list + '/search', { data: { query: 'React', ids: [id] } }),
    ];
    for (const response of await Promise.all(attempts(stranger))) {
      expect(response.status(), response.url()).toBe(404);
      expect(await response.text()).not.toMatch(/Avery|Private note/);
    }
    // A record cannot be reached through a job the stranger does own.
    const through = '/api/jobs/' + own + '/applications';
    expect((await stranger.get(through + '/' + id)).status()).toBe(404);
    expect((await stranger.post(through + '/search', { data: { query: 'React', ids: [id] } })).status()).toBe(404);
    expect(await (await stranger.get('/api/jobs')).json()).toHaveLength(1);
    for (const response of await Promise.all(attempts(visitor))) {
      expect(response.status(), response.url()).toBe(401);
      expect(response.headers()['cache-control']).toContain('no-store');
    }
    expect(await (await request.get(record)).json()).toEqual(before);
  } finally {
    await stranger.dispose();
    await visitor.dispose();
  }
});

test('errors stay generic, uploads stay server scored and signing out ends the session', async ({
  request,
  playwright,
  baseURL,
}) => {
  const { email, password } = await register(request);
  const job = (await (await request.post('/api/jobs', { data: jobInput })).json()).id;
  const list = '/api/jobs/' + job + '/applications';
  const { applicationId: id, candidate } = await (await request.post(list, upload)).json();
  expect(candidate.matchScore).toBe(90);

  const failures = await Promise.all([
    request.post('/api/jobs', { headers: { 'Content-Type': 'application/json' }, data: '{"title": Avery' }),
    request.post('/api/jobs', { data: { ...jobInput, requiredSkills: [] } }),
    request.post(list, upload),
    request.post(list, { ...upload, headers: { ...upload.headers, 'X-Filename': '..%2Favery.txt' } }),
    request.post(list, { ...upload, headers: { ...upload.headers, 'X-Filename': 'broken.pdf' }, data: Buffer.from('%PDF-1.7 Avery') }),
    request.patch(list + '/' + id, { data: { status: 'hired', matchScore: 100 } }),
    request.patch(list + '/' + id, { data: { candidate: { matchScore: 100 } } }),
    request.patch(list + '/' + id, { data: { interview: { ...interview, startsAt: '2020-01-01T00:00:00Z' } } }),
    request.post('/api/auth/login', { data: { email, password: 'wrong ' + password } }),
    request.get('/api/jobs/' + job + '/unknown'),
  ]);
  expect(failures.map((response) => response.status())).toEqual([400, 400, 409, 400, 422, 400, 400, 400, 401, 404]);
  for (const response of failures) {
    const body = await response.text();
    expect(Object.keys(JSON.parse(body))).toEqual(['error']);
    expect(body).not.toMatch(/Avery|[A-Z]:\\|node_modules|\bat .+:\d+|SELECT|sqlite/i);
    expect(body).not.toContain(password);
  }
  expect((await (await request.get(list + '/' + id)).json()).candidate).toMatchObject({ matchScore: 90, status: 'new' });

  // Replaying the old cookie after signing out must fail, not just clearing it in the browser.
  const cookies = (await request.storageState()).cookies;
  expect(cookies[0]).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
  const replay = await playwright.request.newContext({ baseURL, storageState: { cookies, origins: [] } });
  try {
    expect((await replay.get('/api/jobs')).status()).toBe(200);
    expect((await request.post('/api/auth/logout')).status()).toBe(200);
    expect((await replay.get('/api/jobs')).status()).toBe(401);
  } finally {
    await replay.dispose();
  }
});
