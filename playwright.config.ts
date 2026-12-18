import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 3100);

/** End-to-end tests run against a production build: `npm run build && npm run test:e2e`. */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // Use the hardware GPU when there is one: software GL draws the map at ~2 fps, which
    // distorts timing-sensitive tests. Falls back to software GL on machines without a GPU.
    launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
      },
      testIgnore: /-perf.spec.ts$/,
    },
    // Frame-time tests run alone, after the rest, so other tests don't share the GPU.
    {
      name: 'perf',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
      },
      testMatch: /-perf.spec.ts$/,
      dependencies: ['chromium'],
      fullyParallel: false,
      // One worker: timing tests in different files must not share the GPU either.
      workers: 1,
    },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/en`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
