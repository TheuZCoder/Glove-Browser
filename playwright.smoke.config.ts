import { defineConfig } from '@playwright/test';

/**
 * Teste rápido do instalador (FEAT-050): abre o Glove empacotado em `release/`. Fica fora da
 * suíte E2E porque precisa do electron-builder antes.
 */
export default defineConfig({
  testDir: 'tests/smoke',
  testMatch: '**/*.spec.ts',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { trace: 'off' },
});
