import { expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export const jobInput = {
  title: 'Frontend Developer',
  description: 'Build accessible web applications.',
  department: 'Engineering',
  location: 'Remote',
  employmentType: 'full-time',
  requiredSkills: ['TypeScript', 'React'],
  preferredSkills: ['Node.js'],
  experienceRequirement: '3 years',
  status: 'open',
};

export async function provision(page: Page) {
  const response = await page.request.post('/api/auth/register', {
    data: {
      name: 'Riley Lane',
      email: randomUUID() + '@example.test',
      password: randomUUID(),
    },
  });
  expect(response.ok()).toBeTruthy();
  const created = await page.request.post('/api/jobs', { data: jobInput });
  expect(created.status()).toBe(201);
  return (await created.json()).id as string;
}
