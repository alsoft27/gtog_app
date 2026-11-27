import { defineConfig } from '@playwright/test';

const browsers = ['chrome', 'msedge'] as const;
const viewports = [
  { name: 'escritorio', width: 1280, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'movil', width: 375, height: 812 },
  { name: 'movil-compacto', width: 320, height: 700 },
];

export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  use: {
    baseURL: 'http://127.0.0.1:4310',
    launchOptions: { chromiumSandbox: true },
  },
  projects: browsers.flatMap((channel) =>
    viewports.map(({ name, width, height }) => ({
      name: `${channel}-${name}`,
      use: { channel, viewport: { width, height } },
    })),
  ),
  webServer: [
    {
      command: 'node e2e/fixtures/proxy-server.mjs',
      url: 'http://127.0.0.1:4311/api/auth/me',
    },
    {
      command: 'npm run visual -- --host 127.0.0.1 --port 4310',
      url: 'http://127.0.0.1:4310/__pruebas/cuenta',
      env: { GTOG_API_TARGET: 'http://127.0.0.1:4311' },
      timeout: 120_000,
    },
  ],
});
