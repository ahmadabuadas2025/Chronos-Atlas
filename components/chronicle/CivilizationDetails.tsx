'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { Locale } from '@/i18n/routing';
import type { Figure } from '@/lib/data/schema';
import { civilizationContents } from '@/lib/chronicle/civilization';
import type { ChronicleBundle, CivilizationRef, SourceRef } from '@/lib/chronicle/select';
import { formatTime } from '@/lib/time/format';
import { PRESENT_YEAR, type TimePoint } from '@/lib/time/types';
import { DocumentCard, ImageCard, RecordMeta, useFigureName } from './cards';

const at = (y: number): TimePoint => ({ kind: 'year', year: y });

/**
 * A civilization of the overview lane (data/civilizations_overview.json) in the Chronicle:
 * summary, period (with the published ranges), its states in order, people, documents,
 * licensed pictures and every source with the exact quote that dates it.
 */
export function CivilizationDetails({
  civ,
  data,
  sources,
  locale,
  onOpenPerson,
}: {
  civ: CivilizationRef;
  data: ChronicleBundle;
  sources: ReadonlyMap<string, SourceRef>;
  locale: Locale;
  onOpenPerson: (f: Figure) => void;
}) {
  const t = useTranslations('chronicle.civ');
  const named = useFigureName();
  const c = useMemo(() => civilizationContents(civ, data), [civ, data]);
  const loc = (v: { en: string; ar: string | null }) => (locale === 'ar' ? (v.ar ?? v.en) : v.en);
  const langOf = (v: { en: string; ar: string | null }) =>
    locale === 'ar' && !v.ar ? 'en' : undefined;
  const fmt = (y: number) => formatTime(at(y), locale);
  const start =
    'ago' in civ.start
      ? formatTime({ kind: 'ago', yearsAgo: civ.start.ago }, locale)
      : civ.start.latest !== undefined
        ? t('between', { early: fmt(civ.start.year), late: fmt(civ.start.latest) })
        : fmt(civ.start.year);
  const end = !civ.end
    ? t('today')
    : civ.end.earliest !== undefined
      ? t('between', { early: fmt(civ.end.earliest), late: fmt(civ.end.year) })
      : fmt(civ.end.year);
  const authorOf = (id: string | null) => data.figures.find((f) => f.id === id) ?? null;

  return (
    <div className="flex flex-col gap-3" data-testid="civ-details" data-civ={civ.id}>
      <p className="t-body-sm" lang={langOf(civ.summary)}>
        {loc(civ.summary)}
      </p>
      <p className="t-body-sm" data-testid="civ-period">
        {t('period', { start, end })}
      </p>
      {civ.note ? (
        <p className="t-caption text-(--fg-muted)" lang={langOf(civ.note)}>
          {loc(civ.note)}
        </p>
      ) : null}

      {civ.polities.length ? (
        <section aria-labelledby="civ-states">
          <h4 id="civ-states" className="t-label text-(--fg-muted)">
            {t('states')}
          </h4>
          <ol className="mt-1 flex flex-col gap-1" data-testid="civ-states">
            {civ.polities.map((p) => (
              <li key={p.id} className="t-body-sm" data-polity={p.id}>
                <span lang={langOf(p.name)}>{loc(p.name)}</span>{' '}
                <span className="text-(--fg-muted)">
                  ({fmt(p.start)} – {p.end >= PRESENT_YEAR ? t('today') : fmt(p.end)})
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="civ-people">
        <h4 id="civ-people" className="t-label text-(--fg-muted)">
          {t('people')}
        </h4>
        {c.figures.length ? (
          <ul className="mt-1 flex flex-col gap-1" data-testid="civ-people">
            {c.figures.map((f) => {
              const n = named(f, locale);
              return (
                <li key={f.id}>
                  <button
                    type="button"
                    className="t-body-sm min-h-11 text-start underline-offset-2 hover:text-(--accent) hover:underline"
                    onClick={() => onOpenPerson(f)}
                    data-figure={f.id}
                  >
                    {n.name}
                    {n.honorific ? (
                      <span className="ms-1 text-(--accent)">{n.honorific}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="t-caption text-(--fg-muted)">{t('noPeople')}</p>
        )}
      </section>

      {c.documents.length ? (
        <section aria-labelledby="civ-docs" className="flex flex-col gap-2">
          <h4 id="civ-docs" className="t-label text-(--fg-muted)">
            {t('documents')}
          </h4>
          {c.documents.map((d) => (
            <DocumentCard
              key={d.id}
              doc={d}
              author={authorOf(d.author_figure_id)}
              sources={sources}
              locale={locale}
            />
          ))}
        </section>
      ) : null}

      {c.images.length ? (
        <section aria-labelledby="civ-images" className="flex flex-col gap-2">
          <h4 id="civ-images" className="t-label text-(--fg-muted)">
            {t('images')}
          </h4>
          {c.images.map((img) => (
            <ImageCard key={img.id} image={img} locale={locale} />
          ))}
        </section>
      ) : null}

      <section aria-labelledby="civ-sources">
        <h4 id="civ-sources" className="t-label text-(--fg-muted)">
          {t('sources')}
        </h4>
        <ul className="mt-1 flex flex-col gap-2" data-testid="civ-sources">
          {civ.evidence.map((e, i) => {
            const s = sources.get(e.source_id);
            return (
              <li key={i} className="t-caption" lang="en" dir="ltr">
                <q className="text-(--fg)">{e.quote}</q>
                {' — '}
                {s?.url ? (
                  <a href={s.url} className="underline hover:text-(--accent)">
                    {s.title}
                  </a>
                ) : (
                  (s?.title ?? e.source_id)
                )}
              </li>
            );
          })}
        </ul>
        <RecordMeta
          certainty={civ.certainty}
          sourceIds={civ.source_ids}
          sources={sources}
          locale={locale}
          status={civ.review_status}
          record={`civilizations_overview/${civ.id}`}
          title={civ.name.en}
        />
      </section>
    </div>
  );
}
