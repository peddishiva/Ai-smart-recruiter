import { expect, test } from '@playwright/test';
import { provision } from './helpers';

test('review queue shows job evidence, ranks a batch and preserves navigation across widths', async ({
  page,
}) => {
  const job = await provision(page);
  const upload = '/api/jobs/' + job + '/applications';
  const samples = [
    [
      'Nina Shah',
      '6 years of experience building accessible React and TypeScript apps with Node.js.',
    ],
    ['Robin Jones', '4 years of experience creating internal tools with React.'],
    ['Sam Bell', '2 years of experience managing warehouse inventory with Excel.'],
  ];
  for (const [name, experience] of samples) {
    const response = await page.request.post(upload, {
      headers: { 'X-Filename': name + '.txt', 'Content-Type': 'application/octet-stream' },
      data: Buffer.from(name + '\n' + experience),
    });
    expect(response.status()).toBe(201);
  }
  await page.goto('/');
  const queue = page.getByRole('button', { name: /Frontend Developer.*%/ });
  await expect(queue).toHaveCount(3);
  for (const [index, [name]] of samples.entries()) {
    await expect(queue.nth(index)).toContainText(name);
  }
  await expect(queue.first()).toHaveAttribute('aria-expanded', 'true');
  await queue.nth(1).click();
  await expect(queue.nth(1)).toHaveAttribute('aria-expanded', 'true');
  const expanded = page.getByRole('listitem').filter({ has: page.getByRole('button', { expanded: true }) });
  await expect(expanded.getByRole('blockquote')).toContainText('internal tools');
  await expect(queue.first()).toHaveAttribute('aria-expanded', 'false');
  for (const width of [1366, 1024, 768, 360]) {
    await page.setViewportSize({ width, height: 820 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1);
    if (width < 640) await page.getByRole('button', { name: 'Open menu' }).click();
    const navigation = page.getByRole('navigation', { name: 'Workspace' });
    await expect(navigation.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    if (width < 640) await navigation.getByRole('link', { name: 'Jobs', exact: true }).click();
  }
  await expect(page).toHaveURL(/\/jobs$/);
});
