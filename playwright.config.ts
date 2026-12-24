import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:43179';
const command = process.env.E2E_PREVIEW === '1' ? 'preview' : 'dev';
export default defineConfig({
  testDir: './e2e',
  use: { baseURL, ...devices['Desktop Chrome'] },
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: `npm run ${command} -- --host 127.0.0.1 --port 43179 --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
