'use client';

import { ProphetDating } from '@/components/figures/ProphetDating';
import { QuranRefs } from '@/components/ui/QuranRefs';
import { visibleRegion } from '@/lib/map/regions';
import { m } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { AiVerifiedBadge } from '@/components/ui/AiVerifiedBadge';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { ReportError } from '@/components/chronicle/ReportError';
import { Medallion } from '@/components/ui/Medallion';
import { PictureFrame } from '@/components/ui/PictureFrame';
import type { SourceRef } from '@/lib/chronicle/select';
import type { SelectionDetail } from '@/lib/store/selection';
import type {
  AtlasDocument,
  AtlasEvent,
  AtlasImage,
  Figure,
  TimeValue,
  When,
} from '@/lib/data/schema';
import { sourceCountForms } from '@/lib/design/labels';
import { honorificFor } from '@/lib/figures/honorific';
import { imageForFigure } from '@/lib/figures/imagePolicy';
import { lifeRangeText } from '@/lib/figures/lifeRange';
import { formatCount, formatList } from '@/lib/i18n/text';
import { formatTime } from '@/lib/time/format';
import type { TimePoint } from '@/lib/time/types';
import { ChevronIcon } from '@/components/ui/icons';

/** A stored time value as a moment (central value). */
export const pointOf = (v: TimeValue): TimePoint =>
  'ago' in v ? { kind: 'ago', yearsAgo: v.ago } : { kind: 'year', year: v.year };

export function TimeValueText({ v, locale }: { v: TimeValue; locale: Locale }) {
  return <bdi>{formatTime(pointOf(v), locale)}</bdi>;
}

export function WhenText({ when, locale }: { when: When; locale: Locale }) {
  if (when.kind === 'point') return <TimeValueText v={when.at} locale={locale} />;
  return (
    <>
      <TimeValueText v={when.start} locale={locale} /> –{' '}
      <TimeValueText v={when.end} locale={locale} />
    </>
  );
}

const text = (l: { en: string; ar: string }, locale: Locale) => (locale === 'ar' ? l.ar : l.en);

/** The published range of a moment (earliest – latest), when the source gives one. */
function RangeText({ when, locale, label }: { when: When; locale: Locale; label: string }) {
  const values = when.kind === 'point' ? [when.at] : [when.start, when.end];
  const ranged = values.filter((v) => v.earliest !== undefined && v.latest !== undefined);
  if (!ranged.length) return null;
  const at = (v: TimeValue, k: 'earliest' | 'latest'): TimePoint =>
    'ago' in v ? { kind: 'ago', yearsAgo: v[k]! } : { kind: 'year', year: v[k]! };
  return (
    <p className="t-caption mt-1 text-(--fg-muted)" data-testid="event-range">
      {label}:{' '}
      {ranged.map((v, i) => (
        <span key={i}>
          {i ? ' · ' : null}
          <bdi>{formatTime(at(v, 'earliest'), locale)}</bdi> –{' '}
          <bdi>{formatTime(at(v, 'latest'), locale)}</bdi>
        </span>
      ))}
    </p>
  );
}

/**
 * Certainty, the "AI-verified" badge for records the Historian agents published, a source
 * count that opens to the list of sources, and "Report an error" (when reports are on).
 */
export function RecordMeta({
  certainty,
  sourceIds,
  sources,
  locale,
  status,
  record,
  title,
}: {
  certainty: AtlasEvent['certainty'];
  sourceIds: readonly string[];
  sources: ReadonlyMap<string, SourceRef>;
  locale: Locale;
  /** The record's review_status. */
  status: string;
  /** "events/<id>", "figures/<id>", "documents/<id>". */
  record: string;
  /** The record's title or name as shown. */
  title: string;
}) {
  const t = useTranslations('chronicle');
  const list = sourceIds.map((id) => sources.get(id)).filter((s) => s !== undefined);
  return (
    <div className="mt-2 flex flex-col gap-1">
      <CertaintyBadge level={certainty} locale={locale} />
      {status === 'agent_verified' ? <AiVerifiedBadge /> : null}
      <details className="t-caption text-(--fg-muted)">
        <summary className="inline-flex min-h-11 cursor-pointer items-center underline-offset-2 hover:underline">
          {formatCount(sourceIds.length, sourceCountForms, locale)}
        </summary>
        <ul aria-label={t('sources')} className="mt-1 flex flex-col gap-1 ps-4">
          {list.map((s) => (
            <li key={s.id} lang="en" dir="ltr" className="text-start">
              {s.url ? (
                <a href={s.url} className="underline hover:text-(--accent)">
                  {s.title}
                </a>
              ) : (
                s.title
              )}
              {s.license ? <> · {s.license.name}</> : null}
            </li>
          ))}
        </ul>
      </details>
      <ReportError record={record} title={title} locale={locale} />
    </div>
  );
}

