import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { Link } from '@/i18n/navigation';
import { dirFor, type Locale } from '@/i18n/routing';
import { counts, isReviewTable, queue, REVIEW_TABLES, type QueueFilter } from '@/lib/data/review';
import { reviewAccess } from '@/lib/data/reviewAccess';
import { readEvidence, readTables } from '@/lib/data/reviewStore';
import type { Certainty } from '@/lib/design/labels';
import type { TimeValue, When } from '@/lib/data/schema';
import { localizedFields } from '@/lib/data/validate';
import { formatNumber } from '@/lib/i18n/text';
import { formatTime } from '@/lib/time/format';
import { approveRecord, editRecord, getReviewer, rejectRecord, setReviewer } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

const PAGE_SIZE = 20;
const FILTERS: QueueFilter[] = ['pending', 'arabic', 'all', 'sample'];

function timeText(v: TimeValue, locale: Locale) {
  return 'ago' in v
    ? formatTime({ kind: 'ago', yearsAgo: v.ago }, locale)
    : formatTime({ kind: 'year', year: v.year }, locale);
}
function whenText(w: When, locale: Locale) {
  return w.kind === 'point'
    ? timeText(w.at, locale)
    : `${timeText(w.start, locale)} – ${timeText(w.end, locale)}`;
}

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await reviewAccess();
  if (!access) notFound();
  const readOnly = access === 'read';
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations('review');
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : undefined);

  const table = isReviewTable(one('table') ?? '')
    ? (one('table') as (typeof REVIEW_TABLES)[number])
    : 'events';
  const filter = (FILTERS as string[]).includes(one('filter') ?? '')
    ? (one('filter') as QueueFilter)
    : 'pending';
  const data = readTables();
  const seed = new Date().toISOString().slice(0, 10);
  const items = queue(data, table, filter, seed);
  const agentTotal = ((data[table] ?? []) as { review_status?: string }[]).filter(
    (r) => r.review_status === 'agent_verified',
  ).length;
  const evidence = readEvidence();
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(one('page')) || 1));
  const shown = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const tally = counts(data);
  // Read-only (production): no reviewer, so every action button stays disabled.
  const reviewer = readOnly ? '' : await getReviewer();
  const sources = new Map(
    (data.sources as { id: string; title: string; url: string | null; doi: string | null }[]).map(
      (s) => [s.id, s],
    ),
  );
  const href = (q: Record<string, string | number>) => ({
    pathname: '/review' as const,
    query: { table, filter, ...q },
  });
  const here = `/${locale}/review?table=${table}&filter=${filter}&page=${page}`;
  const n = (v: number) => formatNumber(v, locale);

  return (
    <main className="surface-obsidian min-h-dvh px-6 py-8 text-(--fg)">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-2">
          <h1 className="t-display-lg">{t('title')}</h1>
          <p className="t-body text-(--fg-muted)">{t('intro')}</p>
          {readOnly ? (
            <p
              role="note"
              className="t-body-sm border border-(--line) p-3"
              data-testid="review-read-only"
            >
              {t('readOnly')}
            </p>
          ) : null}
          <form action={setReviewer} className="flex flex-wrap items-end gap-3" hidden={readOnly}>
            <input type="hidden" name="return" value={here} />
            <label className="t-body-sm flex flex-col gap-1">
              {t('reviewer')}
              <input
                name="reviewer"
                defaultValue={reviewer}
                className="min-h-11 border border-(--control-line) bg-transparent px-3"
                data-testid="reviewer-input"
              />
            </label>
            <Button type="submit" variant="secondary">
              {t('saveReviewer')}
            </Button>
            {!reviewer ? <p className="t-body-sm text-(--accent)">{t('needReviewer')}</p> : null}
          </form>
        </header>

        <nav aria-label={t('title')} className="flex flex-wrap gap-2">
          {REVIEW_TABLES.map((tb) => (
            <Link
              key={tb}
              href={{ pathname: '/review', query: { table: tb, filter } }}
              aria-current={tb === table ? 'page' : undefined}
              className={`t-body-sm inline-flex min-h-11 items-center border px-3 ${tb === table ? 'border-(--accent) text-(--accent)' : 'border-(--control-line)'}`}
            >
              {t(`tables.${tb}`)}&nbsp;
              <bdi>({n(filter === 'arabic' ? tally[tb].arabic : tally[tb].pending)})</bdi>
            </Link>
          ))}
        </nav>
        <nav className="flex flex-wrap gap-2" aria-label={t('status')}>
          {FILTERS.map((f) => (
            <Link
              key={f}
              href={href({ filter: f, page: 1 })}
              aria-current={f === filter ? 'page' : undefined}
              className={`t-body-sm inline-flex min-h-11 items-center rounded-full border px-3 ${f === filter ? 'border-(--accent) text-(--accent)' : 'border-(--control-line)'}`}
            >
              {t(
                f === 'pending'
                  ? 'filterPending'
                  : f === 'arabic'
                    ? 'filterArabic'
                    : f === 'sample'
                      ? 'filterSample'
                      : 'filterAll',
              )}
            </Link>
          ))}
        </nav>

        {one('error') ? (
          <div role="alert" className="border border-terracotta p-3">
            <p className="t-label">{t('refused')}</p>
            <pre className="t-caption whitespace-pre-wrap" dir="ltr" lang="en">
              {one('error')}
            </pre>
          </div>
        ) : one('saved') ? (
          <p role="status" className="t-body-sm text-(--accent)">
            {t('saved')} <bdi>{one('saved')}</bdi>
          </p>
        ) : null}

        {filter === 'sample' ? (
          <p className="t-body-sm text-(--fg-muted)" data-testid="review-sample-intro">
            {t('sampleIntro', { shown: n(items.length), total: n(agentTotal), seed })}
          </p>
        ) : null}
        {shown.length === 0 ? <p className="t-body">{t('empty')}</p> : null}
        <ol className="space-y-4">
          {shown.map((item) => {
            const r = item.record as Record<string, unknown> & {
              certainty?: Certainty;
              source_ids?: string[];
              when?: When | null;
              religious?: boolean;
              created_by: string;
              agent_model: string | null;
              verified_by: string | null;
            };
            const fields = localizedFields(r);
            return (
              <li
                key={item.id}
                id={item.id}
                data-testid={`review-${item.id}`}
                className="surface-dark border border-(--line) p-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="t-label" dir="ltr" lang="en">
                    {table}/{item.id}
                  </h2>
                  <span className="t-caption border border-(--line) px-2 py-0.5">
                    {t('status')}: {t(`statuses.${item.status as 'draft'}`)}
                  </span>
                  {r.religious ? (
                    <span className="t-caption border border-islamic-green px-2 py-0.5">
                      {t('religious')}
                    </span>
                  ) : null}
                  {r.certainty ? <CertaintyBadge level={r.certainty} locale={locale} /> : null}
                </div>
                <p className="t-caption mt-1 text-(--fg-muted)">
                  {t('createdBy')}:{' '}
                  <bdi>
                    {r.created_by}
                    {r.agent_model ? ` (${r.agent_model})` : ''}
                  </bdi>
                  {r.verified_by ? (
                    <>
                      {' '}
                      · <bdi>{r.verified_by}</bdi>
                    </>
                  ) : null}
                  {r.when ? (
                    <>
                      {' · '}
                      {t('when')}: <bdi>{whenText(r.when, locale)}</bdi>
                    </>
                  ) : null}
                </p>

                <form action={editRecord} className="mt-3 space-y-3">
                  <input type="hidden" name="return" value={`${here}#${item.id}`} />
                  <input type="hidden" name="table" value={table} />
                  <input type="hidden" name="id" value={item.id} />
                  {fields.map(([path, text]) => (
                    <fieldset key={path} className="grid gap-2 md:grid-cols-2">
                      <legend className="t-caption mb-1 text-(--fg-muted)" dir="ltr" lang="en">
                        {path}
                      </legend>
                      <input type="hidden" name="field" value={path} />
                      <label className="t-caption flex flex-col gap-1">
                        {t('english')}
                        <textarea
                          name={`${path}::en`}
                          defaultValue={text.en}
                          dir="ltr"
                          lang="en"
                          rows={text.en.length > 80 ? 3 : 1}
                          className="t-body-sm border border-(--control-line) bg-transparent p-2"
                        />
                      </label>
                      <label className="t-caption flex flex-col gap-1">
                        {t('arabic')}
                        <textarea
                          name={`${path}::ar`}
                          defaultValue={text.ar ?? ''}
                          dir="rtl"
                          lang="ar"
                          rows={(text.ar ?? '').length > 60 ? 3 : 1}
                          className="t-body-sm border border-(--control-line) bg-transparent p-2"
                        />
                      </label>
                      <label className="t-body-sm flex min-h-11 items-center gap-2 md:col-span-2">
                        <input
                          type="checkbox"
                          name={`${path}::ok`}
                          defaultChecked={text.ar_reviewed}
                          className="size-5"
                        />
                        {t('arabicReviewed')}
                      </label>
                    </fieldset>
                  ))}

                  {(() => {
                    const facts = evidence.filter((e) => e.record === `${table}/${item.id}`);
                    if (!facts.length) return null;
                    return (
                      <details data-testid="review-evidence">
                        <summary className="t-caption inline-flex min-h-11 cursor-pointer items-center text-(--accent)">
                          {t('evidence')} ({n(facts.length)})
                        </summary>
                        <ul className="t-caption flex flex-col gap-2 ps-4" lang="en" dir="ltr">
                          {facts.map((e) => (
                            <li key={e.field}>
                              <strong>{e.field}</strong> = {e.value} · {e.verdict} · {e.certainty}
                              <ul className="list-disc ps-5">
                                {e.sources.map((s, i) => (
                                  <li key={i}>
                                    <a
                                      href={s.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-(--accent) underline"
                                    >
                                      {s.url}
                                    </a>
                                    {s.archive_url ? (
                                      <>
                                        {' '}
                                        (
                                        <a
                                          href={s.archive_url}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="underline"
                                        >
                                          archive
                                        </a>
                                        )
                                      </>
                                    ) : null}
                                    <blockquote className="border-s border-(--line) ps-2">
                                      {s.quote}
                                    </blockquote>
                                  </li>
                                ))}
                              </ul>
                            </li>
                          ))}
                        </ul>
                      </details>
                    );
                  })()}
                  {r.source_ids?.length ? (
                    <div>
                      <p className="t-caption text-(--fg-muted)">{t('sources')}:</p>
                      <ul className="t-caption list-disc ps-5">
                        {r.source_ids.map((id) => {
                          const s = sources.get(id);
                          const url = s?.url ?? (s?.doi ? `https://doi.org/${s.doi}` : null);
                          return (
                            <li key={id} lang="en" dir="ltr">
                              {url ? (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-(--accent) underline"
                                >
                                  {s?.title ?? id}
                                </a>
                              ) : (
                                (s?.title ?? id)
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="submit"
                      formAction={editRecord}
                      variant="secondary"
                      disabled={!reviewer}
                    >
                      {t('save')}
                    </Button>
                    <Button type="submit" formAction={approveRecord} disabled={!reviewer}>
                      {t('approve')}
                    </Button>
                    <Button
                      type="submit"
                      formAction={rejectRecord}
                      variant="secondary"
                      disabled={!reviewer}
                    >
                      {t('reject')}
                    </Button>
                  </div>
                </form>
              </li>
            );
          })}
        </ol>

        {pages > 1 ? (
          <nav
            className="flex items-center gap-3"
            aria-label={t('pageOf', { page: n(page), pages: n(pages) })}
          >
            {page > 1 ? (
              <Link
                href={href({ page: page - 1 })}
                className="t-body-sm min-h-11 content-center underline"
              >
                {t('previous')}
              </Link>
            ) : null}
            <span className="t-body-sm" dir={dirFor(locale)}>
              {t('pageOf', { page: n(page), pages: n(pages) })}
            </span>
            {page < pages ? (
              <Link
                href={href({ page: page + 1 })}
                className="t-body-sm min-h-11 content-center underline"
              >
                {t('next')}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </main>
  );
}
