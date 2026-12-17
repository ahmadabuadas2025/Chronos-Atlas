import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { Timeline } from '@/components/timeline/Timeline';
import { deepTime } from '@/lib/data/deepTime';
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
}

export async function AppShell({ initialState, title, subtitle, children }: AppShellProps) {
  const t = await getTranslations();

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

            <section
              id="map-stage"
              tabIndex={-1}
              aria-label={t('map.label')}
              className="relative m-4 min-h-[22rem] flex-1 overflow-hidden border border-(--line) bg-ocean"
            >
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
            </section>

            <section
              aria-label={t('events.title')}
              className="surface-dark mx-4 mb-3 border border-(--line) px-4 py-3"
            >
              <h2 className="t-label text-(--accent)">{t('events.title')}</h2>
              <p className="t-body-sm text-(--fg-muted)">{t('noData')}</p>
            </section>

            <Timeline
              deepEras={deepTime.eras.map(({ id, from, to, label, color }) => ({
                id,
                from,
                to,
                label,
                color,
              }))}
              markers={deepTime.markers.map(
                ({ id, yearsAgo, range, label, certainty, sources }) => ({
                  id,
                  yearsAgo,
                  range,
                  label,
                  certainty,
                  sources,
                }),
              )}
            />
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
              <p className="t-body mt-4 text-(--fg-muted)">{t('chronicle.empty')}</p>
            </div>
          </aside>
        </div>
      </div>
    </AtlasStoreProvider>
  );
}
