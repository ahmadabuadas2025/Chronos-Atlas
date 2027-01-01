'use client';

import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { formatNumber } from '@/lib/i18n/text';
import type { HitUnit } from '@/lib/time/hitGroups';

export interface GroupMember {
  id: string;
  /** Mark span (px from the track's inline start). */
  m0: number;
  m1: number;
  color: string;
  name: string;
  /** Timeline positions (0..1) of its start and end, for zooming in. */
  p0: number;
  p1: number;
  /** Periods it stands for ("+N" bands count several). */
  count?: number;
}

/**
 * Bands too narrow to be their own 24px target (lib/time/hitGroups.ts) share one button:
 * it shows each member's mark and the count, names them all, and zooms the timeline to them.
 */
export function LaneGroup({
  unit,
  rowHeight,
  markTop,
  locale,
  onZoomTo,
  countHidden = false,
}: {
  unit: HitUnit<GroupMember & { row: number; x0: number; x1: number }>;
  rowHeight: number;
  markTop: number;
  locale: Locale;
  onZoomTo?: (from: number, to: number) => void;
  /** Leave out the "+N" (a label on the same row covers that spot); the marks stay. */
  countHidden?: boolean;
}) {
  const t = useTranslations('timeline');
  const members = unit.items;
  const names = members.map((m) => m.name).join(locale === 'ar' ? '\u061B ' : '; ');
  const count = members.reduce((n, m) => n + (m.count ?? 1), 0);
  const from = Math.min(...members.map((m) => m.p0));
  const to = Math.max(...members.map((m) => m.p1));
  const w = unit.x1 - unit.x0;
  return (
    <li
      data-marker
      className="absolute"
      style={{ insetInlineStart: unit.x0, top: unit.row * rowHeight, width: w, height: rowHeight }}
    >
      <button
        type="button"
        className="group absolute inset-0"
        aria-label={t('markerCluster', { count: formatNumber(count, locale), names })}
        title={names}
        onClick={() => onZoomTo?.(from, to)}
        data-lane-group={count}
        data-members={members.map((m) => m.id).join(' ')}
        data-row={unit.row}
      >
        {w >= 24 && !countHidden ? (
          <span
            aria-hidden="true"
            data-lane-count
            className="t-caption absolute top-0 start-0 leading-[17px] whitespace-nowrap text-(--accent-strong)"
          >
            {`+${formatNumber(count, locale)}`}
          </span>
        ) : null}
        {members.map((m, k) => (
          <span
            key={`${m.id}-${k}`}
            aria-hidden="true"
            className="absolute h-1.5 border-x border-obsidian opacity-80 group-hover:opacity-100"
            style={{
              insetInlineStart: m.m0 - unit.x0,
              width: Math.max(2, m.m1 - m.m0),
              top: markTop,
              backgroundColor: m.color,
            }}
          />
        ))}
      </button>
    </li>
  );
}
