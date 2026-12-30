import { defineConfig } from '@playwright/test';

/** Opens a packaged app itself. GitHub does this with the Windows app, see .github/workflows/build.yml. */
export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results',
  timeout: 180_000,
  expect: { timeout: 30_000 },
  // The apps share one computer or phone, so they take turns.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
});
