'use client';

import { useTranslations } from 'next-intl';
import { useAtlasStore } from '@/lib/store/atlas';
import { addYears } from '@/lib/time/types';
import { TimeLabel } from './TimeLabel';

const STEP = 100;

/** Temporary stepper so the store/URL wiring can be exercised. Replaced in phase 3. */
export function TimelinePlaceholder() {
  const t = useTranslations('timeline');
  const time = useAtlasStore((s) => s.time);
  const setTime = useAtlasStore((s) => s.setTime);
  const year = time.kind === 'year' ? time.year : null;

  const btn =
    'min-h-11 min-w-11 border border-bronze px-3 text-sm hover:border-gold disabled:opacity-40';

  return (
    <section aria-label={t('label')} className="border-t border-bronze bg-panel px-4 py-3">
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          className={btn}
          disabled={year === null}
          onClick={() => year !== null && setTime({ kind: 'year', year: addYears(year, -STEP) })}
        >
          {t('earlier')}
        </button>
        <output
          aria-live="polite"
          className="font-display min-w-40 text-center text-xl text-gold-bright"
        >
          <TimeLabel />
        </output>
        <button
          type="button"
          className={btn}
          disabled={year === null}
          onClick={() => year !== null && setTime({ kind: 'year', year: addYears(year, STEP) })}
        >
          {t('later')}
        </button>
      </div>
      <p className="mt-1 text-center text-sm text-parchment/60">{t('placeholder')}</p>
    </section>
  );
}
