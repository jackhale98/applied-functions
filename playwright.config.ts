import { defineConfig, devices } from '@playwright/test';

// Uses a locally installed Chrome when CHROME_PATH is set (CI installs browsers normally).
const executablePath = process.env.CHROME_PATH;
export default defineConfig({
  testDir: 'tests/e2e',
  retries: process.env.CI ? 1 : 0, // a slow shared runner occasionally times out; a retry that passes is reported as flaky, not hidden
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
  use: { baseURL: 'http://localhost:4173/', launchOptions: executablePath ? { executablePath } : {} },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] } },
  ],
});
