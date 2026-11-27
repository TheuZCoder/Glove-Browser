import { defineConfig } from 'vitest/config';

/**
 * Cobertura mínima por camada (FEAT-069). `domain`, `application` e `ipc` são regras puras e
 * já passam de 95%: o mínimo fica logo abaixo do medido, para a cobertura não cair sem ninguém
 * ver. Os adaptadores do Electron dependem também dos E2E, então o mínimo deles é um piso.
 * Subir um número quando a cobertura subir; nunca baixar sem explicar no PR.
 */
const LAYER_THRESHOLDS = {
  'src/main/domain/**': { lines: 98, branches: 94, functions: 98, statements: 98 },
  'src/main/application/**': { lines: 96, branches: 90, functions: 95, statements: 95 },
  'src/main/ipc/**': { lines: 98, branches: 98, functions: 98, statements: 98 },
  'src/contracts/**': { lines: 80, branches: 95, functions: 95, statements: 80 },
  'src/main/infrastructure/**': { lines: 55, branches: 55, functions: 48, statements: 55 },
};

export default defineConfig({
  test: {
    include: [
      'src/**/*.test.ts',
      'config/**/*.test.ts',
      'tests/benchmark/**/*.test.ts',
      'tests/privacy/**/*.test.ts',
    ],
    environment: 'node',
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: ['src/**/*.test.ts', 'src/**/*.fuzz.test.ts'],
      reporter: ['text-summary', 'html'],
      thresholds: LAYER_THRESHOLDS,
    },
  },
});
