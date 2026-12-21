import { defineConfig, devices } from '@playwright/test';
import { BASE_URL } from './src/config/env';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',

  // Every test file (and every test inside a file) may run in parallel, so tests MUST be independent.
  fullyParallel: true,
  forbidOnly: isCI, // fail the build if someone commits test.only
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined, // the app and its database share one small machine in CI

  // Generous budgets, because the database runs in an emulated container on Apple silicon and registration has a
  // ~2 s debounce. These are *upper limits for dynamic waits*, not sleeps: tests continue the moment the condition is met.
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01 },
  },

  // Reporting: console list + native HTML report (open with `npm run report`) + JUnit XML for CI tools.
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],

  use: {
    baseURL: BASE_URL,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: isCI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    // Back-end tests: no browser is launched.
    { name: 'api', testMatch: /[\\/]api[\\/].*\.spec\.ts$/ },

    // UI tests in three engines (Advanced challenge: cross-browser).
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [/[\\/]api[\\/]/, /[\\/]visual[\\/]/],
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: [/[\\/]api[\\/]/, /[\\/]visual[\\/]/],
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: [/[\\/]api[\\/]/, /[\\/]visual[\\/]/],
    },

    // Visual regression (Advanced challenge). Kept separate because baselines are OS-specific.
    {
      name: 'visual',
      testMatch: /[\\/]visual[\\/].*\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
  ],
});