const card = 'border border-(--line) bg-(--bg) p-3';

export function EventCard({
  event,
  sources,
  locale,
  detail = false,
  picture = null,
}: {
  event: AtlasEvent;
  sources: ReadonlyMap<string, SourceRef>;
  locale: Locale;
  /** Opened from the Top events window: focusable title, place shown. */
  detail?: boolean;
  /** A licensed picture of the event (deep-time markers), shown with credit and licence. */
  picture?: AtlasImage | null;
}) {
  const t = useTranslations('chronicle');
  const place = event.place;
  const region = visibleRegion(place);
  return (
    <article
      className={`${card} ${detail ? 'border-(--accent)' : ''}`}
      data-testid={detail ? 'chronicle-event-detail' : 'chronicle-event'}
      data-id={event.id}
    >
      {detail && picture ? (
        // Opened: the picture first.
        <div className="mb-2" data-testid="event-picture-top">
          <ImageCard image={picture} locale={locale} />
        </div>
      ) : null}
      <p className="t-caption text-(--fg-muted)">
        {event.topic ? t(`topics.${event.topic}`) : t(`categories.${event.category}`)} ·{' '}
        <WhenText when={event.when} locale={locale} />
      </p>
      <h4
        id={detail ? 'event-detail-title' : undefined}
        tabIndex={detail ? -1 : undefined}
        className="t-body font-semibold text-(--fg)"
      >
        {text(event.title, locale)}
      </h4>
      <p className="t-body-sm mt-1">{text(event.summary, locale)}</p>
      <RangeText when={event.when} locale={locale} label={t('range')} />
      <QuranRefs refs={event.quran_refs} locale={locale} />
      {picture && !detail ? (
        <div className="mt-2">
          <ImageCard image={picture} locale={locale} />
        </div>
      ) : null}
      {detail && place ? (
        <p className="t-caption mt-1 text-(--fg-muted)" data-testid="event-place">
          {t('place')}:{' '}
          {place.name ? (
            locale === 'ar' && place.name.ar ? (
              place.name.ar
            ) : (
              <span lang="en">{place.name.en}</span>
            )
          ) : (
            <bdi dir="ltr">
              {place.lat}, {place.lon}
            </bdi>
          )}{' '}
          ·{' '}
          {'property' in place.source
            ? t('placeSource', { property: place.source.property })
            : t('placeSourceCited', {
                source: sources.get(place.source.source_id)?.title ?? place.source.source_id,
              })}
          {place.certainty ? (
            <span className="ms-2 inline-block align-middle" data-testid="event-place-certainty">
              {t('placeCertainty', { level: t(`placeCertaintyLevel.${place.certainty}`) })}
            </span>
          ) : null}
          {region ? (
            <span className="block" data-testid="event-region-note" data-method={region.method}>
              {t(region.method === 'hull' ? 'regionHull' : 'regionOutline', {
                source: sources.get(region.source_id)?.title ?? region.source_id,
              })}
            </span>
          ) : null}
        </p>
      ) : null}
      {event.body ? (
        <details className="t-body-sm mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-(--accent)">
            {t('readMore')}
          </summary>
          <p>{text(event.body, locale)}</p>
        </details>
      ) : null}
      <RecordMeta
        certainty={event.certainty}
        sourceIds={event.source_ids}
        sources={sources}
        locale={locale}
        status={event.review_status}
        record={`events/${event.id}`}
        title={text(event.title, locale)}
      />
    </article>
  );
}

export function DocumentCard({
  doc,
  author,
  sources,
  locale,
}: {
  doc: AtlasDocument;
  author: Figure | null;
  sources: ReadonlyMap<string, SourceRef>;
  locale: Locale;
}) {
  const t = useTranslations('chronicle');
  const lang = new Intl.DisplayNames([locale], { type: 'language' }).of(doc.language);
  return (
    <article className={card} data-testid="chronicle-document" data-id={doc.id}>
      <p className="t-caption text-(--fg-muted)">
        {t(`documentKinds.${doc.kind}`)} ·{' '}
        {doc.when ? <WhenText when={doc.when} locale={locale} /> : t('undated')}
      </p>
      <h4 className="t-body font-semibold text-(--fg)">{text(doc.title, locale)}</h4>
      <p className="t-body-sm mt-1">{text(doc.summary, locale)}</p>
      <dl className="t-caption mt-1 grid grid-cols-[auto_1fr] gap-x-2 text-(--fg-muted)">
        {author ? (
          <>
            <dt>{t('author')}</dt>
            <dd className="text-(--fg)">{text(author.name, locale)}</dd>
          </>
        ) : null}
        {lang ? (
          <>
            <dt>{t('language')}</dt>
            <dd className="text-(--fg)">{lang}</dd>
          </>
        ) : null}
        {doc.quran_refs.length ? (
          <>
            <dt>{t('quranRefs')}</dt>
            <dd className="text-(--fg)">
              <bdi dir="ltr">{formatList(doc.quran_refs, locale)}</bdi>
            </dd>
          </>
        ) : null}
      </dl>
      <RecordMeta
        certainty={doc.certainty}
        sourceIds={doc.source_ids}
        sources={sources}
        locale={locale}
        status={doc.review_status}
        record={`documents/${doc.id}`}
        title={text(doc.title, locale)}
      />
    </article>
  );
}

