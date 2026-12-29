import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { provision } from './helpers';

const maya = Buffer.from(
  [
    'Maya Chen',
    'maya@example.test',
    'Frontend Developer',
    '6 years of experience building booking applications in TypeScript, React and Node.js.',
  ].join('\n'),
);

const ari = Buffer.from(
  [
    'Ari Perez',
    'ari@example.test',
    'Data Analyst',
    '2 years of experience preparing quarterly reports in Excel and building SQL dashboards.',
  ].join('\n'),
);

async function noHorizontalOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    )
    .toBeLessThanOrEqual(1);
}

async function openScheduler(page: Page, localTime: string) {
  await page.getByRole('button', { name: 'Schedule interview', exact: true }).click();
  await page.getByLabel('Start date and time').fill(localTime);
  await page.getByLabel('Duration (minutes)').fill('45');
  await page.getByLabel('Location or meeting link').fill('Room 12');
  await page.getByLabel('Interview notes').fill('Bring work sample');
  await page.getByRole('button', { name: 'Save interview' }).click();
}

test('rank a mixed batch, compare résumés and manage independent application records', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const id = await provision(page);
  const list = '/jobs/' + id + '/candidates';
  await page.goto('/jobs/' + id + '/upload');
  const chooser = page.getByLabel('Choose résumé files');
  await chooser.setInputFiles([
    { name: 'high-match-react.txt', mimeType: 'text/plain', buffer: ari },
    { name: 'archive.txt', mimeType: 'text/plain', buffer: maya },
    { name: 'scan.png', mimeType: 'image/png', buffer: Buffer.from('unsupported') },
  ]);
  await expect(page.getByText('Choose a PDF, DOCX, DOC or TXT file.')).toBeVisible();
  await page.getByRole('button', { name: 'Upload 2 résumés' }).click();
  await expect(page.getByText('0 ready · 2 saved · 1 failed')).toBeVisible();
  await chooser.setInputFiles([{ name: 'renamed.txt', mimeType: 'text/plain', buffer: maya }]);
  await page.getByRole('button', { name: 'Upload 1 résumé', exact: true }).click();
  await expect(page.getByText(/already in this job/i)).toBeVisible();
  await expect(page.getByText('0 ready · 2 saved · 2 failed')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await noHorizontalOverflow(page);
  await page.getByRole('link', { name: 'Review candidates', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(list + '$'));
  const matches = page.getByRole('region', { name: 'Applications' }).locator(`a[href^="${list}/"]`);
  await expect(matches).toHaveCount(2);
  await expect(matches.first()).toContainText('Maya Chen');
  await noHorizontalOverflow(page);
  await page.getByRole('searchbox', { name: 'Search candidates' }).fill('ari@example');
  await expect(matches).toHaveCount(1);
  await expect(matches.first()).toContainText('Ari Perez');
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await page.getByLabel('Compare Maya Chen').check();
  await page.getByLabel('Compare Ari Perez').check();
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  const comparison = page.getByRole('dialog', { name: 'Compare candidates' });
  await expect(comparison).toContainText('TypeScript');
  await expect(comparison).toContainText('Unverified');
  await expect(comparison).toContainText('Found');
  await noHorizontalOverflow(page);
  await page.keyboard.press('Escape');
  await expect(comparison).toBeHidden();
  await matches.filter({ hasText: 'Maya Chen' }).click();
  await expect(page.getByRole('heading', { name: 'Maya Chen' })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Shortlist', exact: true }).click();
  await expect(page.getByText('Shortlisted', { exact: true })).toBeVisible();
  await page.getByLabel('Recruiter note', { exact: true }).fill('Ask about the booking application.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByText('Ask about the booking application.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit contact' }).click();
  await page.getByLabel('Phone', { exact: true }).fill('+1 202 555 0147');
  await page.getByRole('button', { name: 'Save contact' }).click();
  await expect(page.getByRole('link', { name: '+1 202 555 0147' })).toHaveAttribute(
    'href',
    'tel:+12025550147',
  );
  const localTime = await page.evaluate(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(14, 0, 0, 0);
    return new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  });
  await openScheduler(page, localTime);
  await expect(page.getByText('Upcoming', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: '+1 202 555 0147' })).toBeVisible();
  await expect(page.getByText('Room 12', { exact: true })).toBeVisible();
  await expect(page.getByText('Ask about the booking application.', { exact: true })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download original' }).click(),
  ]);
  expect(await readFile(await download.path())).toEqual(maya);
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto(list + '?status=interview');
  await expect(matches).toHaveCount(1);
  await expect(matches.first()).toContainText('Maya Chen');
  await page.getByLabel('Filter by stage').selectOption('new');
  await matches.filter({ hasText: 'Ari Perez' }).click();
  await openScheduler(page, localTime);
  await expect(page.getByText(/overlaps another interview/i)).toBeVisible();
  await expect(page.getByLabel('Location or meeting link')).toHaveValue('Room 12');
  await page.goto(list);
  await matches.filter({ hasText: 'Maya Chen' }).click();
  await page.getByLabel('Change stage').selectOption('hired');
  await expect(page.getByRole('dialog')).toContainText('cancels the upcoming interview');
  await page.getByRole('button', { name: 'Move to Hired' }).click();
  await expect(page.getByText('Hired', { exact: true })).toBeVisible();
  await expect(page.getByText('Room 12', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Delete application' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page).toHaveURL(new RegExp(list + '$'));
  await expect(matches).toHaveCount(1);
  await expect(matches.first()).toContainText('Ari Perez');
});
