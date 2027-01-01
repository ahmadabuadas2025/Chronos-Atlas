import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { Chronicle } from '@/components/chronicle/Chronicle';
import { TopEvents } from '@/components/events/TopEvents';
import { EventsPanel } from '@/components/events/EventsPanel';
import { StoryPlayer } from '@/components/story/StoryPlayer';
import { KeyFigures } from '@/components/figures/KeyFigures';
import { Timeline } from '@/components/timeline/Timeline';
import { LanePrefsProvider } from '@/components/timeline/LanePrefs';
import {
  CIV_ROWS_COOKIE,
  LANES_COOKIE,
  closedCivRowsFrom,
  openLanesFrom,
} from '@/lib/timeline/lanes';
import { civilizationRows } from '@/lib/timeline/civilizations';
import { getDataSource } from '@/lib/data/static';
import { deepTimeLane } from '@/lib/data/timelineLane';
import { colors } from '@/lib/design/tokens';
import { CountryHeader } from '@/components/country/CountryHeader';
import { CountryProvider } from '@/lib/country/context';
import type { CountryInfo } from '@/lib/country/logic';
import { AtlasStoreProvider } from '@/lib/store/provider';
import { MotionProvider } from './MotionProvider';
import type { ZoneView } from '@/lib/time/view';
import type { UrlState } from '@/lib/url/state';
import { Header } from './Header';
import { TimeLabel } from './TimeLabel';
import { UrlStateSync } from './UrlStateSync';

interface AppShellProps {
  /** State parsed from the URL on the server; seeds the per-request store. */
  initialState: UrlState;
  /** Heading shown above the map stage (world, a country, deep time). */
  title: string;
  subtitle?: string;
  children?: ReactNode;
  /** Replaces the placeholder map stage (the world map). */
  stage?: ReactNode;
  /** Extra content at the top of the Chronicle's Overview tab (e.g. the selected polity). */
  sidebar?: ReactNode;
  /** Country view: the map, panels and timeline follow this country. */
  country?: CountryInfo;
  /** Replaces the Key figures panel beside the stage (the deep-time view's sacred lane). */
  aside?: ReactNode;
  /** The timeline's starting zoom (deep time for the deep-time view). */
  timelineZone?: ZoneView;
}

export async function AppShell({
  initialState,
  title,
  subtitle,
  children,
  stage,
  sidebar,
  country,
  aside,
  timelineZone,
}: AppShellProps) {
  const t = await getTranslations();
  const jar = await cookies();
  const openLanes = openLanesFrom(jar.get(LANES_COOKIE)?.value);
  const civClosed = closedCivRowsFrom(jar.get(CIV_ROWS_COOKIE)?.value);
  const data = getDataSource();
  const deepEvents = await data.getDeepTimeEvents();
  const lane = deepTimeLane(
    deepEvents,
    await data.getSources([...new Set(deepEvents.flatMap((e) => e.source_ids))]),
  );
  const islamicEras = (await data.getEraBands('islam')).map((b) => ({
    id: b.id,
    start: b.valid.start,
    end: b.valid.end,
    name: { en: b.name.en, ar: b.name.ar },
    color: colors[b.color],
    note: b.note ? { en: b.note.en, ar: b.note.ar } : undefined,
    select: { kind: 'civilization' as const, id: b.id, certainty: b.certainty },
  }));

  // Civilizations overview lane: one row per continent (overview records + early cultures).
  const civilizations = civilizationRows(
    await data.getCivilizationsOverview(),
    await data.getEarlyCultures(),
  );

  return (
    <AtlasStoreProvider initialState={initialState}>
      <MotionProvider>
        <CountryProvider country={country ?? null}>
          <Suspense fallback={null}>
            <UrlStateSync />
          </Suspense>
          <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr]">
            <Header />
            <div className="grid min-h-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem]">
              <main className="surface-obsidian flex min-w-0 flex-col">
                {country ? (
                  <CountryHeader />
                ) : (
                  <div className="px-4 pt-3">
                    <h1 className="t-display-lg text-(--accent)">{title}</h1>
                    {subtitle ? <p className="t-body text-(--fg-muted)">{subtitle}</p> : null}
                  </div>
                )}

                <div className="m-4 flex min-h-0 flex-1 flex-col gap-3 xl:flex-row">
                  <section
                    id="map-stage"
                    tabIndex={-1}
                    aria-label={t('map.label')}
                    className="relative min-h-[28rem] min-w-0 flex-1 overflow-hidden border border-(--line) bg-ocean"
                  >
                    {stage ?? (
                      <>
                        <ul
                          aria-label={t('stats.label')}
                          className="absolute start-3 top-3 flex flex-wrap gap-2"
                        >
                          <li className="t-caption border border-(--line) bg-panel px-3 py-1 text-(--fg-muted)">
                            {t('noData')}
                          </li>
                        </ul>
                        <div className="t-body grid h-full place-items-center p-8 text-center text-(--fg-muted)">
                          {children ?? <p>{t('map.placeholder')}</p>}
                        </div>
                      </>
                    )}
                    <StoryPlayer />
                  </section>
                  {/* Key figures beside the map (below it on narrower screens). A fixed box: the
                  list scrolls inside it, so who is listed never resizes the map canvas. */}
                  <div className="relative h-80 xl:h-auto xl:w-80">{aside ?? <KeyFigures />}</div>
                </div>

                {/* The timeline directly under the map (its controls next to the track they
                drive), then Top events. Chosen over splitting the controls above Top events (2026-12-29). */}
                {/* The viewer's open lanes come from a cookie, so the server HTML already has
                the timeline's height (lib/timeline/lanes.ts). */}
                <LanePrefsProvider initial={openLanes} initialCivClosed={civClosed}>
                  <Timeline
                    deepEras={lane.eras}
                    markers={lane.markers}
                    initialZone={timelineZone}
                    islamicEras={islamicEras}
                    civilizations={civilizations}
                  />
                </LanePrefsProvider>
                <TopEvents />
                {/* Takes the height Top events gives up when it collapses (TopEvents.tsx), so
                the map above never resizes. */}
                <div
                  aria-hidden="true"
                  className="fx-height shrink-0"
                  style={{ height: 'var(--top-events-free, 0px)' }}
                />
                {/* The century's events (below Top events, so the map above never moves). */}
                <EventsPanel />
              </main>

              <aside
                aria-label={t('chronicle.title')}
                className="surface-parchment relative border-(--line) lg:border-s"
              >
                {/* On wide screens the Chronicle scrolls in its own column, so its length never
                changes the row height (and with it the map's size). */}
                <div className="p-5 lg:absolute lg:inset-0 lg:overflow-y-auto">
                  <h2 className="t-display-md">{t('chronicle.title')}</h2>
                  <hr className="rule-double my-3" />
                  <p className="t-label text-(--fg-muted)">{t('chronicle.selectedYear')}</p>
                  <TimeLabel className="t-display-lg block" testId="chronicle-time" />
                  <Chronicle overviewExtra={sidebar} />
                </div>
              </aside>
            </div>
          </div>
        </CountryProvider>
      </MotionProvider>
    </AtlasStoreProvider>
  );
}
