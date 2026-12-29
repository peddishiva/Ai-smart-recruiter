import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

const port = Number(process.env.RECRUITER_TEST_PORT || 3227);
const baseURL = 'http://127.0.0.1:' + port;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 90_000,
  workers: 1,
  outputDir: 'test-results/run-' + port,
  expect: { timeout: 12_000 },
  use: {
    baseURL,
    viewport: { width: 1440, height: 960 },
    actionTimeout: 12000,
    launchOptions: { executablePath: existsSync(chrome) ? chrome : undefined },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run start -- -p ' + port,
    url: baseURL + '/login',
    timeout: 120_000,
    env: {
      RECRUITER_DATABASE: '.data/test-' + randomUUID() + '.sqlite',
      RECRUITER_ORIGIN: baseURL,
      RECRUITER_REGISTRATION: 'open',
    },
  },
});
