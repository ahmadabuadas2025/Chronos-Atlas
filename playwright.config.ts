import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 3100);
// A deployment to check (a Netlify Deploy Preview): no local server, only the preview project.
const PREVIEW_URL = process.env.PREVIEW_URL?.replace(/\/+$/, '');
// One results folder per run (traces, videos, screenshots of failures), so a later run never
// overwrites the evidence of a flaky one. Set once in the runner; workers inherit it.
process.env.E2E_RUN_ID ??= new Date().toISOString().replace(/[:.]/g, '-');

/**
 * The core set that runs in every browser project (the full suite stays on chromium): first
 * paint, the one selection and the Chronicle, timeline, lanes, Arabic RTL, accessibility.
 */
const CORE = /(first-paint|selection|timeline|lanes|arabic|a11y)\.spec\.ts$/;

/** End-to-end tests run against a production build: `npm run build && npm run test:e2e`. */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Two workers locally (the development machine has ~12 GB RAM; more crashed the browsers);
  // CI decides for itself and shards the suite across jobs (.github/workflows/e2e.yml).
  workers: process.env.CI ? undefined : 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  outputDir: `test-results/${process.env.E2E_RUN_ID}`,
  reporter: [
    ['list'],
    // In CI each failure also becomes a job annotation (readable without the full log).
    ...(process.env.CI ? [['github'] as ['github']] : []),
    ['json', { outputFile: `test-results/${process.env.E2E_RUN_ID}/results.json` }],
  ],
  use: {
    baseURL: PREVIEW_URL ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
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
    // Microsoft Edge (the installed browser, channel msedge): the core set (CORE below).
    {
      name: 'msedge',
      use: { ...devices['Desktop Edge'], channel: 'msedge' },
      testMatch: CORE,
    },
    // Release checks for a deployment (e2e/preview.spec.ts): PREVIEW_URL=… --project=preview.
    // They also run in the chromium project against the local production build.
    {
      name: 'preview',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /preview\.spec\.ts$/,
      retries: 1,
    },
    // Frame-time tests run alone, after the rest, so other tests don't share the GPU.
    {
      name: 'perf',
      use: {
        ...devices['Desktop Chrome'],
        // No video and no trace screenshots here: recording the screen captures every frame,
        // which is exactly what these tests measure. Traces keep DOM snapshots and console.
        video: 'off',
        trace: { mode: 'retain-on-failure', screenshots: false, snapshots: true },
        launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
      },
      testMatch: /-perf.spec.ts$/,
      dependencies: ['chromium'],
      fullyParallel: false,
      // One worker: timing tests in different files must not share the GPU either.
      workers: 1,
    },
  ],
  // One production server for the whole run, reused if one is already listening on the port.
  webServer: PREVIEW_URL
    ? undefined
    : {
        command: `npx next start -p ${PORT}`,
        url: `http://localhost:${PORT}/en`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
