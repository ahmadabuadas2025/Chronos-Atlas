import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { Chronicle } from '@/components/chronicle/Chronicle';
import { KeyFigures } from '@/components/figures/KeyFigures';
import { Timeline } from '@/components/timeline/Timeline';
import { getDataSource } from '@/lib/data/static';
import { deepTimeLane } from '@/lib/data/timelineLane';
import { AtlasStoreProvider } from '@/lib/store/provider';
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
}

export async function AppShell({
  initialState,
  title,
  subtitle,
  children,
  stage,
  sidebar,
}: AppShellProps) {
  const t = await getTranslations();
  const data = getDataSource();
  const deepEvents = await data.getDeepTimeEvents();
  const lane = deepTimeLane(
    deepEvents,
    await data.getSources([...new Set(deepEvents.flatMap((e) => e.source_ids))]),
  );

  return (
    <AtlasStoreProvider initialState={initialState}>
      <Suspense fallback={null}>
        <UrlStateSync />
      </Suspense>
      <div className="grid min-h-dvh grid-rows-[auto_1fr]">
        <Header />
        <div className="grid min-h-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <main className="surface-obsidian flex min-w-0 flex-col">
            <div className="px-4 pt-3">
              <h1 className="t-display-lg text-(--accent)">{title}</h1>
              {subtitle ? <p className="t-body text-(--fg-muted)">{subtitle}</p> : null}
            </div>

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
              </section>
              {/* Key figures beside the map (below it on narrower screens). A fixed box: the
                  list scrolls inside it, so who is listed never resizes the map canvas. */}
              <div className="relative h-80 xl:h-auto xl:w-80">
                <KeyFigures />
              </div>
            </div>

            <section
              aria-label={t('events.title')}
              className="surface-dark mx-4 mb-3 border border-(--line) px-4 py-3"
            >
              <h2 className="t-label text-(--accent)">{t('events.title')}</h2>
              <p className="t-body-sm text-(--fg-muted)">{t('noData')}</p>
            </section>

            <Timeline deepEras={lane.eras} markers={lane.markers} />
          </main>

          <aside
            aria-label={t('chronicle.title')}
            className="surface-parchment border-(--line) lg:border-s"
          >
            <div className="p-5">
              <h2 className="t-display-md">{t('chronicle.title')}</h2>
              <hr className="rule-double my-3" />
              <p className="t-label text-(--fg-muted)">{t('chronicle.selectedYear')}</p>
              <TimeLabel className="t-display-lg block" testId="chronicle-time" />
              <Chronicle overviewExtra={sidebar} />
            </div>
          </aside>
        </div>
      </div>
    </AtlasStoreProvider>
  );
}
