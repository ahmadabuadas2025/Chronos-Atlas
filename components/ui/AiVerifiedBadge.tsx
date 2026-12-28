'use client';

import { useTranslations } from 'next-intl';

/**
 * Marks a record the Historian agents researched and cross-checked (`agent_verified`) and no
 * person has reviewed yet. The label is visible; the longer explanation is its title and is
 * read by screen readers after the label.
 */
export function AiVerifiedBadge({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('chronicle');
  return (
    <span
      className="t-caption inline-flex w-fit items-center gap-1 rounded-full border border-(--control-line) px-2 py-0.5 text-(--fg)"
      title={t('aiVerifiedHint')}
      data-testid="ai-verified"
    >
      <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" aria-hidden="true" focusable="false">
        <path d="M6 1 L7.2 4.8 L11 6 L7.2 7.2 L6 11 L4.8 7.2 L1 6 L4.8 4.8 Z" fill="currentColor" />
      </svg>
      {t('aiVerified')}
      {compact ? null : <span className="sr-only">: {t('aiVerifiedHint')}</span>}
    </span>
  );
}
