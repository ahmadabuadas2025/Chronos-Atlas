export function deploymentFromBuildEnv(env: Record<string, string | undefined>): {
  deployed: boolean;
  env: 'production' | 'preview' | 'development';
  url: string;
};
