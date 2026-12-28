/**
 * The deployment this build is for (baked in at build by next.config.ts from
 * lib/buildEnv.mjs): on Netlify production or a Deploy Preview / branch deploy; otherwise a
 * local or CI build. Literal `process.env.X` reads, so Next inlines them on server and client.
 */
export type DeployEnv = 'production' | 'preview' | 'development';

/** Built on a hosting platform (its file system is read-only: /review cannot write there). */
export const DEPLOYED = process.env.ATLAS_DEPLOYED === '1';
/** Sentry's environment name. */
export const DEPLOY_ENV = (process.env.ATLAS_DEPLOY_ENV || 'development') as DeployEnv;
/** The deployment's own https origin (production domain, or the Deploy Preview URL), or ''. */
export const DEPLOY_URL = process.env.ATLAS_DEPLOY_URL ?? '';
