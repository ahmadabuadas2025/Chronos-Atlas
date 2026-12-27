import type { init } from '@sentry/nextjs';

/** The `dataCollection` option of Sentry.init (from the package we depend on). */
type DataCollection = NonNullable<NonNullable<Parameters<typeof init>[0]>['dataCollection']>;

/**
 * What Sentry may collect (both the server, instrumentation.ts, and the browser,
 * components/shell/ErrorReporting.tsx). Sentry 11's defaults include user info, cookies,
 * headers and request bodies; here none of them. Query parameters stay: they are the moment
 * and focus (`t`, `focus`, `p`), needed to reproduce an error, and carry no personal data.
 */
export const SENTRY_DATA: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: true,
};