export function ImageCard({ image, locale }: { image: AtlasImage; locale: Locale }) {
  return (
    <div data-testid="chronicle-image" data-id={image.id}>
      <PictureFrame
        src={image.thumb_url}
        alt={text(image.alt, locale)}
        caption={text(image.alt, locale)}
        credit={image.credit}
        license={image.license.name}
        licenseUrl={image.license.url ?? image.page_url}
        width={480}
        height={480}
        locale={locale}
      />
    </div>
  );
}

/** Name plus the honorific rule (prophets only; never stored per person). */
export function useFigureName() {
  const t = useTranslations('chronicle');
  return (f: Figure, locale: Locale) => {
    const h = honorificFor(f);
    return { name: text(f.name, locale), honorific: h ? t(`honorific.${h}`) : null };
  };
}

/** "c. 570–632 CE": the life as one range, "c." on approximate years (lib/figures/lifeRange). */
export function useLifeRange() {
  const t = useTranslations('chronicle');
  return (f: Pick<Figure, 'born' | 'died'>, locale: Locale) =>
    lifeRangeText(f.born, f.died, locale, {
      circa: (date) => t('circa', { date }),
      unknown: t('unknown'),
    });
}

export function LifeSpan({ f, locale }: { f: Figure; locale: Locale }) {
  return <bdi data-testid="life-range">{useLifeRange()(f, locale)}</bdi>;
}

export function FigureCard({
  figure,
  reigning,
  locale,
  onOpen,
}: {
  figure: Figure;
  reigning: boolean;
  locale: Locale;
  onOpen: (id: string, el: HTMLButtonElement) => void;
}) {
  const t = useTranslations('chronicle');
  const named = useFigureName()(figure, locale);
  return (
    <m.li layoutId={`figure-${figure.id}`} className={card} data-testid="chronicle-figure">
      <button
        type="button"
        className="flex min-h-11 w-full flex-col items-start text-start"
        onClick={(e) => onOpen(figure.id, e.currentTarget)}
        aria-label={`${t('openProfile')}: ${named.name}${figure.review_status === 'agent_verified' ? `, ${t('aiVerified')}` : ''}`}
        data-figure={figure.id}
      >
        <span className="t-caption text-(--fg-muted)">
          {t(`kinds.${figure.kind}`)}
          {reigning ? ' ·' : null}
          {reigning ? <span className="text-(--accent)"> {t('rulersTitle')}</span> : null}
        </span>
        <span className="t-body font-semibold text-(--fg)">
          {named.name}
          {named.honorific ? <span className="ms-1 text-(--accent)">{named.honorific}</span> : null}
        </span>
        <span className="t-caption text-(--fg-muted)">
          <LifeSpan f={figure} locale={locale} />
        </span>
        {figure.review_status === 'agent_verified' ? <AiVerifiedBadge compact /> : null}
      </button>
    </m.li>
  );
}

