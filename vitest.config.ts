import { defineConfig } from 'vitest/config';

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
  },
});
