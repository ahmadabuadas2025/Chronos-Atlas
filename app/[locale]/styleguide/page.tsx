import type { Metadata } from 'next';
import { ogImageUrl, pageMetadata } from '@/lib/seo/metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { Chip, Tag } from '@/components/ui/Chip';
import { EraBandTrack } from '@/components/ui/EraBand';
import { Medallion } from '@/components/ui/Medallion';
import { Panel } from '@/components/ui/Panel';
import { PictureFrame } from '@/components/ui/PictureFrame';
import { StatCard } from '@/components/ui/StatCard';
import { Link } from '@/i18n/navigation';
import { dirFor, locales, type Locale } from '@/i18n/routing';
import { contrastRatio, wcagLevel } from '@/lib/design/contrast';
import { certaintyLevels } from '@/lib/design/labels';
import {
  colors,
  contrastPairs,
  contrastTarget,
  surfaces,
  type ColorToken,
  type ContrastPair,
  type Surface,
} from '@/lib/design/tokens';
import { ui } from '@/lib/i18n/catalog';
import { formatNumber, localizeDigits, localizeNumberString } from '@/lib/i18n/text';
import { focusModes } from '@/lib/url/state';

type Translator = Awaited<ReturnType<typeof getTranslations<'styleguide'>>>;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const l = (await params).locale as Locale;
  const t = await getTranslations({ locale: l, namespace: 'styleguide' });
  const s = await getTranslations({ locale: l, namespace: 'seo' });
  return pageMetadata({
    locale: l,
    path: '/styleguide',
    title: t('title'),
    description: s('styleguideDescription'),
    image: ogImageUrl(l, 'page', { title: t('title') }),
    noindex: true,
  });
}

/** "4.50:1" / "٤٫٥٠:١" */
function ratioText(ratio: number, locale: Locale, digits = 2): string {
  return `${localizeNumberString(ratio.toFixed(digits), locale)}:${localizeDigits('1', locale)}`;
}

function formatRatio(fg: ColorToken, bg: ColorToken, locale: Locale): string {
  return ratioText(contrastRatio(colors[fg], colors[bg]), locale);
}

/** The two Islamic greens: brand green for fills and large text, ink green for body text. */
const greenSpecimens: {
  key: 'greenFill' | 'greenLarge' | 'greenBody';
  fg: ColorToken;
  bg: ColorToken;
  use: ContrastPair['use'];
  className: string;
}[] = [
  {
    key: 'greenFill',
    fg: 'parchment',
    bg: 'islamicGreen',
    use: 'large-text',
    className: 't-display-lg',
  },
  {
    key: 'greenLarge',
    fg: 'islamicGreen',
    bg: 'parchment',
    use: 'large-text',
    className: 't-display-lg',
  },
  { key: 'greenBody', fg: 'islamicGreenInk', bg: 'parchment', use: 'text', className: 't-body' },
];

const useKey: Record<ContrastPair['use'], 'useText' | 'useLargeText' | 'useNonText'> = {
  text: 'useText',
  'large-text': 'useLargeText',
  'non-text': 'useNonText',
};

/** Renders one component in EN and AR, on the dark and parchment surfaces, with ratios. */
function Specimen({
  name,
  pageLocale,
  t,
  translators,
  render,
}: {
  name: string;
  pageLocale: Locale;
  t: Translator;
  translators: Record<Locale, Translator>;
  render: (locale: Locale, tr: Translator) => ReactNode;
}) {
  const surfaceKeys: Surface[] = ['dark', 'parchment'];
  return (
    <section className="mt-10">
      <h3 className="t-display-md text-(--accent)">
        <code dir="ltr">{name}</code>
      </h3>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        {surfaceKeys.flatMap((surface) =>
          locales.map((loc) => {
            const s = surfaces[surface];
            return (
              <figure key={`${surface}-${loc}`} className="flex min-w-0 flex-col">
                <figcaption className="t-caption mb-1 text-(--fg-muted)">
                  {loc.toUpperCase()} · {t(surface === 'dark' ? 'surfaceDark' : 'surfaceParchment')}
                </figcaption>
                <div
                  lang={loc}
                  dir={dirFor(loc)}
                  className={`${s.className} flex-1 border border-(--line) p-5`}
                >
                  {render(loc, translators[loc])}
                </div>
                <p className="t-caption mt-1 text-(--fg-muted)">
                  {t('surfaceRatios', {
                    fg: formatRatio(s.fg, s.bg, pageLocale),
                    muted: formatRatio(s.muted, s.bg, pageLocale),
                    accent: formatRatio(s.accent, s.bg, pageLocale),
                  })}
                </p>
              </figure>
            );
          }),
        )}
      </div>
    </section>
  );
}

