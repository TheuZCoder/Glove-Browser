import { defineConfig } from '@playwright/test';

/** E2E do Glove: abre o build de produção (`out/`) no Electron real (ADR-0009). */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { trace: 'off' },
});
