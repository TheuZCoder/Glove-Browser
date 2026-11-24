import { defineConfig } from '@playwright/test';

/**
 * Benchmark de recursos (FEAT-037, RNF-PERF-01): mede o build de produção (`out/`) no Electron
 * real. Fica fora da suíte E2E porque leva minutos e os números dependem da máquina.
 */
export default defineConfig({
  testDir: 'tests/benchmark',
  testMatch: '**/*.spec.ts',
  timeout: 180_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { trace: 'off' },
});
