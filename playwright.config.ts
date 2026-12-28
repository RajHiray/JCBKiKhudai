import { defineConfig, devices } from '@playwright/test';

const ADDRESS = 'http://localhost:4173';

/** Plays the finished builds in Google Chrome. Run "npm run build" first. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Drawing 3D without a graphics card is slow, so only a few games run at once.
  workers: 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: ADDRESS,
    channel: 'chrome',
    trace: 'retain-on-failure',
    // Lets Chrome draw 3D graphics on machines without a graphics card.
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  projects: [
    {
      name: 'laptop',
      testIgnore: /touch\.spec\.ts/,
      use: { viewport: { width: 1100, height: 620 } },
    },
    {
      name: 'touch laptop',
      testMatch: /touch\.spec\.ts/,
      use: { viewport: { width: 1100, height: 620 }, hasTouch: true },
    },
    {
      name: 'phone',
      testMatch: /touch\.spec\.ts/,
      use: { ...devices['Pixel 7 landscape'] },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: ADDRESS,
    reuseExistingServer: !process.env.CI,
  },
});
