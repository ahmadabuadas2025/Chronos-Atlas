/**
 * Server error monitoring (Sentry, free tier), only when SENTRY_DSN is set: unset (local, CI)
 * nothing is loaded or sent. No tracing, and only what lib/monitoring/sentry.ts allows; the
 * environment is the deployment's (production / preview, lib/deploy.ts). The browser side is
 * components/shell/ErrorReporting.tsx (NEXT_PUBLIC_SENTRY_DSN).
 */
import type { Instrumentation } from 'next';
import { DEPLOY_ENV } from '@/lib/deploy';
import { SENTRY_DATA } from '@/lib/monitoring/sentry';

export async function register() {
  if (!process.env.SENTRY_DSN || process.env.NEXT_RUNTIME !== 'nodejs') return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: DEPLOY_ENV,
    tracesSampleRate: 0,
    dataCollection: SENTRY_DATA,
  });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!process.env.SENTRY_DSN || process.env.NEXT_RUNTIME !== 'nodejs') return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
};
