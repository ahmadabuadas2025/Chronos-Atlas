'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import type { Locale } from '@/i18n/routing';
import type { LaneBound, TimelineMarker } from '@/lib/data/timelineLane';
import { uiText } from '@/lib/i18n/catalog';
import { formatNumber } from '@/lib/i18n/text';
import { formatTime } from '@/lib/time/format';
import { toPosition } from '@/lib/time/scale';
import type { TimePoint } from '@/lib/time/types';
import { toViewFraction, type View } from '@/lib/time/view';

export type { TimelineMarker };

const ago = (yearsAgo: number): TimePoint => ({ kind: 'ago', yearsAgo });
const clamp01 = (f: number) => Math.min(1, Math.max(0, f));
const pct = (f: number) => `${f * 100}%`;
/** Smallest target and spacing, in CSS px (WCAG 2.5.8). */
const MIN_TARGET = 24;

/** A published range drawn on the track, clamped so it never runs past either end of the view. */
function Whisker({ view, b, testId }: { view: View; b: LaneBound; testId: string }) {
  if (b.earliest === null || b.latest === null) return null;
  const f0 = toViewFraction(view, toPosition(ago(b.earliest)));
  const f1 = toViewFraction(view, toPosition(ago(b.latest)));
  if (f1 < 0 || f0 > 1) return null;
  const a = clamp01(f0);
  const z = clamp01(f1);
  return (
    <span
      data-testid={testId}
      className="absolute top-[2.375rem] h-px bg-gold/70"
      style={{ insetInlineStart: pct(a), width: pct(z - a) }}
    />
  );
}

function RangeLine({ label, b, locale }: { label: string; b: LaneBound; locale: Locale }) {
  if (b.earliest === null || b.latest === null) return null;
  return (
    <p className="t-body-sm text-(--fg-muted)">
      {label}: <bdi>{formatTime(ago(b.earliest), locale)}</bdi> –{' '}
      <bdi>{formatTime(ago(b.latest), locale)}</bdi>
    </p>
  );
}

/**
 * Deep-time markers. A point is a diamond; a span (e.g. the Great Oxidation Event) is a band
 * from start to end, with its diamond at the start. Published ranges are thin whiskers,
 * clamped to the track. Each diamond is a button (jump to the moment); hovering or focusing it
 * opens a card with the value, ranges, certainty and sources.
 */
