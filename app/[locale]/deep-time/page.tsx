import type { Metadata } from 'next';
import { ogImageUrl, pageMetadata, timeForTitle } from '@/lib/seo/metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DeepTimeStageSwitch } from '@/components/deepTime/scenes/DeepTimeStageSwitch';
import { DeepTimeScale } from '@/components/deepTime/DeepTimeScale';
import { SacredLane } from '@/components/deepTime/SacredLane';
import { AppShell } from '@/components/shell/AppShell';
import type { Locale } from '@/i18n/routing';
import { getDataSource } from '@/lib/data/static';
import { deepTimeLane } from '@/lib/data/timelineLane';
import { redirect } from '@/i18n/navigation';
import { initialStateFrom, type SearchParamsRecord } from '@/lib/url/server';
import { serializeTime } from '@/lib/url/state';

/** The deep-time view opens at the Big Bang unless the URL names a moment. */
const BIG_BANG = { kind: 'ago', yearsAgo: 13_800_000_000 } as const;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParamsRecord>;
}): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const raw = await searchParams;
  const parsed = await initialStateFrom(Promise.resolve(raw));
  // Without `t` the page redirects to the Big Bang: describe that moment.
  const state = raw.t === undefined ? { ...parsed, time: BIG_BANG } : parsed;
  const t = await getTranslations({ locale, namespace: 'seo' });
  const time = timeForTitle(state, locale);
  return pageMetadata({
    locale,
    path: '/deep-time',
    state,
    title: t('deepTimeTitle', { time }),
    description: t('deepTimeDescription'),
    image: ogImageUrl(locale, 'deep-time', { state }),
  });
}

export default async function DeepTimePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParamsRecord>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('deepTime');
  const raw = await searchParams;
  // Without a moment in the URL the view opens at the Big Bang, written into the URL so the
  // page, its state sync and a shared link all agree.
  if (raw.t === undefined) {
    const query = new URLSearchParams(
      Object.entries(raw).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])),
    );
    query.set('t', serializeTime(BIG_BANG));
    redirect({ href: `/deep-time?${query}`, locale });
  }
  const initial = await initialStateFrom(Promise.resolve(raw));

  const data = getDataSource();
  const deepEvents = await data.getDeepTimeEvents();
  const lane = deepTimeLane(
    deepEvents,
    await data.getSources([...new Set(deepEvents.flatMap((e) => e.source_ids))]),
  );
  const steps = await data.getSacredSequence();
  const stepSources = await data.getSources([...new Set(steps.flatMap((s) => s.source_ids))]);

  return (
    <AppShell
      initialState={initial}
      title={t('title')}
      subtitle={t('subtitle')}
      timelineZone="deep"
      stage={
        <DeepTimeStageSwitch allowScale>
          <DeepTimeScale eras={lane.eras} markers={lane.markers} />
        </DeepTimeStageSwitch>
      }
      aside={
        <SacredLane
          steps={steps}
          locale={locale as Locale}
          sourceTitles={Object.fromEntries(stepSources.map((s) => [s.id, s.title]))}
        />
      }
    />
  );
}
