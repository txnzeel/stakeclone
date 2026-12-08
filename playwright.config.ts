import { defineConfig, devices } from '@playwright/test';

const WEB_URL = `http://localhost:${process.env.WEB_PORT ?? 3000}`;
const API_URL = `http://localhost:${process.env.API_PORT ?? 4000}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalTeardown: './tests/e2e/global-teardown.ts',
  use: {
    baseURL: WEB_URL,
    trace: 'on-first-retry',
  },
  // Chromium only: on this Windows machine Smart App Control blocks Playwright's
  // Firefox and WebKit builds. Add them back in CI (Linux) if needed.
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run start:prod -w api',
      url: `${API_URL}/health/live`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npm run dev -w web',
      url: `${WEB_URL}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
