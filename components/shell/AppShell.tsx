import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Header } from './Header';
import { TimeLabel } from './TimeLabel';
import { TimelinePlaceholder } from './TimelinePlaceholder';

interface AppShellProps {
  /** Heading shown above the map stage (world, a country, deep time). */
  title: string;
  subtitle?: string;
  children?: ReactNode;
}

export async function AppShell({ title, subtitle, children }: AppShellProps) {
  const t = await getTranslations();

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr]">
      <Header />
      <div className="grid min-h-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <main className="flex min-w-0 flex-col">
          <div className="px-4 pt-3">
            <h1 className="engraved font-display text-xl text-gold">{title}</h1>
            {subtitle ? <p className="text-parchment/70">{subtitle}</p> : null}
          </div>

          <section
            id="map-stage"
            tabIndex={-1}
            aria-label={t('map.label')}
            className="relative m-4 min-h-[22rem] flex-1 overflow-hidden border border-bronze bg-ocean"
          >
            <ul
              aria-label={t('stats.label')}
              className="absolute start-3 top-3 flex flex-wrap gap-2"
            >
              <li className="border border-bronze bg-panel/90 px-3 py-1 text-sm text-parchment/70">
                {t('noData')}
              </li>
            </ul>
            <div className="grid h-full place-items-center p-8 text-center text-parchment/60">
              {children ?? <p>{t('map.placeholder')}</p>}
            </div>
          </section>

          <section
            aria-label={t('events.title')}
            className="mx-4 mb-3 border border-bronze bg-panel px-4 py-3"
          >
            <h2 className="engraved font-display text-sm text-gold">{t('events.title')}</h2>
            <p className="text-parchment/60">{t('noData')}</p>
          </section>

          <TimelinePlaceholder />
        </main>

        <aside
          aria-label={t('chronicle.title')}
          className="border-bronze bg-parchment text-ink lg:border-s"
        >
          <div className="p-5">
            <h2 className="engraved font-display text-lg">{t('chronicle.title')}</h2>
            <hr className="my-3 border-t-[3px] border-double border-bronze/60" />
            <p className="text-sm text-ink/70">{t('chronicle.selectedYear')}</p>
            <TimeLabel className="font-display text-2xl" />
            <p className="mt-4 text-ink/80">{t('chronicle.empty')}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
