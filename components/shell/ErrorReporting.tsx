'use client';

import { useEffect } from 'react';
import { DEPLOY_ENV } from '@/lib/deploy';
import { SENTRY_DATA } from '@/lib/monitoring/sentry';

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

/**
 * Browser error monitoring (Sentry), only when NEXT_PUBLIC_SENTRY_DSN is set. Nothing loads up
 * front: the first uncaught error or rejected promise loads the SDK (its own chunk), which
 * then reports it and any later ones. No tracing, no session replay, and only what
 * lib/monitoring/sentry.ts allows (no user info, cookies, headers or bodies).
 */
export function ErrorReporting() {
  useEffect(() => {
    if (!DSN) return;
    let sdk: Promise<typeof import('@sentry/nextjs')> | null = null;
    const report = (error: unknown) => {
      sdk ??= import('@sentry/nextjs').then((Sentry) => {
        Sentry.init({
          dsn: DSN,
          environment: DEPLOY_ENV,
          tracesSampleRate: 0,
          dataCollection: SENTRY_DATA,
          // Its own listeners take over from here; the first error is sent below.
        });
        return Sentry;
      });
      void sdk.then((Sentry) => Sentry.captureException(error)).catch(() => undefined);
    };
    const onError = (e: ErrorEvent) => {
      if (!sdk) report(e.error ?? e.message);
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      if (!sdk) report(e.reason);
    };
    addEventListener('error', onError);
    addEventListener('unhandledrejection', onRejection);
    return () => {
      removeEventListener('error', onError);
      removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
