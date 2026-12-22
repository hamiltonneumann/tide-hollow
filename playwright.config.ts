// Browser tests: the built game (dist/) served by the real Worker under `wrangler dev`,
// with an in-memory stand-in for Google Sheets. Run `npm run build` first, then `npm run e2e`.
import { defineConfig } from '@playwright/test';

const PORT = 8787;
const SHEETS_PORT = 8790;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  fullyParallel: true, // lets CI split the tests of one file between machines
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: 'off',
    viewport: { width: 844, height: 390 }, // an iPhone on its side: what the game is made for, and far less to draw on machines with no graphics card
    screenshot: 'only-on-failure',
    // WebGL in headless Chromium without a GPU
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: [
    {
      command: `node e2e/mock-sheets.mjs`,
      url: `http://127.0.0.1:${SHEETS_PORT}/`,
      env: { MOCK_SHEETS_PORT: String(SHEETS_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx wrangler dev -c wrangler.test.jsonc --port ${PORT} --ip 127.0.0.1 --var GOOGLE_CLIENT_ID: --var SHEETS_URL:http://127.0.0.1:${SHEETS_PORT}/ --var SHEETS_SECRET:e2e-local --var MAKER_IDS:p_e2emaker`,
      cwd: 'server',
      url: `http://127.0.0.1:${PORT}/api/health`,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
