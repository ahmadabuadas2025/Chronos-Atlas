'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type Ref } from 'react';
import { LifeSpan } from '@/components/chronicle/cards';
import { useOpenFigure } from '@/components/figures/useOpenFigure';
import { PlaceName } from '@/components/ui/PlaceName';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { useAllChronicleData } from '@/lib/chronicle/useChronicleData';
import { lifeRange, yearsAgoOf } from '@/lib/chronicle/select';
import type { Figure } from '@/lib/data/schema';
import { honorificFor } from '@/lib/figures/honorific';
import { DISABLED_SOURCES } from '@/lib/flags';
import { countForms } from '@/lib/i18n/catalog';
import { formatCount } from '@/lib/i18n/text';
import { buildSearchIndex, search, type SearchHit, type SearchPlace } from '@/lib/search';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import type { TimePoint } from '@/lib/time/types';

/** A pick made on another page, applied once the world map's page has loaded. */
export const SEARCH_HANDOFF = 'chronos-search';

type Pick = { kind: 'figure'; id: string } | { kind: 'place'; key: string };

let placesPromise: Promise<SearchPlace[]> | null = null;
const loadPlaces = () =>
  (placesPromise ??= import('@/lib/search/places.generated.json').then(
    (m) => m.default as SearchPlace[],
  ));

function usePlaces(enabled: boolean) {
  const [places, setPlaces] = useState<SearchPlace[] | null>(null);
  useEffect(() => {
    if (!enabled || places) return;
    let live = true;
    void loadPlaces().then((p) => live && setPlaces(p));
    return () => {
      live = false;
    };
  }, [enabled, places]);
  return places;
}

const yearOfValue = (v: Figure['died']) => (v && 'year' in v ? v.year : null);

/**
 * Where time goes for a pick: unchanged when the person is alive (or the place shown) at the
 * moment on screen, else the first reign, the death year or the birth year (a person is alive
 * in each); a place's first year shown. Undated people leave time alone.
 */
function targetYear(pick: Pick, t: TimePoint, figures: Figure[], places: SearchPlace[]) {
  const year = t.kind === 'year' ? t.year : null;
  if (pick.kind === 'place') {
    const p = places.find((x) => x.key === pick.key);
    if (!p) return null;
    return year !== null && p.start <= year && year <= p.end ? year : p.start;
  }
  const f = figures.find((x) => x.id === pick.id);
  if (!f) return null;
  const life = lifeRange(f);
  const ago = yearsAgoOf(t);
  if (life && life[0] >= ago && ago >= life[1] && year !== null) return year;
  return f.reigns[0]?.valid.start ?? yearOfValue(f.died) ?? yearOfValue(f.born);
}

/** Apply a pick on the world map: time, then the person's profile or a flight to the place. */
function useApplyPick() {
  const store = useAtlasStoreApi();
  const open = useOpenFigure();
  return useCallback(
    (pick: Pick, figures: Figure[], places: SearchPlace[]) => {
      const s = store.getState();
      s.setPlaying(false);
      const year = targetYear(pick, s.time, figures, places);
      if (pick.kind === 'figure') {
        const f = figures.find((x) => x.id === pick.id);
        if (f) open(f, year ?? undefined, 'search');
        return;
      }
      const p = places.find((x) => x.key === pick.key);
      if (!p) return;
      if (year !== null) s.setTime({ kind: 'year', year });
      s.flyTo(p.lon, p.lat);
    },
    [store, open],
  );
}

/** Applies a pick handed over from another page (call once, in the header). */
export function useSearchHandoff() {
  const pathname = usePathname();
  const bundle = useAllChronicleData();
  const places = usePlaces(pathname === '/');
  const apply = useApplyPick();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || pathname !== '/' || !bundle || !places) return;
    let pick: Pick | null = null;
    try {
      const raw = sessionStorage.getItem(SEARCH_HANDOFF);
      sessionStorage.removeItem(SEARCH_HANDOFF);
      pick = raw ? (JSON.parse(raw) as Pick) : null;
    } catch {
      pick = null;
    }
    done.current = true;
    if (pick) apply(pick, bundle.figures, places);
  }, [pathname, bundle, places, apply]);
}

/**
 * Search field with a listbox of people and places (ARIA combobox). Arabic letter forms,
 * diacritics and tatweel are folded, and a Latin transliteration finds the Arabic name
 * (lib/search). Choosing a result opens the person or flies to the place on the world map
 * (from another page: hands over and goes there).
 */
