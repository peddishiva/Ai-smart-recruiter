import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { provision } from './helpers';

test('account creation, job editor, matching, semantic review, reporting and sign out', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const email = randomUUID() + '@example.test';
  const password = randomUUID();
  const shot = async (name: string) => {
    if (process.env.CAPTURE_UI)
      await page.screenshot({ path: 'test-results/' + name + '.png', fullPage: true });
  };
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await page.evaluate(() => document.fonts.ready);
  await shot('login');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Full name').fill('Morgan Avery');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Start with your first job' })).toBeVisible();
  await shot('dashboard');
  await page.getByRole('link', { name: 'Create job', exact: true }).click();
  await page.getByLabel('Job title').fill('Data Engineer');
  await page.getByLabel('Job description').fill('Develop analytic tools for payment fraud.');
  await page.getByLabel('Required skills').fill('Python, SQL');
  await page.getByLabel('Department').fill('Engineering');
  await page.getByLabel('Location').fill('Hyderabad');
  await shot('create');
  await page.getByRole('button', { name: 'Create job' }).click();
  await expect(page.getByRole('heading', { name: 'Data Engineer' })).toBeVisible();
  const jobId = page.url().split('/').pop();
  const api = '/api/jobs/' + jobId + '/applications';
  const doc = await PDFDocument.create();
  const pdf = doc.addPage();
  pdf.drawText(
    'Alex Smith\nalex@example.test\nData Engineer\nBuilt Python services with SQL.\nTrained a neural network to detect fraudulent card transactions.',
    { size: 12, x: 50, y: 640 },
  );
  const original = Buffer.from(await doc.save());
  const uploaded = await page.request.post(api, {
    headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': 'candidate.pdf' },
    data: original,
  });
  expect(uploaded.status(), await uploaded.text()).toBe(201);
  const record = await uploaded.json();
  expect(record.candidate.matchScore).toBe(100);
  await page.goto('/jobs/' + jobId + '/candidates/' + record.applicationId);
  await expect(page.getByRole('heading', { name: 'Alex Smith' })).toBeVisible();
  if (existsSync('.models/model_quantized.onnx')) {
    await page
      .getByLabel('Search résumé by meaning')
      .fill('machine learning for payment fraud prevention');
    await page.getByRole('button', { name: 'Find passages' }).click();
    await expect(
      page.locator('blockquote').filter({ hasText: 'fraudulent card' }).first(),
    ).toBeVisible();
  }
  await shot('detail');
  await page.getByRole('link', { name: 'Edit job' }).click();
  await page.getByLabel('Required skills').fill('Python, Rust');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Ready for review' })).toBeVisible();
  expect((await (await page.request.get(api)).json())[0].candidate.matchScore).toBe(50);
  await shot('overview');
  await page.goto('/');
  await expect(page.getByText('Alex Smith').first()).toBeVisible();
  await shot('active');
  await page.goto('/reports');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  await shot('reports');
  await page.setViewportSize({ width: 360, height: 810 });
  for (const path of [
    '/',
    '/interviews',
    '/jobs',
    '/reports',
    '/jobs/' + jobId + '/candidates/' + record.applicationId,
  ]) {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      path,
    ).toBeLessThanOrEqual(1);
  }
  await shot('mobile');
  await page.setViewportSize({ width: 1366, height: 840 });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get(api)).status()).toBe(401);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Alex Smith').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('local search finds relevant experience across a whole job without changing match scores', async ({
  page,
}) => {
  test.skip(!existsSync('.models/model_quantized.onnx'), 'Run npm run setup:ai first.');
  const id = await provision(page);
  const endpoint = '/api/jobs/' + id + '/applications';
  for (const text of [
    'Anna Jones\nTrained a neural network to detect fraudulent card transactions.',
    'Jay Miller\nBuilt user interfaces with React and TypeScript.',
  ]) {
    const request = await page.request.post(endpoint, {
      headers: { 'X-Filename': 'document.txt', 'Content-Type': 'application/octet-stream' },
      data: Buffer.from(text),
    });
    expect(request.status()).toBe(201);
  }
  const before = await (await page.request.get(endpoint)).json();
  await page.goto('/jobs/' + id + '/candidates');
  await page.getByText('Find related experience with AI').click();
  await page.getByLabel('Describe experience').fill('machine learning for payment fraud prevention');
  await page.getByRole('button', { name: 'Search résumés' }).click();
  await expect(page.getByText('2 of 2 searched')).toBeVisible();
  await expect(page.locator('blockquote').first()).toContainText('fraudulent card transactions');
  expect(await (await page.request.get(endpoint)).json()).toEqual(before);
});

test('server rejects foreign origin, fabricated analysis, invalid bytes and foreign accounts', async ({
  page,
  browser,
  baseURL,
}) => {
  const id = await provision(page);
  const url = '/api/jobs/' + id + '/applications';
  const fake = await page.request.post(url, { data: { candidate: { matchScore: 100 } } });
  expect(fake.status()).toBe(415);
  const headers = { 'Content-Type': 'application/octet-stream', 'X-Filename': 'sample.pdf' };
  const invalid = await page.request.post(url, {
    headers,
    data: Buffer.from('plain text disguised as pdf'),
  });
  expect(invalid.status()).toBe(422);
  const forged = await page.request.delete('/api/jobs/' + id, {
    headers: { Origin: 'https://foreign.example.test' },
  });
  expect(forged.status()).toBe(403);
  const created = await page.request.post(url, {
    headers: { ...headers, 'X-Filename': 'new.txt' },
    data: Buffer.from('Taylor Lane\nEngineer building web apps with React and TypeScript.'),
  });
  expect(created.status()).toBe(201);
  const other = await browser.newPage({ baseURL });
  await provision(other);
  const record = url + '/' + (await created.json()).applicationId;
  for (const path of [url, record, record + '/resume'])
    expect((await other.request.get(path)).status()).toBe(404);
  expect((await other.request.delete('/api/jobs/' + id)).status()).toBe(404);
  await other.close();
});
