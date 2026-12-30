import { DEEP_TIME_SCENES } from '@/lib/flags';
import { DISABLED_SOURCES } from '@/lib/flags';
import type { Metadata } from 'next';
import { ogImageUrl, pageMetadata } from '@/lib/seo/metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { Link } from '@/i18n/navigation';
import { dirFor, type Locale } from '@/i18n/routing';
import { getDataSource } from '@/lib/data/static';
import { certaintyLevels } from '@/lib/design/labels';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'methodology' });
  const s = await getTranslations({ locale, namespace: 'seo' });
  return pageMetadata({
    locale,
    path: '/methodology',
    title: t('title'),
    description: s('methodologyDescription'),
    image: ogImageUrl(locale, 'page', { title: t('title') }),
  });
}

/** The datasets behind the map, with their licences, and how certainty is shown. */
const DATASETS = [
  'cliopatria',
  'wikidata',
  'owid-population',
  'natural-earth',
  'itinere',
  'althurayya',
  'pazout-levant-roads',
  'pleiades',
  // The deep-time globe (DEEP_TIME_SCENES only).
  ...(DEEP_TIME_SCENES ? (['merdith-2021', 'spratt-2016', 'etopo1'] as const) : []),
].filter((id) => !DISABLED_SOURCES.has(id));
const ATTRIBUTIONS = (
  [
    ['attrItinere', 'itinere'],
    ['attrThurayya', 'althurayya'],
    ['attrPazout', 'pazout-levant-roads'],
    ['attrPleiades', 'pleiades'],
  ] as const
)
  .filter(([, id]) => !DISABLED_SOURCES.has(id))
  .map(([k]) => k);

export default async function MethodologyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations('methodology');
  const sources = await getDataSource().getSources(DATASETS);

  return (
    <main dir={dirFor(locale)} className="surface-parchment min-h-dvh">
      <div className="mx-auto max-w-3xl p-6">
        <Link href="/" className="t-label inline-flex min-h-11 items-center underline">
          {t('back')}
        </Link>
        <h1 className="t-display-xl mt-2">{t('title')}</h1>
        <hr className="rule-double my-4" />
        <p className="t-body">{t('intro')}</p>

        <h2 className="t-display-md mt-8">{t('sourcesTitle')}</h2>
        <ul className="mt-3 flex flex-col gap-4">
          {sources.map((s) => (
            <li key={s.id} className="border border-(--line) p-4" data-testid={`source-${s.id}`}>
              <p className="t-body font-semibold" lang="en">
                {s.title}
              </p>
              <p className="t-body-sm text-(--fg-muted)">
                <span lang="en">{s.authors.join('; ')}</span>
                {s.version ? (
                  <>
                    {' · '}
                    <span lang="en">{s.version}</span>
                  </>
                ) : null}
              </p>
              <p className="t-body-sm">
                {t('licence')}:{' '}
                {s.license ? (
                  <a href={s.license.url ?? undefined} className="underline" lang="en">
                    {s.license.name}
                  </a>
                ) : (
                  t('licenceUnknown')
                )}
                {s.url ? (
                  <>
                    {' · '}
                    <a href={s.url} className="underline">
                      {t('website')}
                    </a>
                  </>
                ) : null}
              </p>
              <p className="t-body-sm mt-1">{t(`use.${s.id as (typeof DATASETS)[number]}`)}</p>
            </li>
          ))}
        </ul>

        <h2 className="t-display-md mt-8">{t('attributionTitle')}</h2>
        <p className="t-body mt-2" data-testid="cliopatria-attribution">
          {t('cliopatria')}
        </p>
        {ATTRIBUTIONS.map((k) => (
          <p key={k} className="t-body mt-2" data-testid={`attribution-${k}`}>
            {t(k)}
          </p>
        ))}

        <h2 className="t-display-md mt-8">{t('certaintyTitle')}</h2>
        <p className="t-body mt-2">{t('certaintyIntro')}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {certaintyLevels.map((level) => (
            <li key={level}>
              <CertaintyBadge level={level} locale={locale} detailed />
            </li>
          ))}
        </ul>
        <p className="t-body mt-3">{t('overlayCertainty')}</p>

        <h2 className="t-display-md mt-8">{t('gapsTitle')}</h2>
        <ul className="t-body mt-2 list-disc ps-6">
          <li>{t('gapRoutes')}</li>
          <li>{t('gapCities')}</li>
          <li>{t('gapNames')}</li>
          <li>{t('gapPlaceNames')}</li>
          <li>{t('gapYearZero')}</li>
        </ul>
      </div>
    </main>
  );
}
