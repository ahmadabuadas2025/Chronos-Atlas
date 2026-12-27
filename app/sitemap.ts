import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { deepDiveCountries } from '@/lib/countries';
import { getDataSource } from '@/lib/data/static';
import { pageUrl } from '@/lib/seo/metadata';
import { keyMoments } from '@/lib/seo/moments';
import { DEFAULT_STATE } from '@/lib/url/state';

/**
 * Every page in both languages (hreflang alternates on each entry): the world map, the ten
 * country views, deep time and the methodology, plus the world map or the deep-time view at
 * each key moment (lib/seo/moments.ts). The styleguide, review page and 404 are not listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { events } = await getDataSource().getChronicle();
  const pages: { path: string; state?: typeof DEFAULT_STATE; priority: number }[] = [
    { path: '', priority: 1 },
    { path: '/deep-time', priority: 0.8 },
    { path: '/methodology', priority: 0.5 },
    ...Object.keys(deepDiveCountries).map((iso) => ({ path: `/country/${iso}`, priority: 0.8 })),
    ...keyMoments(events).map((time) => ({
      path: time.kind === 'ago' ? '/deep-time' : '',
      state: { time, focus: 'all' as const },
      priority: 0.6,
    })),
  ];
  return pages.flatMap(({ path, state, priority }) =>
    routing.locales.map((locale) => ({
      url: pageUrl(locale, path, state),
      changeFrequency: 'monthly' as const,
      priority,
      alternates: {
        languages: Object.fromEntries(routing.locales.map((l) => [l, pageUrl(l, path, state)])),
      },
    })),
  );
}
