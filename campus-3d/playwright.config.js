import { defineConfig } from '@playwright/test';

const launchOptions = {};
if (process.env.CHROMIUM_EXECUTABLE_PATH) {
  launchOptions.executablePath = process.env.CHROMIUM_EXECUTABLE_PATH;
}
if (process.env.CHROMIUM_ARGS_JSON) {
  launchOptions.args = JSON.parse(process.env.CHROMIUM_ARGS_JSON);
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    viewport: { width: 1440, height: 900 },
    launchOptions,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'python3 -m http.server 3000 --bind 0.0.0.0',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'ignore',
  },
});
