import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('changing a password invalidates other sessions and preserves the workspace', async ({
  request,
  playwright,
  baseURL,
}) => {
  const email = randomUUID() + '@example.test';
  const password = randomUUID();
  const next = randomUUID();
  const second = await playwright.request.newContext({ baseURL });
  try {
    const signedUp = await request.post('/api/auth/register', {
      data: { email, name: 'Test Recruiter', password },
    });
    expect(signedUp.ok()).toBeTruthy();
    const created = await request.post('/api/jobs', {
      data: {
        title: 'Test opening',
        description: 'Maintain financial reports',
        requiredSkills: ['Excel'],
        status: 'open',
        employmentType: 'full-time',
      },
    });
    expect(created.status()).toBe(201);
    const login = (value: string) =>
      second.post('/api/auth/login', { data: { email, password: value } });
    expect((await login(password)).status()).toBe(200);
    expect((await second.get('/api/jobs')).status()).toBe(200);
    const change = await request.post('/api/auth/password', {
      data: { currentPassword: password, password: next },
    });
    expect(change.status()).toBe(200);
    expect((await second.get('/api/jobs')).status()).toBe(401);
    expect((await request.get('/api/jobs')).status()).toBe(200);
    expect((await login(password)).status()).toBe(401);
    expect((await login(next)).status()).toBe(200);
    expect(await (await second.get('/api/jobs')).json()).toMatchObject([{ title: 'Test opening' }]);
  } finally {
    await second.dispose();
  }
});
