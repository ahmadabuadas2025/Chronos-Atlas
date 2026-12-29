'use client';

import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import type { DatingRange } from '@/lib/data/schema';
import { formatTime } from '@/lib/time/format';

const yearText = (y: number, locale: Locale) => formatTime({ kind: 'year', year: y }, locale);

/**
 * Text for a traditional dating range (Prophets lane labels and tooltips, the Chronicle
 * profile): the approximate range, each source's view with its tradition, the relative it is
 * dated through and the note. Never phrased as a historical date.
 */
export function useDatingText() {
  const t = useTranslations('figures.dating');
  const span = (a: number, z: number, locale: Locale) =>
    a === z ? yearText(a, locale) : `${yearText(a, locale)} – ${yearText(z, locale)}`;
  return {
    range: (r: DatingRange, locale: Locale) =>
      t(r.on_earth ? 'onEarth' : 'circa', { range: span(r.start, r.end, locale) }),
    views: (r: DatingRange, locale: Locale) =>
      r.views.map((v) => ({
        tradition: t(`traditions.${v.tradition}`),
        span: span(v.start, v.end, locale),
        view: v,
      })),
    via: (r: DatingRange, nameOf: (id: string) => string) =>
      r.via ? t(`via.${r.via.relation}`, { name: nameOf(r.via.figure_id) }) : null,
    detail(r: DatingRange, locale: Locale, nameOf: (id: string) => string) {
      const parts = [
        this.range(r, locale),
        ...this.views(r, locale).map((v) => `${v.tradition}: ${v.span}`),
        this.via(r, nameOf),
        r.note ? r.note[locale] : null,
      ];
      return parts.filter(Boolean).join('; ');
    },
  };
}
