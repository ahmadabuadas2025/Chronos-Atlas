'use client';

import { useLocale, useTranslations } from 'next-intl';
import { memo, useMemo, useState } from 'react';
import { TimeValueText } from '@/components/chronicle/cards';
import { Chip } from '@/components/ui/Chip';
import { MedallionMark } from '@/components/ui/Medallion';
import type { Locale } from '@/i18n/routing';
import { useChronicleData } from '@/lib/chronicle/useChronicleData';
import type { Figure } from '@/lib/data/schema';
import { honorificFor } from '@/lib/figures/honorific';
import {
  FIGURE_FILTERS,
  keyFigures,
  type FigureFilter,
  type KeyFigure,
} from '@/lib/figures/keyFigures';
import { formatList } from '@/lib/i18n/text';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { useOpenFigure } from './useOpenFigure';

const ROLES = new Set([
  'prophet',
  'merchant',
  'caliph',
  'scholar',
  'general',
  'emperor',
  'shahanshah',
  'king',
]);

/**
 * Key figures beside the map: people alive or reigning at the selected moment, most relevant
 * first (see lib/figures/keyFigures.ts), with filter chips. Opening one shows the profile in
 * the Chronicle, highlights their polity and flies the map to its capital.
 */
export function KeyFigures() {
  const t = useTranslations('figures');
  const data = useChronicleData();
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  const [filter, setFilter] = useState<FigureFilter>('all');
  const list = useMemo(
    () => (data ? keyFigures(data.figures, time, { focus, filter }) : null),
    [data, time, focus, filter],
  );
  // Re-render the list only when who is listed (or which reign) changes, not on every frame.
  const year = time.kind === 'year' ? time.year : null;
  const rows = list?.map((k) => ({
    ...k,
    reign: k.reigning
      ? k.figure.reigns.find((r) => year !== null && r.valid.start <= year && year <= r.valid.end)
      : undefined,
  }));
  const key =
    rows
      ?.map((r) => `${r.figure.id}@${r.reign?.polity_id ?? ''}${r.reign?.valid.start ?? ''}`)
      .join(',') ?? '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => rows ?? null, [key, data]);

  return (
    <section
      aria-labelledby="key-figures-title"
      className="surface-dark absolute inset-0 flex flex-col border border-(--line)"
      data-testid="key-figures"
    >
      <div className="border-b border-(--line) px-4 pt-3 pb-2">
        <h2 id="key-figures-title" className="t-label text-(--accent)">
          {t('title')}
        </h2>
        <div role="group" aria-label={t('filtersLabel')} className="mt-2 flex flex-wrap gap-1.5">
          {FIGURE_FILTERS.map((f) => (
            <Chip
              key={f}
              size="sm"
              pressed={filter === f}
              onClick={() => setFilter(f)}
              data-filter={f}
            >
              {t(`filters.${f}`)}
            </Chip>
          ))}
        </div>
        <p className="t-caption mt-2 text-(--fg-muted)">
          {focus === 'islam' ? t('orderIslam') : focus === 'prophets' ? t('orderProphets') : null}{' '}
          {t('order')}
        </p>
      </div>
      <FigureList list={stable} />
    </section>
  );
}

type Row = KeyFigure & { reign: Figure['reigns'][number] | undefined };

const FigureList = memo(function FigureList({ list }: { list: Row[] | null }) {
  const t = useTranslations('figures');
  const tRoot = useTranslations();
  if (!list) return <p className="t-body-sm px-4 py-3 text-(--fg-muted)">{t('loading')}</p>;
  if (!list.length)
    return (
      <p className="t-body-sm px-4 py-3 text-(--fg-muted)" data-testid="key-figures-empty">
        {tRoot('noData')} {t('none')}
      </p>
    );
  return (
    <ol className="min-h-0 flex-1 overflow-y-auto px-2 py-2" aria-label={t('title')}>
      {list.map((k) => (
        <FigureRow key={k.figure.id} k={k} />
      ))}
    </ol>
  );
});

function FigureRow({ k }: { k: Row }) {
  const locale = useLocale() as Locale;
  const t = useTranslations('figures');
  const tc = useTranslations('chronicle');
  const meta = useMapMeta();
  const open = useOpenFigure();
  const f = k.figure;
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  const h = honorificFor(f);
  const honorific = h ? tc(`honorific.${h}`) : null;
  const name = f.name[locale];
  const roles = f.roles.filter((r) => ROLES.has(r)).map((r) => t(`roles.${r}`));
  const reign = k.reign;
  const polity = reign ? meta?.polities[reign.polity_id] : undefined;
  const polityName = polity ? ((locale === 'ar' ? polity[1] : null) ?? polity[0]) : null;

  return (
    <li>
      <button
        type="button"
        className="flex min-h-11 w-full items-start gap-3 px-2 py-2 text-start hover:bg-(--fg)/5 focus-visible:bg-(--fg)/5"
        onClick={() => open(f)}
        aria-label={`${name}${honorific ? ` ${honorific}` : ''}: ${t('open')}`}
        data-key-figure={f.id}
      >
        <MedallionMark name={name} lang={locale} />
        <span className="flex min-w-0 flex-col">
          <span className="t-body font-semibold text-(--fg)">
            {name}
            {honorific ? <span className="ms-1 text-(--accent)">{honorific}</span> : null}
          </span>
          {/* The name in the other language (Arabic names in data may await review). */}
          <span lang={other} className="t-body-sm text-(--fg-muted)">
            {f.name[other]}
          </span>
          <span className="t-caption text-(--fg-muted)">
            {roles.length ? formatList(roles, locale) : tc(`kinds.${f.kind}`)}
            {k.reigning ? (
              <span className="text-(--accent-strong)" data-testid="key-figure-reigning">
                {' · '}
                {t('reigning')}
              </span>
            ) : null}
          </span>
          <span className="t-caption text-(--fg-muted)">
            {f.born ? <TimeValueText v={f.born} locale={locale} /> : tc('unknown')} –{' '}
            {f.died ? <TimeValueText v={f.died} locale={locale} /> : tc('unknown')}
          </span>
          {reign && polityName ? (
            <span className="t-caption text-(--fg-muted)">
              {polityName}:{' '}
              <bdi>{formatTime({ kind: 'year', year: reign.valid.start }, locale)}</bdi> –{' '}
              <bdi>{formatTime({ kind: 'year', year: reign.valid.end }, locale)}</bdi>
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}
