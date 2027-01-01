import { defineConfig, devices } from '@playwright/test';

const apiPort = 3001;
const clientPort = 4173;
const inCi = Boolean(process.env['CI']);

/**
 * Browser smoke tests. They run the built app: the API on in-memory data (no keys or database
 * needed) and the built client served by `vite preview`, which forwards `/api` to the API so the
 * session cookie behaves as it does on the live site. Run `npm run build` first.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  forbidOnly: inCi,
  retries: inCi ? 1 : 0,
  reporter: inCi ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${clientPort}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // WebKit is Safari's engine, so this is the closest check to Safari that runs on Linux.
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    {
      command: 'node server/dist/index.js',
      cwd: '..',
      env: { PORT: String(apiPort), USE_MOCK_DATA: 'true' },
      url: `http://localhost:${apiPort}/api/health`,
      // A server left over from `npm run dev` would hold the data of an earlier session.
      reuseExistingServer: false,
    },
    {
      command: 'npm run preview -w client',
      cwd: '..',
      url: `http://localhost:${clientPort}`,
      reuseExistingServer: false,
    },
  ],
});