export function MarkerLane({
  markers,
  view,
  width,
  locale,
  onSelect,
  onZoomTo,
}: {
  markers: TimelineMarker[];
  view: View;
  /** Track width in px, to size hit areas so neighbours never cover each other. */
  width: number;
  locale: Locale;
  onSelect: (t: TimePoint) => void;
  /** Zoom the timeline so the track positions [from, to] fill the view (clusters). */
  onZoomTo?: (from: number, to: number) => void;
}) {
  const t = useTranslations('timeline');
  const [active, setActive] = useState<string | null>(null);
  const baseId = useId();
  const ps = markers.map((m) => toPosition(ago(m.start.value)));
  const fs = ps.map((p) => toViewFraction(view, p));
  // Targets are at least 24px apart (WCAG 2.5.8): markers closer than that on screen merge
  // into one numbered button that zooms the timeline in until they separate.
  const visible = markers
    .map((_, i) => i)
    .filter((i) => fs[i]! >= 0 && fs[i]! <= 1)
    .sort((a, b) => fs[a]! - fs[b]!);
  const groups: number[][] = [];
  for (const i of visible) {
    const g = groups[groups.length - 1];
    if (g && (fs[i]! - fs[g[g.length - 1]!]!) * width < MIN_TARGET) g.push(i);
    else groups.push([i]);
  }
  const centre = (g: number[]) => g.reduce((s, i) => s + fs[i]!, 0) / g.length;
  const cx = groups.map((g) => centre(g) * width);
  /** Hit-area width: 44px, narrowed to the space between neighbours (min 24px). */
  const hitWidth = (k: number) => {
    const gaps = [cx[k - 1], cx[k + 1]]
      .filter((x): x is number => x !== undefined)
      .map((x) => Math.abs(x - cx[k]!));
    return Math.max(MIN_TARGET, Math.min(44, ...gaps));
  };
  const singles = new Map(groups.flatMap((g, k) => (g.length === 1 ? [[g[0]!, k]] : [])));

  return (
    <div className="relative">
      {/* Bands and whiskers sit under the buttons and take no pointer events. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {markers.map((m) => {
          let band = null;
          if (m.end) {
            const f0 = toViewFraction(view, toPosition(ago(m.start.value)));
            const f1 = toViewFraction(view, toPosition(ago(m.end.value)));
            if (f1 >= 0 && f0 <= 1) {
              const a = clamp01(f0);
              const z = clamp01(f1);
              band = (
                <span
                  data-testid={`band-${m.id}`}
                  className="absolute top-[1.875rem] h-1.5 border-y border-gold/80 bg-gold/40"
                  style={{ insetInlineStart: pct(a), width: `max(2px, ${pct(z - a)})` }}
                />
              );
            }
          }
          return (
            <span key={m.id}>
              {band}
              <Whisker view={view} b={m.start} testId={`range-${m.id}-start`} />
              {m.end ? <Whisker view={view} b={m.end} testId={`range-${m.id}-end`} /> : null}
            </span>
          );
        })}
      </div>

      <ul className="relative h-full" aria-label={t('laneMarkers')}>
        {groups.map((g, k) => {
          if (g.length === 1) return null;
          const hit = hitWidth(k);
          const names = g
            .map((i) => markers[i]!.label[locale])
            .join(locale === 'ar' ? '\u060C ' : ', ');
          const from = Math.min(...g.map((i) => ps[i]!));
          const to = Math.max(...g.map((i) => ps[i]!));
          return (
            <li
              key={`cluster-${g.map((i) => markers[i]!.id).join('-')}`}
              data-marker
              className="absolute inset-y-0 w-0"
              style={{ insetInlineStart: pct(centre(g)) }}
            >
              <button
                type="button"
                className="t-caption absolute top-0 grid h-11 place-items-center text-(--accent-strong)"
                style={{ width: hit, marginInlineStart: -hit / 2 }}
                aria-label={t('markerCluster', { count: formatNumber(g.length, locale), names })}
                title={names}
                onClick={() => onZoomTo?.(from, to)}
                data-testid="marker-cluster"
                data-count={g.length}
              >
                <span
                  aria-hidden="true"
                  className="grid size-5 place-items-center rounded-full border border-gold bg-obsidian leading-none"
                >
                  {formatNumber(g.length, locale)}
                </span>
              </button>
            </li>
          );
        })}
        {markers.map((m, i) => {
          const k = singles.get(i);
          if (k === undefined) return null;
          const hit = hitWidth(k);
          const f = fs[i]!;
          const open = active === m.id;
          const tipId = `${baseId}-${m.id}`;
          const start = formatTime(ago(m.start.value), locale);
          const end = m.end ? formatTime(ago(m.end.value), locale) : null;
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
              style={{ insetInlineStart: pct(f) }}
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
                aria-label={`${m.label[locale]}, ${end ? `${start} – ${end}` : start}`}
                aria-describedby={open ? tipId : undefined}
                onClick={() => onSelect(ago(m.start.value))}
                data-testid={`marker-${m.id}`}
              >
                <span
                  className="fx-tick size-2.5 rotate-45 border border-gold bg-obsidian"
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
                    <bdi>{start}</bdi>
                    {end ? (
                      <>
                        {' – '}
                        <bdi>{end}</bdi>
                      </>
                    ) : null}
                  </p>
                  {m.end ? (
                    <>
                      <RangeLine
                        label={uiText('ui.rangeStart', locale)}
                        b={m.start}
                        locale={locale}
                      />
                      <RangeLine label={uiText('ui.rangeEnd', locale)} b={m.end} locale={locale} />
                    </>
                  ) : (
                    <RangeLine label={uiText('ui.range', locale)} b={m.start} locale={locale} />
                  )}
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
    </div>
  );
}
