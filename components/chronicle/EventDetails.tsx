'use client';

import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import type { ChronicleBundle, SourceRef } from '@/lib/chronicle/select';
import type { AtlasEvent, Figure } from '@/lib/data/schema';
import { neverPictured } from '@/lib/figures/imagePolicy';
import { DocumentCard, ImageCard, useFigureName } from './cards';

/**
 * Under an open event's card: the people in it (each opens their profile), its documents
 * (primary sources, with links), more pictures (licensed; none when a prophet or companion
 * takes part, so no picture can stand for them) and every source's exact words.
 */
export function EventDetails({
  event,
  data,
  sources,
  locale,
  onOpenPerson,
}: {
  event: AtlasEvent;
  data: ChronicleBundle;
  sources: ReadonlyMap<string, SourceRef>;
  locale: Locale;
  onOpenPerson: (f: Figure) => void;
}) {
  const t = useTranslations('chronicle.eventDetails');
  const named = useFigureName();
  const people = event.figure_ids
    .map((id) => data.figures.find((f) => f.id === id))
    .filter((f): f is Figure => f !== undefined);
  const documents = [
    ...event.document_ids.map((id) => data.documents.find((d) => d.id === id)),
  ].filter((d) => d !== undefined);
  const noPictures = people.some(neverPictured);
  const pictures = noPictures
    ? []
    : data.images.filter((i) => i.subject.kind === 'event' && i.subject.id === event.id).slice(1);
  const authorOf = (id: string | null) =>
    id ? (data.figures.find((f) => f.id === id) ?? null) : null;

  return (
    <div className="flex flex-col gap-3" data-testid="event-details">
      {people.length ? (
        <section aria-labelledby="event-people">
          <h4 id="event-people" className="t-label text-(--fg-muted)">
            {t('people')}
          </h4>
          <ul className="mt-1 flex flex-col gap-1" data-testid="event-people">
            {people.map((f) => {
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
        </section>
      ) : null}

      {documents.length ? (
        <section aria-labelledby="event-docs" className="flex flex-col gap-2">
          <h4 id="event-docs" className="t-label text-(--fg-muted)">
            {t('documents')}
          </h4>
          {documents.map((d) => (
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

      {pictures.length ? (
        <section aria-labelledby="event-images" className="flex flex-col gap-2">
          <h4 id="event-images" className="t-label text-(--fg-muted)">
            {t('images')}
          </h4>
          {pictures.map((img) => (
            <ImageCard key={img.id} image={img} locale={locale} />
          ))}
        </section>
      ) : null}

      {event.evidence.length ? (
        <section aria-labelledby="event-quotes">
          <h4 id="event-quotes" className="t-label text-(--fg-muted)">
            {t('quotes')}
          </h4>
          <ul className="mt-1 flex flex-col gap-2" data-testid="event-quotes">
            {event.evidence.map((e, i) => {
              const s = sources.get(e.source_id);
              return (
                <li key={i} className="t-caption">
                  <q className="text-(--fg)" dir="auto">
                    {e.quote}
                  </q>
                  {' — '}
                  <span lang="en" dir="ltr">
                    {s?.url ? (
                      <a href={s.url} className="underline hover:text-(--accent)">
                        {s.title}
                      </a>
                    ) : (
                      (s?.title ?? e.source_id)
                    )}
                    {e.locator ? `, ${e.locator}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
