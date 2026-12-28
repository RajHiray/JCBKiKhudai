import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // Digging a whole trench simulates several minutes of work, which is slow while coverage is measured.
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['src/{shared,domain,content,application}/**'],
      reporter: ['text-summary', 'html'],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 80 },
    },
  },
});
