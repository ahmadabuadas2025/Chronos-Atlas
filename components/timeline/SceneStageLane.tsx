'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import type { DeepTimeStage } from '@/lib/data/schema';
import { stageAnchor, type StageLike } from '@/lib/deepTime/stages';
import { formatNumber } from '@/lib/i18n/text';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { toPosition } from '@/lib/time/scale';
import type { TimePoint } from '@/lib/time/types';
import { toViewFraction, type View } from '@/lib/time/view';
import { loadStages } from '@/components/deepTime/scenes/stagesData';

const pct = (f: number) => `${f * 100}%`;
/** Targets at least 24 px apart (WCAG 2.5.8); closer stages share one button with a list. */
const MIN_GAP = 24;
const ago = (yearsAgo: number): TimePoint => ({ kind: 'ago', yearsAgo });

interface Item {
  stage: DeepTimeStage;
  anchor: number;
  f: number;
}

/**
 * The deep-time scenes' stages on the timeline (DEEP_TIME_SCENES only). Each is a button that
 * moves time to the stage; stages too close to tell apart (first light is 380,000 years after
 * the Big Bang) share a button that opens the list of them.
 */
export function SceneStageLane({
  view,
  width,
  locale,
}: {
  view: View;
  width: number;
  locale: Locale;
}) {
  const t = useTranslations('deepScenes');
  const store = useAtlasStoreApi();
  const time = useAtlas((s) => s.time);
  const [stages, setStages] = useState<DeepTimeStage[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let alive = true;
    loadStages().then(
      (d) => alive && setStages(d.stages),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, []);

  const groups = useMemo(() => {
    const like: StageLike[] = stages.map((s) => ({
      id: s.id,
      scene: s.scene,
      start: 'ago' in s.start ? s.start.ago : 0,
      moment: s.moment,
    }));
    const items: Item[] = stages
      .map((s, i) => {
        const anchor = stageAnchor(like, like[i]!);
        return { stage: s, anchor, f: toViewFraction(view, toPosition(ago(anchor))) };
      })
      .filter((x) => x.f >= 0 && x.f <= 1);
    const out: Item[][] = [];
    for (const it of items) {
      const last = out.at(-1);
      if (last && (it.f - last.at(-1)!.f) * width < MIN_GAP) last.push(it);
      else out.push([it]);
    }
    return out;
  }, [stages, view, width]);

  useEffect(() => {
    if (open === null) return;
    listRef.current?.querySelector('button')?.focus();
  }, [open]);

  const go = (it: Item) => {
    store.getState().setPlaying(false);
    store.getState().setTime(ago(it.anchor));
    setOpen(null);
  };
  const current = time.kind === 'ago' ? time.yearsAgo : null;
  const name = (it: Item) => `${it.stage.title[locale]} · ${formatTime(ago(it.anchor), locale)}`;

  return (
    <ul className="relative" aria-label={t('markers')} data-testid="lane-scene-stages">
      {groups.map((g, k) => {
        const f = (g[0]!.f + g.at(-1)!.f) / 2;
        const here = g.some((it) => current === it.anchor);
        if (g.length === 1) {
          const it = g[0]!;
          return (
            <li
              key={it.stage.id}
              className="absolute inset-y-0"
              style={{ insetInlineStart: pct(f) }}
            >
              <button
                type="button"
                data-marker
                data-scene-stage={it.stage.id}
                onClick={() => go(it)}
                title={name(it)}
                aria-label={name(it)}
                className="absolute top-1/2 -ms-3 grid size-6 -translate-y-1/2 place-items-center"
              >
                <span
                  className={`block size-2.5 rotate-45 border border-gold-bright ${here ? 'bg-gold-bright' : 'bg-obsidian'}`}
                />
              </button>
            </li>
          );
        }
        const names = g.map((it) => it.stage.title[locale]).join(', ');
        return (
          <li key={`g${k}`} className="absolute inset-y-0" style={{ insetInlineStart: pct(f) }}>
            <button
              type="button"
              data-marker
              data-scene-group={g.map((it) => it.stage.id).join(' ')}
              aria-expanded={open === k}
              onClick={() => setOpen(open === k ? null : k)}
              title={names}
              aria-label={t('markersGroup', { count: formatNumber(g.length, locale), names })}
              className={`t-caption absolute top-1/2 -ms-3 grid h-6 min-w-6 -translate-y-1/2 place-items-center border border-gold-bright px-1 ${here ? 'bg-gold-bright text-ink' : 'bg-obsidian text-(--fg)'}`}
            >
              {formatNumber(g.length, locale)}
            </button>
            {open === k ? (
              <ul
                ref={listRef}
                className="surface-dark absolute bottom-full z-30 mb-1 -ms-3 w-max max-w-[18rem] border border-(--line) bg-panel py-1"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setOpen(null);
                  }
                }}
                data-testid="scene-stage-list"
              >
                {g.map((it) => (
                  <li key={it.stage.id}>
                    <button
                      type="button"
                      data-marker
                      data-scene-stage={it.stage.id}
                      onClick={() => go(it)}
                      className="t-caption block min-h-11 w-full px-3 text-start hover:bg-bronze/40"
                    >
                      {name(it)}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
