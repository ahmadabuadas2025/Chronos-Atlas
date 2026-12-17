import type { Locale } from '@/i18n/routing';
import { sourceCountForms, uiLabels, type Certainty } from '@/lib/design/labels';
import { formatCount } from '@/lib/i18n/text';
import { CertaintyBadge } from './CertaintyBadge';

export interface StatCardProps {
  label: string;
  /** Formatted value; null renders the [NO DATA] state. */
  value: string | null;
  /** Formatted low/high bounds, when the source gives a range. */
  range?: { low: string; high: string };
  certainty?: Certainty;
  sourceCount?: number;
  locale: Locale;
}

export function StatCard({ label, value, range, certainty, sourceCount, locale }: StatCardProps) {
  return (
    <div className="flex min-w-44 flex-col gap-1 border border-(--line) bg-(--bg) p-4">
      <span className="t-label text-(--fg-muted)">{label}</span>
      {value === null ? (
        <span className="t-display-md text-(--fg-muted)">{uiLabels.noData[locale]}</span>
      ) : (
        <span className="t-display-lg text-(--fg)">{value}</span>
      )}
      {range ? (
        <span className="t-caption text-(--fg-muted)">
          {uiLabels.range[locale]}: {range.low} – {range.high}
        </span>
      ) : null}
      {certainty || sourceCount !== undefined ? (
        <span className="mt-1 flex flex-wrap items-center gap-2">
          {certainty ? <CertaintyBadge level={certainty} locale={locale} /> : null}
          {sourceCount !== undefined ? (
            <span className="t-caption text-(--fg-muted)">
              {formatCount(sourceCount, sourceCountForms, locale)}
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