export function SiteSearch({
  id,
  inputRef,
  className = '',
  inputClassName = '',
  onPicked,
}: {
  id: string;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
  inputClassName?: string;
  onPicked?: () => void;
}) {
  const t = useTranslations('search');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const store = useAtlasStoreApi();
  const focus = useAtlas((s) => s.focus);
  const [query, setQuery] = useState('');
  const [engaged, setEngaged] = useState(false);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const bundle = useAllChronicleData();
  const places = usePlaces(engaged);
  const apply = useApplyPick();
  const listId = useId();
  const hintId = useId();

  const figures = bundle?.figures;
  const index = useMemo(
    () =>
      figures && places
        ? buildSearchIndex(
            figures.map((f) => ({
              id: f.id,
              en: f.name.en,
              ar: f.name.ar,
              sitelinks: f.sitelinks?.count ?? 0,
            })),
            places,
            DISABLED_SOURCES,
          )
        : null,
    [figures, places],
  );
  const hits = useMemo(() => (index ? search(index, query, 8) : []), [index, query]);
  const ready = !!index;
  const showList = open && query.trim() !== '';

  useEffect(() => setActive(0), [query]);

  const pick = (hit: SearchHit) => {
    if (!figures || !places) return;
    const p: Pick = hit.kind === 'figure' ? { kind: 'figure', id: hit.id } : hit;
    setOpen(false);
    setQuery('');
    onPicked?.();
    if (pathname === '/') {
      apply(p, figures, places);
      return;
    }
    const year = targetYear(p, store.getState().time, figures, places);
    try {
      sessionStorage.setItem(SEARCH_HANDOFF, JSON.stringify(p));
    } catch {
      /* without storage the pick is lost on navigation; the page still opens */
    }
    router.push({
      pathname: '/',
      query: {
        ...(year !== null ? { t: String(year) } : {}),
        ...(focus !== 'all' ? { focus } : {}),
      },
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && hits.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % hits.length);
    } else if (e.key === 'ArrowUp' && hits.length) {
      e.preventDefault();
      setActive((a) => (a - 1 + hits.length) % hits.length);
    } else if (e.key === 'Enter' && showList && hits[active]) {
      e.preventDefault();
      pick(hits[active]);
    } else if (e.key === 'Escape' && showList) {
      // Closes the list first; a second Escape reaches the header (closes the popover).
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      setOpen(false);
    }
  };

  const optionId = (i: number) => `${listId}-o${i}`;

  return (
    <div className={`relative ${className}`} data-testid="site-search">
      <label htmlFor={id} className="sr-only">
        {t('label')}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="search"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && hits[active] ? optionId(active) : undefined}
        aria-describedby={hintId}
        placeholder={t('placeholder')}
        value={query}
        onFocus={() => {
          setEngaged(true);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={`t-body-sm min-h-11 border border-(--control-line) bg-obsidian px-3 text-(--fg) placeholder:text-(--fg-muted) ${inputClassName}`}
        data-testid="site-search-input"
      />
      <span id={hintId} className="sr-only">
        {t('hint')}
      </span>
      <span className="sr-only" aria-live="polite" data-testid="site-search-count">
        {showList && ready
          ? formatCount(hits.length, countForms('count.searchResults'), locale)
          : ''}
      </span>
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={t('results')}
          className="surface-dark absolute end-0 top-full z-50 mt-1 max-h-[70vh] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto border border-(--line) py-1 shadow-lg"
          data-testid="site-search-results"
        >
          {!ready ? (
            <li className="t-body-sm px-3 py-2 text-(--fg-muted)">{t('loading')}</li>
          ) : hits.length === 0 ? (
            <li className="t-body-sm px-3 py-2 text-(--fg-muted)" data-testid="site-search-none">
              {t('none')}
            </li>
          ) : (
            hits.map((hit, i) => (
              <li
                key={hit.kind === 'figure' ? hit.id : hit.key}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                className="flex min-h-11 cursor-pointer flex-col justify-center px-3 py-1.5 aria-selected:bg-(--fg)/10"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(hit)}
                data-hit={hit.kind === 'figure' ? hit.id : hit.key}
                data-kind={hit.kind}
              >
                {hit.kind === 'figure' ? (
                  <FigureHit f={figures!.find((f) => f.id === hit.id)!} locale={locale} />
                ) : (
                  <PlaceHit p={places!.find((p) => p.key === hit.key)!} locale={locale} />
                )}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}

function FigureHit({ f, locale }: { f: Figure; locale: Locale }) {
  const t = useTranslations('search');
  const tc = useTranslations('chronicle');
  const h = honorificFor(f);
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  return (
    <>
      <span className="t-body font-semibold text-(--fg)">
        {f.name[locale]}
        {h ? <span className="ms-1 text-(--accent)">{tc(`honorific.${h}`)}</span> : null}
        <span lang={other} className="t-body-sm ms-2 font-normal text-(--fg-muted)">
          {f.name[other]}
        </span>
      </span>
      <span className="t-caption text-(--fg-muted)">
        {t('kind.figure')} · <LifeSpan f={f} locale={locale} />
      </span>
    </>
  );
}

function PlaceHit({ p, locale }: { p: SearchPlace; locale: Locale }) {
  const t = useTranslations('search');
  const year = (y: number) => formatTime({ kind: 'year', year: y }, locale);
  const today = locale === 'ar' ? (p.today_ar ?? p.today_en) : (p.today_en ?? p.today_ar);
  const name = locale === 'ar' ? (p.ar ?? p.en) : p.en;
  return (
    <>
      <span className="t-body font-semibold text-(--fg)">
        <PlaceName en={p.en} ar={p.ar} locale={locale} />
        {locale === 'en' && p.ar ? (
          <span lang="ar" className="t-body-sm ms-2 font-normal text-(--fg-muted)">
            {p.ar}
          </span>
        ) : null}
      </span>
      <span className="t-caption text-(--fg-muted)">
        {t(`kind.${p.kind}`)} · <bdi>{year(p.start)}</bdi> – <bdi>{year(p.end)}</bdi>
        {today && today !== name ? <> · {t('today', { name: today })}</> : null}
      </span>
    </>
  );
}
