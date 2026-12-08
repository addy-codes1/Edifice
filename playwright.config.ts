import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 2,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL ?? 'http://localhost:5174',
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  // Installed Google Chrome (no browser download); set PW_CHANNEL=msedge to use Edge instead.
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'chrome', viewport: { width: 1440, height: 900 } } }],
  // Local runs use a deliberately invalid Google key: tiles fail, so every test exercises the BMA fallback.
  webServer: BASE_URL ? undefined : {
    command: 'npx vite --port 5174 --strictPort --bypass-lock',
    port: 5174,
    reuseExistingServer: true,
    env: { VITE_GOOGLE_MAPS_API_KEY: 'invalid-e2e-key' },
    timeout: 120_000,
  },
});
