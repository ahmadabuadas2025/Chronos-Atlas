import { getTranslations } from 'next-intl/server';
import { MedallionMark } from '@/components/ui/Medallion';
import type { Locale } from '@/i18n/routing';
import type { SacredStep } from '@/lib/data/source';
import { honorificFor } from '@/lib/figures/honorific';
import { formatNumber } from '@/lib/i18n/text';

/** "19:56-57" → https://quran.com/19/56-57 (the reference only; no text is stored). */
const quranUrl = (ref: string) => `https://quran.com/${ref.replace(':', '/')}`;

/**
 * The sacred-history lane of the deep-time view: an ordered chain (Creation → Adam → Shith →
 * Idris → Nuh → …), never placed on the scientific axis, because scripture gives no calendar
 * date. Only reviewed records reach production (the data source hides the rest); drafts are
 * marked as such when ATLAS_SHOW_DRAFTS=1. People appear as name marks, never as images.
 */
export async function SacredLane({
  steps,
  locale,
  sourceTitles,
}: {
  steps: SacredStep[];
  locale: Locale;
  sourceTitles: Record<string, string>;
}) {
  const t = await getTranslations('deepTime');
  const tc = await getTranslations('chronicle');
  const tRoot = await getTranslations();
  const text = (l: { en: string; ar: string }) => (locale === 'ar' ? l.ar : l.en);

  return (
    <section
      aria-labelledby="sacred-title"
      className="flex h-full flex-col border border-(--line) bg-panel"
      data-testid="sacred-lane"
    >
      <div className="border-b border-(--line) p-3">
        <h2 id="sacred-title" className="t-display-md text-(--accent)">
          {t('sacredTitle')}
        </h2>
        <p className="t-caption mt-1 text-(--fg-muted)" data-testid="sacred-note">
          {t('sacredNote')}
        </p>
      </div>
      {!steps.length ? (
        <p className="t-body-sm p-3 text-(--fg-muted)" data-testid="sacred-empty">
          {tRoot('noData')} {t('sacredEmpty')}
        </p>
      ) : (
        <ol className="min-h-0 flex-1 overflow-y-auto p-3" aria-labelledby="sacred-title">
          {steps.map((s, i) => {
            const h = s.figure ? honorificFor(s.figure) : null;
            const name = text(s.title);
            return (
              <li
                key={s.id}
                className="relative flex gap-3 pb-4"
                data-step={s.id}
                data-basis={s.basis}
              >
                {/* The chain: a line between the marks, no dates. */}
                {i < steps.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute start-[1.375rem] top-11 bottom-0 w-px bg-(--line)"
                  />
                ) : null}
                <span className="shrink-0" aria-hidden="true">
                  {s.figure ? (
                    <MedallionMark name={name} />
                  ) : (
                    <span className="grid size-11 place-items-center rounded-full border border-(--accent) text-(--accent)">
                      ✦
                    </span>
                  )}
                </span>
                <div className="min-w-0">
                  <p className="t-caption text-(--fg-muted)">
                    {t('step', { n: formatNumber(i + 1, locale) })}
                  </p>
                  <h3 className="t-body font-semibold text-(--fg)">
                    {name}
                    {h ? (
                      <span className="t-body-sm ms-1 font-normal text-(--accent)">
                        {tc(`honorific.${h}`)}
                      </span>
                    ) : null}
                  </h3>
                  <p className="t-body-sm text-(--fg-muted)">{text(s.summary)}</p>
                  {s.basis === 'quran' ? (
                    <p className="t-caption mt-1 text-(--fg-muted)">
                      {t('quranRefs')}:{' '}
                      {s.quran_refs.map((r, k) => (
                        <span key={r}>
                          {k ? ', ' : null}
                          <a
                            href={quranUrl(r)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-(--accent) underline underline-offset-2"
                            dir="ltr"
                          >
                            <bdi>{r}</bdi>
                          </a>
                        </span>
                      ))}
                    </p>
                  ) : (
                    <p className="t-caption mt-1 text-(--fg-muted)" data-testid="sacred-tradition">
                      {t('tradition')} ·{' '}
                      <span lang="en" dir="ltr">
                        {s.source_ids
                          .filter((id) => id !== 'quran')
                          .map((id) => sourceTitles[id] ?? id)
                          .join('; ')}
                      </span>
                    </p>
                  )}
                  {s.review_status !== 'approved' ? (
                    <p className="t-caption mt-1 text-(--accent)" data-testid="sacred-draft">
                      {t('sacredDraft')}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
