import { describe, expect, it } from 'vitest';
import { deploymentFromBuildEnv } from './buildEnv.mjs';

describe('deployment from build-time variables (Netlify)', () => {
  it('production: the main URL', () => {
    expect(
      deploymentFromBuildEnv({
        NETLIFY: 'true',
        CONTEXT: 'production',
        URL: 'https://atlas.example.org',
      }),
    ).toEqual({ deployed: true, env: 'production', url: 'https://atlas.example.org' });
  });
  it('Deploy Previews and branch deploys: preview, with their own URL', () => {
    const preview = 'https://deploy-preview-7--chronos-atlas.netlify.app';
    for (const CONTEXT of ['deploy-preview', 'branch-deploy'])
      expect(
        deploymentFromBuildEnv({
          NETLIFY: 'true',
          CONTEXT,
          URL: 'https://x.org',
          DEPLOY_PRIME_URL: preview,
        }),
      ).toEqual({ deployed: true, env: 'preview', url: preview });
  });
  it('local and CI builds are not deployments', () => {
    expect(deploymentFromBuildEnv({})).toEqual({ deployed: false, env: 'development', url: '' });
  });
});
