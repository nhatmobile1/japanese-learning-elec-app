import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'web/src/lib/**/*.test.ts', 'electron/**/*.test.ts'],
  },
});
