import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const temporaryDirectory = mkdtempSync(join(tmpdir(), 'pixel-cat-e2e-'));
const databasePath = process.env.PLAYWRIGHT_DATABASE_PATH || join(temporaryDirectory, 'studio.sqlite');
const productionPreview = process.env.PLAYWRIGHT_PRODUCTION === '1';
process.env.PLAYWRIGHT_DATABASE_PATH = databasePath;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.js',
  timeout: 30000,
  expect: { timeout: 8000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  outputDir: 'test-results',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npm run server',
      url: 'http://127.0.0.1:3001/api/health',
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        DATABASE_PATH: databasePath,
        HOST: '127.0.0.1',
        PORT: '3001',
      },
    },
    {
      command: productionPreview
        ? 'npm run preview -- --host 127.0.0.1 --port 5173'
        : 'npm run dev -- --host 127.0.0.1 --port 5173',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: false,
      timeout: 30000,
    },
  ],
});
