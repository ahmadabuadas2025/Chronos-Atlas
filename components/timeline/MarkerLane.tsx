'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import type { Locale } from '@/i18n/routing';
import type { Certainty } from '@/lib/design/labels';
import { uiText } from '@/lib/i18n/catalog';
import { formatNumber, type LocalizedText } from '@/lib/i18n/text';
import { formatTime } from '@/lib/time/format';
import { toPosition } from '@/lib/time/scale';
import type { TimePoint } from '@/lib/time/types';
import { toViewFraction, type View } from '@/lib/time/view';

export interface TimelineMarker {
  id: string;
  yearsAgo: number;
  range: { min: number; max: number } | null;
  label: LocalizedText;
  certainty: Certainty;
  sources: { title: string; url: string; accessed: number }[];
}

const ago = (yearsAgo: number): TimePoint => ({ kind: 'ago', yearsAgo });

/**
 * Deep-time markers. Each is a button (jump to the moment); hovering or focusing it opens
 * a card with the central value, the range and the sources.
 */
export function MarkerLane({
  markers,
  view,
  width,
  locale,
  onSelect,
}: {
  markers: TimelineMarker[];
  view: View;
  /** Track width in px, to size hit areas so neighbours never cover each other. */
  width: number;
  locale: Locale;
  onSelect: (t: TimePoint) => void;
}) {
  const t = useTranslations('timeline');
  const [active, setActive] = useState<string | null>(null);
  const baseId = useId();
  const xs = markers.map((m) => toViewFraction(view, toPosition(ago(m.yearsAgo))) * width);
  /** Hit-area width: 44px, narrowed to the space between neighbours (min 16px). */
  const hitWidth = (i: number) => {
    const gaps = [xs[i - 1], xs[i + 1]]
      .filter((x): x is number => x !== undefined)
      .map((x) => Math.abs(x - xs[i]!));
    return Math.max(16, Math.min(44, ...gaps));
  };

  return (
    <ul className="relative" aria-label={t('laneMarkers')}>
      {markers.map((m, i) => {
        const hit = hitWidth(i);
        const f = toViewFraction(view, toPosition(ago(m.yearsAgo)));
        if (f < 0 || f > 1) return null;
        const open = active === m.id;
        const tipId = `${baseId}-${m.id}`;
        const value = formatTime(ago(m.yearsAgo), locale);
        // Keep the card on screen near the ends of the track.
        const align =
          f < 0.2
            ? 'start-0 -ms-5'
            : f > 0.8
              ? 'end-0 -me-5'
              : 'start-0 -translate-x-1/2 rtl:translate-x-1/2';
        return (
          <li
            key={m.id}
            data-marker
            className="absolute inset-y-0 w-0"
            style={{ insetInlineStart: `${f * 100}%` }}
            onMouseEnter={() => setActive(m.id)}
            onMouseLeave={() => setActive((a) => (a === m.id ? null : a))}
            onFocus={() => setActive(m.id)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setActive(null);
            }}
          >
            <button
              type="button"
              className="absolute top-0 grid h-11 place-items-center"
              style={{ width: hit, marginInlineStart: -hit / 2 }}
              aria-label={`${m.label[locale]}, ${value}`}
              aria-describedby={open ? tipId : undefined}
              onClick={() => onSelect(ago(m.yearsAgo))}
              data-testid={`marker-${m.id}`}
            >
              <span
                className="size-2.5 rotate-45 border border-gold bg-obsidian"
                aria-hidden="true"
              />
            </button>
            {open ? (
              <div
                id={tipId}
                role="tooltip"
                className={`surface-parchment absolute bottom-full z-20 mb-1 w-72 border border-(--line) p-3 shadow-lg ${align}`}
                data-testid="marker-tooltip"
              >
                <p className="t-label text-(--fg)">{m.label[locale]}</p>
                <p className="t-body mt-0.5 text-(--fg)">
                  <bdi>{value}</bdi>
                </p>
                {m.range ? (
                  <p className="t-body-sm text-(--fg-muted)">
                    {uiText('ui.range', locale)}: <bdi>{formatTime(ago(m.range.max), locale)}</bdi>{' '}
                    – <bdi>{formatTime(ago(m.range.min), locale)}</bdi>
                  </p>
                ) : null}
                <div className="mt-2">
                  <CertaintyBadge level={m.certainty} locale={locale} />
                </div>
                <p className="t-caption mt-2 text-(--fg-muted)">{uiText('ui.source', locale)}:</p>
                <ul className="t-caption space-y-1 text-(--fg)">
                  {m.sources.map((s) => (
                    <li key={s.url + s.title}>
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        lang="en"
                        dir="ltr"
                        className="text-(--accent) underline underline-offset-2"
                      >
                        {s.title}
                      </a>{' '}
                      <span className="text-(--fg-muted)">
                        (
                        {uiText('ui.accessed', locale, {
                          year: formatNumber(s.accessed, locale, { grouping: false }),
                        })}
                        )
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