export function FigureProfile({
  figure,
  image,
  polityName,
  sources,
  locale,
  onBack,
  quranRefs = [],
  figureName = (id) => id,
}: {
  figure: Figure;
  image: AtlasImage | null;
  polityName: (id: string) => string;
  sources: ReadonlyMap<string, SourceRef>;
  locale: Locale;
  onBack: () => void;
  /** Prophets: Qur'an references from the sacred sequence. */
  quranRefs?: readonly string[];
  /** Another figure's display name (a prophet dated through a relative). */
  figureName?: (id: string) => string;
}) {
  const t = useTranslations('chronicle');
  const named = useFigureName()(figure, locale);
  // Prophets and companions are never pictured, whatever the data says.
  const picture = imageForFigure({ ...figure, image });
  return (
    <m.section
      layoutId={`figure-${figure.id}`}
      className={card}
      aria-labelledby="figure-profile-name"
      data-testid="figure-profile"
    >
      <button
        type="button"
        onClick={onBack}
        data-testid="chronicle-back"
        className="t-label inline-flex min-h-11 items-center gap-1.5 border border-(--control-line) px-3 hover:text-(--accent)"
      >
        <ChevronIcon to="start" />
        {t('back')}
      </button>
      <div className="mt-3 flex justify-center">
        {picture ? (
          <div className="w-56">
            <ImageCard image={picture} locale={locale} />
          </div>
        ) : (
          <Medallion name={named.name} honorific={named.honorific ?? undefined} />
        )}
      </div>
      <p className="t-caption mt-3 text-(--fg-muted)">{t(`kinds.${figure.kind}`)}</p>
      <h4 id="figure-profile-name" tabIndex={-1} className="t-display-md text-(--fg)">
        {named.name}
        {named.honorific ? <span className="ms-1 text-(--accent)">{named.honorific}</span> : null}
      </h4>
      <dl className="t-body-sm mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {/* Prophets without life dates: their dating tier is below (ProphetDating). */}
        {figure.kind === 'prophet' && !figure.born && !figure.died ? null : (
          <>
            <dt className="text-(--fg-muted)">{t('life')}</dt>
            <dd>
              <LifeSpan f={figure} locale={locale} />
            </dd>
          </>
        )}
        {figure.reigns.map((r) => (
          <div key={`${r.polity_id}-${r.valid.start}`} className="contents">
            <dt className="text-(--fg-muted)">{t('reigned')}</dt>
            <dd>
              {polityName(r.polity_id)}:{' '}
              <bdi>{formatTime({ kind: 'year', year: r.valid.start }, locale)}</bdi> –{' '}
              <bdi>{formatTime({ kind: 'year', year: r.valid.end }, locale)}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      <p className="t-body mt-2">{text(figure.summary, locale)}</p>
      {figure.body ? <p className="t-body-sm mt-2">{text(figure.body, locale)}</p> : null}
      {figure.kind === 'prophet' ? (
        <>
          <QuranRefs refs={quranRefs} locale={locale} />
          <ProphetDating figure={figure} locale={locale} sources={sources} nameOf={figureName} />
        </>
      ) : null}
      <RecordMeta
        certainty={figure.certainty}
        sourceIds={figure.source_ids}
        sources={sources}
        locale={locale}
        status={figure.review_status}
        record={`figures/${figure.id}`}
        title={text(figure.name, locale)}
      />
    </m.section>
  );
}

/** Placeholder blocks while the moment is changing (same height as a card, no layout jump). */
export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className={`${card} animate-none`} aria-hidden="true" data-testid="chronicle-skeleton">
      <div className="skeleton h-3 w-1/3" />
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`skeleton mt-2 h-3 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

/**
 * A map place or culture chosen on the map or the timeline (it has no record in the Chronicle's
 * bundle): its name, kind, years, certainty and note, as the click gave them.
 */
export function SelectionCard({ detail, locale }: { detail: SelectionDetail; locale: Locale }) {
  const t = useTranslations('chronicle');
  const year = (y: number) => formatTime({ kind: 'year', year: y }, locale);
  const name = locale === 'ar' ? (detail.name.ar ?? detail.name.en) : detail.name.en;
  const nameLang = locale === 'ar' && !detail.name.ar ? 'en' : locale;
  const note = detail.note ? (locale === 'ar' ? detail.note.ar : detail.note.en) : null;
  return (
    <section
      aria-labelledby="selection-title"
      className="flex flex-col gap-1 border border-(--line) p-3"
      data-testid="selection-card"
      data-kind={detail.kind}
    >
      <p className="t-caption text-(--fg-muted)">{t(`selectionKinds.${detail.kind}`)}</p>
      <h3
        id="selection-title"
        tabIndex={-1}
        lang={nameLang}
        className="t-body font-semibold text-(--accent-strong)"
      >
        {name}
      </h3>
      {detail.start != null ? (
        <p className="t-body-sm">
          {detail.end != null
            ? t('selectionRange', { from: year(detail.start), to: year(detail.end) })
            : t('selectionFrom', { from: year(detail.start) })}
        </p>
      ) : null}
      {(detail.lines ?? []).map(([en, ar], i) => (
        <p key={i} className="t-body-sm text-(--fg-muted)">
          {locale === 'ar' ? ar : en}
        </p>
      ))}
      {note ? <p className="t-caption text-(--fg-muted)">{note}</p> : null}
      {detail.certainty ? (
        <div className="mt-1">
          <CertaintyBadge level={detail.certainty} locale={locale} />
        </div>
      ) : null}
    </section>
  );
}
