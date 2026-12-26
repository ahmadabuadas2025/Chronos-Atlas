'use client';

import { useLocale } from 'next-intl';
import { useRef } from 'react';
import type { Locale } from '@/i18n/routing';
import { useMotion } from '@/lib/motion/settings';
import { useAtlas } from '@/lib/store/provider';
import { formatTimeParts, TIME_SEPARATOR } from '@/lib/time/format';
import { toPosition } from '@/lib/time/scale';
import { TimeText } from './TimeText';

/** ASCII or Arabic-Indic digit. */
const ARABIC_ZERO = 0x0660;
const isDigit = (c: string) => {
  const n = c.codePointAt(0) ?? 0;
  return (n >= 48 && n <= 57) || (n >= ARABIC_ZERO && n <= ARABIC_ZERO + 9);
};

/**
 * The selected moment; in Islamic focus the Hijri range follows the CE year. With motion on
 * (phase 12) the digits roll like an odometer: each digit sits in a clipping cell, and the
 * digit it replaces is drawn by a ::before from data-prev, so the text content is exactly the
 * formatted time (screen readers and the code-point tests see no extra characters).
 */
export function TimeLabel({ className, testId }: { className?: string; testId?: string }) {
  const locale = useLocale() as Locale;
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  const motion = useMotion();
  const options = { hijri: focus === 'islam' };
  const prev = useRef<{ parts: string[]; p: number; n: number } | null>(null);

  if (!motion) {
    prev.current = null;
    return (
      <span className={className} data-testid={testId}>
        <TimeText time={time} locale={locale} options={options} />
      </span>
    );
  }

  const parts = formatTimeParts(time, locale, options);
  const p = toPosition(time);
  const before = prev.current;
  const changed = !before || before.parts.join('|') !== parts.join('|');
  const n = changed ? (before?.n ?? 0) + 1 : before.n;
  const roll = before && changed ? (p >= before.p ? 'up' : 'down') : null;
  prev.current = { parts, p, n };

  return (
    <span className={className} data-testid={testId} data-odometer="true">
      {parts.map((part, i) => {
        const old = before?.parts[i] ?? '';
        const chars = [...part];
        const oldChars = [...old];
        return (
          <span key={i}>
            {i > 0 ? TIME_SEPARATOR[locale] : null}
            <bdi>
              {chars.map((c, k) => {
                if (!isDigit(c)) return c;
                // Align digits from the end, so 999 → 1000 rolls the right columns.
                const o = oldChars[oldChars.length - (chars.length - k)] ?? '';
                const rolls = roll !== null && o !== c;
                return (
                  <span key={`${k}`} className="odo-cell">
                    <span
                      key={rolls ? `${c}-${n}` : c}
                      className="odo"
                      data-roll={rolls ? roll : undefined}
                      data-prev={rolls && isDigit(o) ? o : undefined}
                    >
                      {c}
                    </span>
                  </span>
                );
              })}
            </bdi>
          </span>
        );
      })}
    </span>
  );
}
