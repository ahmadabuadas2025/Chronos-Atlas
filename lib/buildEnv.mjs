/**
 * Where a build runs, from the host's build-time variables. Netlify sets CONTEXT, URL and
 * DEPLOY_PRIME_URL during the build only (a function sees just URL, SITE_NAME, SITE_ID at run
 * time), so next.config.ts bakes the result into the code as ATLAS_DEPLOYED, ATLAS_DEPLOY_ENV
 * and ATLAS_DEPLOY_URL; read them through lib/deploy.ts. Plain JS so next.config.ts can import
 * it. Pure (tested in lib/buildEnv.test.ts).
 *
 * @param {Record<string, string | undefined>} env
 * @returns {{ deployed: boolean, env: 'production' | 'preview' | 'development', url: string }}
 */
export function deploymentFromBuildEnv(env) {
  if (env.NETLIFY === 'true') {
    const production = env.CONTEXT === 'production';
    const url = (production ? env.URL : (env.DEPLOY_PRIME_URL ?? env.DEPLOY_URL)) ?? '';
    return { deployed: true, env: production ? 'production' : 'preview', url };
  }
  return { deployed: false, env: 'development', url: '' };
}
