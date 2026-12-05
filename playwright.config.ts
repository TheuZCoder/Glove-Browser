import { defineConfig } from '@playwright/test';

/** E2E do Glove: abre o build de produção (`out/`) no Electron real (ADR-0009). */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  // Na CI, uma segunda chance: o runner Windows é lento e compartilhado, e cada execução falhava
  // num teste diferente (página que demora mais que os 10 s, serviço de rede que reinicia). O
  // teste que só passa na segunda aparece como "flaky" no relatório, para ser investigado.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { trace: 'off' },
});