export default async function StyleguidePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  setRequestLocale(raw);
  const locale = raw as Locale;
  const t = await getTranslations('styleguide');
  const tNav = await getTranslations('nav');
  const translators = {
    en: await getTranslations({ locale: 'en', namespace: 'styleguide' }),
    ar: await getTranslations({ locale: 'ar', namespace: 'styleguide' }),
  } satisfies Record<Locale, Translator>;
  const focusLabels = {
    en: await getTranslations({ locale: 'en', namespace: 'focus' }),
    ar: await getTranslations({ locale: 'ar', namespace: 'focus' }),
  };

  return (
    <main className="surface-obsidian mx-auto min-h-dvh max-w-7xl px-6 py-8">
      <nav className="t-label mb-6 flex gap-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-(--accent) hover:underline"
        >
          {tNav('world')}
        </Link>
        <Link
          href="/styleguide"
          locale={locale === 'en' ? 'ar' : 'en'}
          className="inline-flex min-h-11 items-center text-(--accent) hover:underline"
        >
          {ui('locale.endonym')[locale === 'en' ? 'ar' : 'en']}
        </Link>
      </nav>

      <h1 className="t-display-xl text-(--accent-strong)">{t('title')}</h1>
      <p className="t-body mt-2 max-w-3xl text-(--fg-muted)">{t('intro')}</p>

      {/* Colours */}
      <h2 className="t-display-lg mt-12 text-(--accent)">{t('colours')}</h2>
      <hr className="rule-double my-3" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(Object.keys(colors) as ColorToken[]).map((c) => (
          <li key={c} className="border border-(--line)">
            <span className="block h-14" style={{ backgroundColor: colors[c] }} />
            <span className="t-caption block px-2 pt-1 text-(--fg)" dir="ltr">
              {c}
            </span>
            <span className="t-caption block px-2 pb-1 text-(--fg-muted)" dir="ltr">
              {colors[c]}
            </span>
          </li>
        ))}
      </ul>

      {/* Contrast */}
      <h2 className="t-display-lg mt-12 text-(--accent)">{t('contrast')}</h2>
      <hr className="rule-double my-3" />
      <p className="t-body-sm max-w-3xl text-(--fg-muted)">{t('contrastIntro')}</p>
      <div className="mt-4 overflow-x-auto">
        <table className="t-body-sm w-full border-collapse text-start">
          <thead>
            <tr className="t-label text-(--fg-muted)">
              <th className="border-b border-(--line) p-2 text-start">{t('pairing')}</th>
              <th className="border-b border-(--line) p-2 text-start">{t('use')}</th>
              <th className="border-b border-(--line) p-2 text-start">{t('ratio')}</th>
              <th className="border-b border-(--line) p-2 text-start">{t('target')}</th>
              <th className="border-b border-(--line) p-2 text-start">{t('result')}</th>
            </tr>
          </thead>
          <tbody>
            {contrastPairs.map((p) => {
              const ratio = contrastRatio(colors[p.fg], colors[p.bg]);
              const pass = ratio >= contrastTarget[p.use];
              return (
                <tr key={`${p.fg}-${p.bg}-${p.use}`}>
                  <td className="border-b border-(--line) p-2">
                    <span
                      // Large-text pairings (3:1) are shown at large-text size (24px), as rated.
                      className={`me-2 inline-block border border-(--line) px-2 ${p.use === 'large-text' ? 'text-[1.5rem]' : ''}`}
                      style={{ color: colors[p.fg], backgroundColor: colors[p.bg] }}
                      aria-hidden="true"
                    >
                      {translators.en('contrastSample')} {translators.ar('contrastSample')}
                    </span>
                    <code dir="ltr">
                      {p.fg} / {p.bg}
                    </code>
                  </td>
                  <td className="border-b border-(--line) p-2">{t(useKey[p.use])}</td>
                  <td className="border-b border-(--line) p-2">
                    {formatRatio(p.fg, p.bg, locale)}
                  </td>
                  <td className="border-b border-(--line) p-2">
                    {ratioText(contrastTarget[p.use], locale, 1)}
                  </td>
                  <td className="border-b border-(--line) p-2">
                    {pass ? t('pass') : t('fail')} <span dir="ltr">({wcagLevel(ratio)})</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Islamic green */}
      <h2 className="t-display-lg mt-12 text-(--accent)">{t('greens')}</h2>
      <hr className="rule-double my-3" />
      <p className="t-body-sm max-w-3xl text-(--fg-muted)">{t('greensIntro')}</p>
      <ul className="mt-4 grid gap-4 md:grid-cols-3" data-testid="greens">
        {greenSpecimens.map((g) => {
          const ratio = contrastRatio(colors[g.fg], colors[g.bg]);
          return (
            <li key={g.key} className="border border-(--line)">
              <div
                className={`flex min-h-24 items-center justify-center p-4 ${g.className}`}
                style={{ color: colors[g.fg], backgroundColor: colors[g.bg] }}
              >
                {t('greenSample')}
              </div>
              <div className="t-body-sm space-y-0.5 p-3">
                <p className="t-label text-(--fg)">{t(g.key)}</p>
                <p className="text-(--fg-muted)">
                  <code dir="ltr">
                    {g.fg} {colors[g.fg]} / {g.bg} {colors[g.bg]}
                  </code>
                </p>
                <p>
                  {t('ratio')}: <bdi>{ratioText(ratio, locale)}</bdi> · {t('target')}:{' '}
                  <bdi>{ratioText(contrastTarget[g.use], locale, 1)}</bdi> ·{' '}
                  {ratio >= contrastTarget[g.use] ? t('pass') : t('fail')}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Typography */}
      <h2 className="t-display-lg mt-12 text-(--accent)">{t('typography')}</h2>
      <hr className="rule-double my-3" />
      <p className="t-body-sm max-w-3xl text-(--fg-muted)">{t('typographyIntro')}</p>
      <Specimen
        name="t-display-* · t-label · t-body · t-caption"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(_, tr) => (
          <div className="space-y-2">
            <p className="t-display-xl">{tr('sampleDisplay')}</p>
            <p className="t-display-lg">{tr('sampleDisplay')}</p>
            <p className="t-display-md">{tr('sampleDisplay')}</p>
            <p className="t-label text-(--fg-muted)">{tr('panelTitle')}</p>
            <p className="t-body">{tr('sampleBody')}</p>
            <p className="t-body-sm">{tr('sampleBody')}</p>
            <p className="t-caption text-(--fg-muted)">{tr('sampleBody')}</p>
          </div>
        )}
      />

      {/* Components */}
      <h2 className="t-display-lg mt-12 text-(--accent)">{t('components')}</h2>
      <hr className="rule-double my-3" />

      <Specimen
        name="Button"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(_, tr) => (
          <div className="flex flex-wrap gap-3">
            <Button>{tr('samplePlay')}</Button>
            <Button variant="secondary">{tr('sampleShare')}</Button>
            <Button variant="ghost">{tr('sampleSources')}</Button>
            <Button disabled>{tr('sampleDisabled')}</Button>
          </div>
        )}
      />

      <Specimen
        name="Chip · Tag"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(loc, tr) => (
          <div className="flex flex-wrap items-center gap-2">
            {focusModes.map((mode) => (
              <Chip key={mode} pressed={mode === 'islam'}>
                {focusLabels[loc](mode)}
              </Chip>
            ))}
            <Tag>{tr('sampleMetric')}</Tag>
          </div>
        )}
      />

      <Specimen
        name="StatCard"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(loc, tr) => (
          <div className="flex flex-wrap gap-3">
            <StatCard
              locale={loc}
              label={tr('sampleMetric')}
              value={formatNumber(1234, loc)}
              range={{ low: formatNumber(1100, loc), high: formatNumber(1400, loc) }}
              certainty="medium"
              sourceCount={2}
            />
            <StatCard locale={loc} label={tr('sampleMissing')} value={null} />
          </div>
        )}
      />

      <Specimen
        name="CertaintyBadge"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(loc) => (
          <ul className="flex flex-col items-start gap-2">
            {certaintyLevels.map((level) => (
              <li key={level}>
                <CertaintyBadge level={level} locale={loc} detailed />
              </li>
            ))}
          </ul>
        )}
      />

      <Specimen
        name="Panel"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(_, tr) => (
          <Panel title={tr('panelTitle')} surface="parchment">
            <p className="t-body">{tr('panelBody')}</p>
          </Panel>
        )}
      />

      <Specimen
        name="EraBand"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(_, tr) => (
          <EraBandTrack
            label={tr('eraLabel')}
            bands={[
              { id: 'paleozoic', label: tr('eraPaleozoic'), color: 'jade', weight: 286 },
              { id: 'mesozoic', label: tr('eraMesozoic'), color: 'terracotta', weight: 186 },
              { id: 'cenozoic', label: tr('eraCenozoic'), color: 'lapis', weight: 66 },
            ]}
          />
        )}
      />

      <Specimen
        name="Medallion"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(_, tr) => (
          <div className="flex flex-wrap gap-6">
            <Medallion name={tr('medallionProphet')} honorific={tr('honorificProphet')} />
            <Medallion name={tr('medallionIbrahim')} honorific={tr('honorificPeace')} />
          </div>
        )}
      />

      <Specimen
        name="PictureFrame"
        pageLocale={locale}
        t={t}
        translators={translators}
        render={(loc, tr) => (
          <PictureFrame
            locale={loc}
            src="/styleguide/compass-plate.svg"
            width={320}
            height={200}
            alt={tr('pictureAlt')}
            caption={tr('pictureCaption')}
            credit={tr('pictureCredit')}
            license={tr('pictureLicense')}
            licenseUrl="https://creativecommons.org/publicdomain/zero/1.0/"
          />
        )}
      />
    </main>
  );
}
