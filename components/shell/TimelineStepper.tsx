'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { useAtlas } from '@/lib/store/provider';
import { addYears } from '@/lib/time/types';
import { TimeLabel } from './TimeLabel';

const STEP = 100;

/** Temporary stepper so the store/URL wiring can be exercised. Replaced in phase 3. */
export function TimelineStepper() {
  const t = useTranslations('timeline');
  const time = useAtlas((s) => s.time);
  const setTime = useAtlas((s) => s.setTime);
  const year = time.kind === 'year' ? time.year : null;
  const step = (delta: number) => {
    if (year !== null) setTime({ kind: 'year', year: addYears(year, delta) });
  };

  return (
    <section aria-label={t('label')} className="surface-dark border-t border-(--line) px-4 py-3">
      <div className="flex items-center justify-center gap-4">
        <Button variant="secondary" disabled={year === null} onClick={() => step(-STEP)}>
          {t('earlier')}
        </Button>
        <output aria-live="polite" className="min-w-48 text-center">
          <TimeLabel className="t-display-md text-(--accent-strong)" />
        </output>
        <Button variant="secondary" disabled={year === null} onClick={() => step(STEP)}>
          {t('later')}
        </Button>
      </div>
      <p className="t-caption mt-1 text-center text-(--fg-muted)">{t('placeholder')}</p>
    </section>
  );
}
