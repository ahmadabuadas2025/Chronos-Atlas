import { analyticsConfig } from '@/lib/monitoring/analytics';

/** Plausible's script, when configured (lib/monitoring/analytics.ts). Server component. */
export function Analytics() {
  const config = analyticsConfig();
  if (!config) return null;
  return <script defer data-domain={config.domain} src={config.src} />;
}
