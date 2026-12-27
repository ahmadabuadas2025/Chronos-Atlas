import type { Locale } from '@/i18n/routing';
import { countForms, uiText } from '@/lib/i18n/catalog';
import { formatCount } from '@/lib/i18n/text';
import { formatTime } from '@/lib/time/format';
import { capitalsAt, type MapMeta } from './meta';
import type { MapView } from './view';

/**
 * The map as text, for screen readers (phase 14): the moment, how many polities are drawn,
 * the largest by area with their capitals, the Muslim-ruled ones in the Islamic focus, the
 * polities ruling the country (country view) and the selected polity. Only what the map
 * shows, from the same data; nothing when the map has no borders for the moment.
 */
export function mapSummary({
  view,
  meta,
  locale,
  islam,
  ruling = [],
  selected = null,
  max = 5,
}: {
  view: MapView;
  meta: MapMeta;
  locale: Locale;
  islam: boolean;
  ruling?: string[];
  selected?: string | null;
  max?: number;
}): string {
  const sep = locale === 'ar' ? '\u060C ' : ', ';
  const name = (id: string) => {
    const p = meta.polities[id];
    return p ? (locale === 'ar' ? (p[1] ?? p[0]) : p[0]) : id;
  };
  const year = view.year;
  if (year === null) return uiText('map.summaryNone', locale);
  const time = formatTime({ kind: 'year', year }, locale, { hijri: islam });
  const parts: string[] = [];
  const count = formatCount(view.shown.length, countForms('count.polities'), locale);
  parts.push(uiText('map.summaryHead', locale, { time, count }));
  if (view.status !== 'ready' || !view.shown.length) return parts.join(' ');

  const withCapital = (id: string) => {
    const p = meta.polities[id];
    const cap = p ? capitalsAt(p, year)[0] : undefined;
    const capName = cap ? (locale === 'ar' ? (cap[1] ?? cap[0]) : cap[0]) : null;
    return capName
      ? uiText('map.summaryWithCapital', locale, { name: name(id), capital: capName })
      : name(id);
  };
  parts.push(
    uiText('map.summaryLargest', locale, {
      names: view.shown
        .slice(0, max)
        .map((p) => withCapital(p.p))
        .join(sep),
    }),
  );
  if (islam) {
    const muslim = new Set(meta.muslim);
    const ids = view.shown.filter((p) => muslim.has(p.p)).map((p) => p.p);
    if (ids.length)
      parts.push(
        uiText('map.summaryMuslim', locale, {
          names: ids.slice(0, max).map(name).join(sep),
          count: formatCount(ids.length, countForms('count.polities'), locale),
        }),
      );
  }
  if (ruling.length)
    parts.push(uiText('map.summaryRuling', locale, { names: ruling.map(name).join(sep) }));
  if (selected && meta.polities[selected])
    parts.push(uiText('map.summarySelected', locale, { name: name(selected) }));
  return parts.join(' ');
}
