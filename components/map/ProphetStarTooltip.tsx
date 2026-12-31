'use client';

import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import type { Locale } from '@/i18n/routing';
import { useAllChronicleData } from '@/lib/chronicle/useChronicleData';
import { honorificFor } from '@/lib/figures/honorific';
import type { ProphetStar } from '@/lib/map/prophetStars';
import { localizeDigits } from '@/lib/i18n/text';

/**
 * Tooltip of a prophet's star: the name in both languages with the honorific (rule B), the
 * place, whether the Qur'an names it or tradition only, the source and the certainty. No image
 * or portrait, ever: the name is the medallion.
 */
export function ProphetStarTooltip({
  star,
  locale,
  style,
}: {
  star: ProphetStar;
  locale: Locale;
  style: CSSProperties;
}) {
  const t = useTranslations('map');
  const tc = useTranslations('chronicle');
  const data = useAllChronicleData();
  const f = data?.figures.find((x) => x.id === star.figureId);
  const source = data?.sources.find((s) => s.id === star.place.source_id);
  const h = f ? honorificFor(f) : null;
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  const p = star.place;
  return (
    <div
      role="tooltip"
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      style={style}
      className="surface-dark pointer-events-none absolute start-0 top-0 z-20 w-80 border border-(--line) p-3 shadow-lg"
      data-testid="map-tooltip"
      data-kind="prophet-star"
      data-star={star.key}
    >
      <p className="t-body font-semibold text-(--accent-strong)">
        {f ? f.name[locale] : star.figureId}
        {h ? <span className="ms-1 text-(--accent)">{tc(`honorific.${h}`)}</span> : null}
      </p>
      {f ? (
        <p
          className="t-caption text-(--fg-muted)"
          lang={other}
          dir={other === 'ar' ? 'rtl' : 'ltr'}
        >
          {f.name[other]}
        </p>
      ) : null}
      <p className="t-caption mt-2 text-(--fg-muted)">{t('prophetStar')}</p>
      <p className="t-body-sm" data-testid="star-place">
        {p.name[locale]}
      </p>
      <p className="t-caption mt-1" data-testid="star-source">
        {p.basis === 'quran'
          ? t('starQuran', { refs: localizeDigits(p.quran_refs.join(', '), locale) })
          : t('starTradition', {
              source: source?.title ?? p.source_id,
              locator: localizeDigits(p.locator ?? '', locale),
            })}
      </p>
      {p.note ? <p className="t-caption mt-1 text-(--fg-muted)">{p.note[locale]}</p> : null}
      <div className="mt-2">
        <CertaintyBadge level={p.certainty} locale={locale} />
      </div>
    </div>
  );
}
