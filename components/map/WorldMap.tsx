'use client';

import { visibleRegion } from '@/lib/map/regions';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useCountry } from '@/lib/country/context';
import { rulingPeriods } from '@/lib/country/logic';
import type { Locale } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { formatList, formatNumber } from '@/lib/i18n/text';
import { calendarYearOf, earlyAt, earlyKey } from '@/lib/map/early';
import { capitalsAt, placesAt, populationAt, rulersAt, type MapMeta } from '@/lib/map/meta';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { isDatasetKey, isPlaceType } from '@/lib/map/overlays';
import { mapSummary } from '@/lib/map/summary';
import { certaintyOf, type MapView } from '@/lib/map/view';
import { motionEnabled, useMotion } from '@/lib/motion/settings';
import { useAllChronicleData, useChronicleData } from '@/lib/chronicle/useChronicleData';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import type { AtlasState } from '@/lib/store/atlas';
import { formatTime } from '@/lib/time/format';
import { MIN_YEAR, PRESENT_YEAR, type TimePoint } from '@/lib/time/types';
import type { MapController, MapHover } from './controller';
import { MapPoster } from './MapPoster';
import { ProphetStarTooltip } from './ProphetStarTooltip';
import { prophetStarsAt } from '@/lib/map/prophetStars';
import { useAdaptiveEffects } from './useAdaptiveEffects';
import { cameraFor } from '@/lib/map/poster';
import type { PosterView } from '@/lib/map/posterServer';
import { PlaceName } from '@/components/ui/PlaceName';

export { PlaceName };

type LayerKey = 'empires' | 'cities' | 'routes';
const yearOf = (t: TimePoint) => (t.kind === 'year' ? t.year : null);
const yearText = (y: number, locale: Locale) => formatTime(earlyTime(y), locale);
/** A calendar year as a moment, before 5000 BCE as years ago (the timeline's deep zone). */
const earlyTime = (y: number): TimePoint =>
  y < MIN_YEAR ? { kind: 'ago', yearsAgo: PRESENT_YEAR - y - 1 } : { kind: 'year', year: y };

export function formatPopulation(
  n: number,
  locale: Locale,
  t: (k: 'billions' | 'millions', v: { n: string }) => string,
) {
  return n >= 1e9
    ? t('billions', { n: formatNumber(n / 1e9, locale, { maxFractionDigits: 2 }) })
    : t('millions', {
        n: formatNumber(n / 1e6, locale, { maxFractionDigits: n < 1e7 ? 1 : 0 }),
      });
}

function Stats({ view, meta, locale }: { view: MapView; meta: MapMeta; locale: Locale }) {
  const t = useTranslations('stats');
  const tm = useTranslations('map');
  const tRoot = useTranslations();
  const store = useAtlasStoreApi();
  const [open, setOpen] = useState(false);
  const pop = view.year === null ? null : populationAt(meta.population, view.year);
  const largest = view.shown[0];
  const lp = largest ? meta.polities[largest.p] : undefined;
  const item = 'shrink-0 border border-(--line) bg-panel/90 px-3 py-2';
  return (
    <ul
      aria-label={t('label')}
      // Phones: one row that scrolls sideways, so the cards never cover the map; wider: wraps.
      className="pointer-events-auto flex min-w-0 flex-1 items-start gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible"
      data-testid="map-stats"
    >
      <li className={item}>
        <p className="t-caption text-(--fg-muted)">{t('population')}</p>
        {pop ? (
          <>
            <p className="t-body text-(--fg)">{formatPopulation(pop[1], locale, t)}</p>
            <p className="t-caption text-(--fg-muted)">
              {t('estimateFor', {
                year: yearText(pop[0], locale),
                source:
                  pop[0] < 1800
                    ? 'HYDE 3.3 / OWID'
                    : pop[0] < 1950
                      ? 'Gapminder / OWID'
                      : 'UN WPP / OWID',
              })}
            </p>
          </>
        ) : (
          <p className="t-body text-(--fg-muted)">{tRoot('noData')}</p>
        )}
      </li>
      <li className={item}>
        <p className="t-caption text-(--fg-muted)">{t('largest')}</p>
        {largest && lp ? (
          <>
            <PlaceName en={lp[0]} ar={lp[1]} locale={locale} className="t-body block text-(--fg)" />
            <p className="t-caption text-(--fg-muted)">
              {tm('areaValue', { n: formatNumber(Math.round(largest.a), locale) })} · Cliopatria
            </p>
          </>
        ) : (
          <p className="t-body text-(--fg-muted)">{tRoot('noData')}</p>
        )}
      </li>
      <li className={item}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-11 flex-col items-start text-start"
          data-testid="map-count"
        >
          <span className="t-caption text-(--fg-muted)">{t('count')}</span>
          <span className="t-body text-(--fg)">{formatNumber(view.shown.length, locale)}</span>
        </button>
        {open ? (
          <ul aria-label={tm('polityList')} className="mt-2 max-h-64 overflow-y-auto">
            {view.shown.map((p) => {
              const m = meta.polities[p.p];
              return m ? (
                <li key={p.p}>
                  <button
                    type="button"
                    className="t-body-sm min-h-11 w-full text-start text-(--fg) hover:text-(--accent-strong)"
                    onClick={() => store.getState().setPolity(p.p)}
                  >
                    <PlaceName en={m[0]} ar={m[1]} locale={locale} />
                  </button>
                </li>
              ) : null;
            })}
          </ul>
        ) : null}
      </li>
    </ul>
  );
}

function Tooltip({
  hover,
  meta,
  year,
  locale,
  width,
}: {
  hover: MapHover;
  meta: MapMeta;
  year: number;
  locale: Locale;
  width: number;
}) {
  const t = useTranslations('map');
  const tRoot = useTranslations();
  const flip = hover.x > width - 300;
  const style = {
    transform: `translate(${hover.x + (flip ? -14 : 14)}px, ${hover.y + 14}px)${flip ? ' translateX(-100%)' : ''}`,
  };
  if (hover.kind === 'place' || hover.kind === 'route')
    return <OverlayTooltip hover={hover} locale={locale} style={style} />;
  if (hover.kind === 'prophet-star')
    return <ProphetStarTooltip star={hover.star} locale={locale} style={style} />;
  if (hover.kind === 'early-place') {
    const e = hover.place;
    const ar = locale === 'ar';
    return (
      <div
        role="tooltip"
        dir={ar ? 'rtl' : 'ltr'}
        style={style}
        className="surface-dark pointer-events-none absolute start-0 top-0 z-20 w-72 border border-(--line) p-3 shadow-lg"
        data-testid="map-tooltip"
        data-kind="early-place"
        data-place={e.key}
      >
        <p className="t-body font-semibold text-(--accent-strong)" lang={locale}>
          {ar ? e.site[1] : e.site[0]}
        </p>
        <ul className="mt-1 space-y-2">
          {e.items.map((i) => (
            <li key={i.id} data-early={i.id}>
              <p className="t-body-sm" lang={locale}>
                {ar ? i.ar : i.en}
              </p>
              <p className="t-caption text-(--fg-muted)">
                {yearText(i.start, locale)} – {yearText(i.end, locale)} ·{' '}
                {t(`earlyKinds.${i.kind}`)}
              </p>
              <div className="mt-1">
                <CertaintyBadge level={i.certainty} locale={locale} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (hover.kind === 'focus-place') {
    const f = hover.place;
    return (
      <div
        role="tooltip"
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        style={style}
        className="surface-dark pointer-events-none absolute start-0 top-0 z-20 w-72 border border-(--line) p-3 shadow-lg"
        data-testid="map-tooltip"
        data-kind="focus-place"
        data-place={f.id}
      >
        <p className="t-body font-semibold text-(--accent-strong)" lang={locale}>
          {locale === 'ar' ? f.ar : f.en}
        </p>
        <p className="t-caption mt-1 text-(--fg-muted)">
          {t('placeShownFrom', {
            year: f.startLabel ? f.startLabel[locale === 'ar' ? 1 : 0] : yearText(f.start, locale),
          })}
        </p>
        {f.note ? (
          <p className="t-caption mt-1" data-testid="focus-place-note" lang={locale}>
            {locale === 'ar' ? f.note[1] : f.note[0]}
          </p>
        ) : null}
        <div className="mt-2">
          <CertaintyBadge level={f.certainty} locale={locale} />
        </div>
      </div>
    );
  }
  const polityId = hover.kind === 'polity' ? hover.props.p : hover.polity;
  const p = meta.polities[polityId];
  if (!p) return null;
  const rulers = rulersAt(meta.reigns, polityId, year);
  const caps = capitalsAt(p, year);
  return (
    <div
      role="tooltip"
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      style={style}
      className="surface-dark pointer-events-none absolute start-0 top-0 z-20 w-72 border border-(--line) p-3 shadow-lg"
      data-testid="map-tooltip"
    >
      {hover.kind === 'capital' ? (
        <>
          <p className="t-caption text-(--fg-muted)">{t('capital')}</p>
          <PlaceName
            en={hover.capital[0]}
            ar={hover.capital[1]}
            locale={locale}
            className="t-body block"
          />
          <PlaceName
            en={p[0]}
            ar={p[1]}
            locale={locale}
            className="t-caption block text-(--fg-muted)"
          />
        </>
      ) : (
        <>
          <PlaceName
            en={p[0]}
            ar={p[1]}
            locale={locale}
            className="t-body block font-semibold text-(--accent-strong)"
          />
          <dl className="t-caption mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
            <dt className="text-(--fg-muted)">{t('ruler')}</dt>
            <dd>
              {rulers.length
                ? formatList(
                    rulers.map((r) => (locale === 'ar' ? r[1] : r[0])),
                    locale,
                  )
                : tRoot('noData')}
            </dd>
            <dt className="text-(--fg-muted)">{t('capital')}</dt>
            <dd>
              {caps.length ? (
                <PlaceName en={caps[0]![0]} ar={caps[0]![1]} locale={locale} />
              ) : (
                tRoot('noData')
              )}
            </dd>
            <dt className="text-(--fg-muted)">{t('borders')}</dt>
            <dd>
              <bdi>{yearText(hover.props.s, locale)}</bdi> –{' '}
              <bdi>{yearText(hover.props.e, locale)}</bdi>
            </dd>
          </dl>
          <div className="mt-2">
            <CertaintyBadge level={certaintyOf(hover.props.c)} locale={locale} />
          </div>
        </>
      )}
    </div>
  );
}

/** Tooltip for a road or a place from the overlay datasets. */
function OverlayTooltip({
  hover,
  locale,
  style,
}: {
  hover: Extract<MapHover, { kind: 'place' | 'route' }>;
  locale: Locale;
  style: React.CSSProperties;
}) {
  const t = useTranslations('map');
  const p = hover.props;
  const dataset = isDatasetKey(p.d) ? t(`datasets.${p.d}`) : p.d;
  return (
    <div
      role="tooltip"
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      style={style}
      className="surface-dark pointer-events-none absolute start-0 top-0 z-20 w-72 border border-(--line) p-3 shadow-lg"
      data-testid="map-tooltip"
      data-kind={hover.kind}
    >
      {hover.kind === 'place' ? (
        <>
          <p className="t-caption text-(--fg-muted)">
            {isPlaceType(hover.props.t) ? t(`placeTypes.${hover.props.t}`) : t('place')}
          </p>
          <PlaceName
            en={hover.props.n}
            ar={hover.props.a ?? null}
            locale={locale}
            className="t-body block font-semibold text-(--accent-strong)"
          />
          {(locale === 'ar' ? hover.props.m : hover.props.me) ? (
            <p className="t-caption text-(--fg-muted)" data-testid="place-today">
              {t('today', { name: (locale === 'ar' ? hover.props.m : hover.props.me)! })}
            </p>
          ) : null}
          {locale === 'ar' && hover.props.a && hover.props.as === 'wd' ? (
            <p className="t-caption text-(--fg-muted)" data-testid="ar-from-wikidata">
              {t('arFromWikidata')}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <p className="t-caption text-(--fg-muted)">
            {hover.props.t === 1 ? t('secondaryRoad') : p.d === 'th' ? t('route') : t('mainRoad')}
          </p>
          {hover.props.n ? (
            <p className="t-body font-semibold text-(--accent-strong)" lang="en">
              {hover.props.n}
            </p>
          ) : null}
        </>
      )}
      <dl className="t-caption mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
        {hover.kind === 'place' && hover.props.pop ? (
          <>
            <dt className="text-(--fg-muted)">{t('population')}</dt>
            <dd>
              {t('populationIn', {
                n: formatNumber(hover.props.pop[1], locale),
                year: yearText(hover.props.pop[0], locale),
              })}
            </dd>
          </>
        ) : null}
        <dt className="text-(--fg-muted)">{t('shownFor')}</dt>
        <dd>
          <bdi>{yearText(p.s, locale)}</bdi> – <bdi>{yearText(p.e, locale)}</bdi>
        </dd>
        <dt className="text-(--fg-muted)">{t('dataset')}</dt>
        <dd>{dataset}</dd>
      </dl>
      <div className="mt-2">
        <CertaintyBadge level={certaintyOf(p.c)} locale={locale} />
      </div>
    </div>
  );
}

const ROUTE_SOURCES = new Set(['itinere', 'althurayya', 'pazout-levant-roads']);
const SOURCE_KEY: Record<string, 'it' | 'th' | 'pz' | 'pl' | 'rs'> = {
  itinere: 'it',
  althurayya: 'th',
  'pazout-levant-roads': 'pz',
  pleiades: 'pl',
  'reba-urban-population': 'rs',
};

export function WorldMap() {
  const locale = useLocale() as Locale;
  const t = useTranslations('map');
  const tRoot = useTranslations();
  const store = useAtlasStoreApi();
  const meta = useMapMeta();
  // Phase 12: one flag for every map animation (the Animations toggle and the system setting).
  const reduced = !useMotion();
  const playing = useAtlas((s) => s.playing);
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const ctl = useRef<MapController | null>(null);
  const [view, setView] = useState<MapView | null>(null);
  const [hover, setHover] = useState<MapHover | null>(null);
  const [overlaySources, setOverlaySources] = useState<string[]>([]);
  const [layersOpen, setLayersOpen] = useState(false);
  const layersId = useId();
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    empires: true,
    cities: true,
    routes: false,
  });

  const country = useCountry();
  // MapLibre (~270 kB gzipped) and the controller load in their own chunk once the map mounts,
  // so they are not part of any page's first-load JS (phase 14 budget).
  const [controllerMod, setControllerMod] = useState<typeof import('./controller') | null>(null);
  // Until then the map is a picture (MapPoster). When MapLibre loads: on phones and tablets
  // (coarse pointer, no hover) at the first touch, key press or wheel on the map, or when
  // something needs the live map (Play, a camera move, a selection); elsewhere once the page
  // is idle after loading, with no interaction needed.
  const root = useRef<HTMLDivElement>(null);
  const [wantMap, setWantMap] = useState(false);
  useEffect(() => {
    if (wantMap) return;
    const go = () => setWantMap(true);
    const el = root.current;
    const events = ['pointerdown', 'touchstart', 'keydown', 'wheel'] as const;
    for (const e of events) el?.addEventListener(e, go, { once: true, passive: true });
    const unsubscribe = store.subscribe((s, prev) => {
      if (
        (s.playing && !prev.playing) ||
        s.camera !== prev.camera ||
        s.selectedEvent !== prev.selectedEvent ||
        s.polity !== prev.polity
      )
        go();
    });
    const coarse = matchMedia('(hover: none) and (pointer: coarse)').matches;
    let idle = 0;
    const whenIdle = () => {
      idle =
        'requestIdleCallback' in window
          ? requestIdleCallback(go, { timeout: 3000 })
          : Number(globalThis.setTimeout(go, 1500));
    };
    if (!coarse) {
      if (document.readyState === 'complete') whenIdle();
      else window.addEventListener('load', whenIdle, { once: true });
    }
    return () => {
      for (const e of events) el?.removeEventListener(e, go);
      unsubscribe();
      window.removeEventListener('load', whenIdle);
      if (idle && 'cancelIdleCallback' in window) cancelIdleCallback(idle);
      else if (idle) clearTimeout(idle);
    };
  }, [wantMap, store]);
  useEffect(() => {
    if (!wantMap) return;
    let live = true;
    void import('./controller').then((m) => live && setControllerMod(m));
    return () => {
      live = false;
    };
  }, [wantMap]);
  // Clicks on the map before the controller exists (the picture is pointer-events: none, so they
  // land on the empty MapLibre box): kept, and replayed by the controller once it is ready.
  const earlyClick = useRef<{ x: number; y: number; seq: number; at: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      if (ctl.current) return;
      const r = el.getBoundingClientRect();
      earlyClick.current = {
        x: e.clientX - r.left,
        y: e.clientY - r.top,
        seq: store.getState().selSeq,
        at: Date.now(),
      };
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [store]);
  // The live map has drawn its first borders (or found none): the picture fades out.
  const [liveReady, setLiveReady] = useState(false);
  // Slow frames while playing or dragging turn effects off one by one (lib/motion/adaptive.ts).
  const effects = useAdaptiveEffects(ctl, liveReady, !reduced);
  useEffect(() => {
    if (!controllerMod || !meta || !box.current || !labels.current) return;
    const c = new controllerMod.MapController({
      country: country ? { iso: country.iso, bbox: country.bbox } : null,
      // The picture's camera (lib/map/poster.ts), so the swap shows no jump.
      camera: cameraFor(country, box.current.clientWidth, box.current.clientHeight),
      container: box.current,
      labels: labels.current,
      meta,
      locale,
      reducedMotion: !motionEnabled(),
      onView: (v) => {
        setView(v);
        store.getState().setMapView(v);
        if (v.status === 'ready' || v.status === 'empty') setLiveReady(true);
      },
      onHover: (h) => {
        setHover(h);
        const p = h?.kind === 'polity' ? h.props.p : h?.kind === 'capital' ? h.polity : null;
        store.getState().setHoverPolity(p);
      },
      onSelect: (h) => selectFromMap(store.getState(), h),
      onSources: setOverlaySources,
    });
    ctl.current = c;
    // A click on the picture before MapLibre had loaded: answered at the same point now (the
    // picture and the live map share the camera), unless something else was chosen since.
    const early = earlyClick.current;
    earlyClick.current = null;
    if (early && early.seq === store.getState().selSeq && Date.now() - early.at < 15_000)
      c.clickAt(early.x, early.y);
    c.setSelected(store.getState().polity, store.getState().selected?.linked);
    // A civilization chosen on the timeline before the live map existed: fit it now.
    const chosen = store.getState().selected;
    if (chosen?.linked?.length && chosen.from === 'lane') c.fitPolities(chosen.linked);
    c.setYear(yearOf(store.getState().time));
    const unsubscribe = store.subscribe((s, prev) => {
      if (s.time !== prev.time) c.setYear(yearOf(s.time));
      if (s.polity !== prev.polity || s.selected?.linked !== prev.selected?.linked)
        c.setSelected(s.polity, s.selected?.linked);
      // A civilization chosen on the timeline: fit its polities drawn at its start.
      if (s.selSeq !== prev.selSeq && s.selected?.linked?.length && s.selected.from === 'lane')
        c.fitPolities(s.selected.linked);
      if (s.camera && s.camera !== prev.camera) {
        const cam = s.camera;
        if (cam.kind === 'point') {
          c.flyTo(cam.lon, cam.lat);
          box.current?.setAttribute('data-fly-to', `${cam.lon},${cam.lat}`);
        } else {
          c.fitBounds(cam.bbox);
          box.current?.setAttribute('data-fit-bounds', cam.bbox.join(','));
        }
      }
    });
    return () => {
      unsubscribe();
      c.destroy();
      ctl.current = null;
    };
  }, [controllerMod, meta, locale, store, country]);

  // Country view: who rules the country now (lib/country/logic.ts rulingPeriods, main first).
  const year = view?.year ?? null;
  const shown = view?.shown;
  const rulingKey = useMemo(() => {
    if (!country || year === null) return '';
    const now = rulingPeriods(country.periods, year, new Map((shown ?? []).map((p) => [p.p, p.a])));
    return [...new Set(now.flatMap((p) => (p.polity ? [p.polity] : [])))].join(' ');
  }, [country, year, shown]);
  useEffect(() => {
    ctl.current?.setRuling(rulingKey ? rulingKey.split(' ') : []);
  }, [rulingKey, meta, controllerMod]);

  // Islamic focus: Muslim-ruled polities highlighted, the marked places that exist now.
  // The key changes only when a place appears or is renamed, so the controller is not
  // called on every year of a scrub.
  const focus = useAtlas((s) => s.focus);
  const placesNow = useMemo(
    () => (focus === 'islam' && meta && year !== null ? placesAt(meta.places, year) : []),
    [focus, meta, year],
  );
  const placesKey = placesNow.map((p) => `${p.id}:${p.en}`).join('|');

  // Early cultures, states and settlements (lib/map/early.ts): the selector returns a key that
  // changes only when the drawn set changes, so a scrub does not re-render the map. Deep time
  // included (Göbekli Tepe, Jericho), where the map shows no borders.
  const earlyList = meta?.early;
  const earlyNowKey = useAtlas((s) =>
    earlyList ? earlyKey(earlyAt(earlyList, calendarYearOf(s.time))) : '',
  );
  const earlyNow = useMemo(
    () => (earlyList ? earlyAt(earlyList, calendarYearOf(store.getState().time)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- earlyNowKey stands for the time
    [earlyList, earlyNowKey, store],
  );
  useEffect(() => {
    ctl.current?.setEarlyPlaces(earlyNow);
  }, [earlyNow, controllerMod, meta, locale, country]);
  useEffect(() => {
    if (!meta) return;
    ctl.current?.setIslamFocus(
      focus === 'islam' ? { muslim: meta.muslim, places: placesNow } : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- placesKey stands for placesNow
  }, [focus, meta, controllerMod, placesKey]);

  // Traditional locations of prophets: stars while the time is inside a prophet's band, or
  // all of them in the Abrahamic prophets focus (lib/map/prophetStars.ts). Drafts stay hidden
  // with the figures (only published records reach the client).
  const chronicleData = useAllChronicleData();
  const stars = useMemo(
    () => (chronicleData ? prophetStarsAt(chronicleData.figures, year, focus) : []),
    [chronicleData, year, focus],
  );
  const starsKey = stars.map((st) => st.key).join('|');
  useEffect(() => {
    ctl.current?.setProphetStars(stars);
    // starsKey stands for stars; the others recreate the controller (declared above, so it
    // already exists when this runs).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [starsKey, controllerMod, meta, locale, country]);

  useEffect(() => ctl.current?.setReducedMotion(reduced), [reduced, controllerMod]);
  useEffect(() => ctl.current?.setPlaying(playing), [playing, controllerMod]);

  // The event open in the Chronicle: outline its region while it stays open.
  const selectedEvent = useAtlas((s) => s.selectedEvent);
  const chronicle = useChronicleData();
  const regionId =
    visibleRegion(chronicle?.events.find((e) => e.id === selectedEvent)?.place)?.id ?? null;
  useEffect(() => {
    let live = true;
    const show = (gj: GeoJSON.FeatureCollection | null) => {
      if (!live) return;
      ctl.current?.setRegion(gj);
      if (gj && regionId) box.current?.setAttribute('data-region', regionId);
      else box.current?.removeAttribute('data-region');
    };
    if (!regionId) show(null);
    else
      fetch(`/data/regions/${regionId}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<GeoJSON.FeatureCollection>) : null))
        .then(show)
        .catch(() => show(null));
    return () => {
      live = false;
    };
  }, [regionId, meta, controllerMod]);
  useEffect(() => {
    for (const k of Object.keys(layers) as LayerKey[]) ctl.current?.setLayer(k, layers[k]);
  }, [layers, meta, controllerMod]);

  const selectedPolity = useAtlas((s) => s.polity);
  const summary = useMemo(
    () =>
      meta && view
        ? mapSummary({
            view,
            meta,
            locale,
            islam: focus === 'islam',
            ruling: rulingKey ? rulingKey.split(' ') : [],
            selected: selectedPolity,
          })
        : '',
    [meta, view, locale, focus, rulingKey, selectedPolity],
  );
  // Tests and the status line mean the live map; the picture reports its own view below.
  const status = !meta || !liveReady ? 'loading' : (view?.status ?? 'loading');
  const posterTime = useAtlas((s) => s.time);
  const onPosterView = (v: PosterView) => {
    if (liveReady) return;
    const pv: MapView = {
      year: v.year,
      status: v.year === null ? 'empty' : 'ready',
      shown: v.shown.map(([p, a, c]) => ({
        id: p,
        p,
        s: v.year ?? 0,
        e: v.year ?? 0,
        c,
        a,
        lx: null,
        ly: null,
      })),
      firstYear: v.firstYear,
    };
    setView(pv);
    store.getState().setMapView(pv);
  };
  const width = box.current?.clientWidth ?? 0;
  const control =
    'grid min-h-11 min-w-11 place-items-center border border-(--line) bg-panel/90 text-(--fg) hover:text-(--accent-strong)';

  return (
    <div
      ref={root}
      // container-type: the picture's country fit uses the box's container units.
      className="absolute inset-0 [container-type:size]"
      data-testid="world-map"
      data-status={status}
      data-live={controllerMod ? 'true' : 'false'}
      data-ruling={country ? rulingKey.split(' ')[0] : undefined}
      data-ruling-all={country ? rulingKey : undefined}
      data-islam={focus === 'islam' ? 'true' : undefined}
    >
      {stars.length ? (
        <ul className="sr-only" aria-label={t('prophetStars')} data-testid="prophet-stars">
          {stars.map((st) => {
            const f = chronicleData?.figures.find((x) => x.id === st.figureId);
            return (
              <li key={st.key} data-star={st.key} data-certainty={st.place.certainty}>
                {f ? f.name[locale] : st.figureId}: {st.place.name[locale]}
              </li>
            );
          })}
        </ul>
      ) : null}
      {earlyNow.length ? (
        <ul className="sr-only" aria-label={t('earlyPlaces')} data-testid="early-places">
          {earlyNow.map((p) => (
            <li key={p.key} data-place={p.key} lang={locale === 'ar' ? 'ar' : 'en'}>
              {locale === 'ar' ? p.site[1] : p.site[0]}:{' '}
              {p.items.map((i) => (locale === 'ar' ? i.ar : i.en)).join(', ')}
            </li>
          ))}
        </ul>
      ) : null}
      {focus === 'islam' && placesNow.length ? (
        <ul className="sr-only" aria-label={t('focusPlaces')} data-testid="focus-places">
          {placesNow.map((p) => (
            <li key={p.id} data-place={p.id} lang={locale === 'ar' ? 'ar' : 'en'}>
              {locale === 'ar' ? p.ar : p.en}
            </li>
          ))}
        </ul>
      ) : null}
      {/* The map as text for screen readers: what is drawn at this moment (lib/map/summary). */}
      {meta && view ? (
        <div
          role="region"
          aria-label={t('summaryLabel')}
          className="sr-only"
          data-testid="map-summary"
        >
          <p>{summary}</p>
        </div>
      ) : null}
      <div className="absolute inset-0 overflow-hidden">
        <div ref={box} className="h-full w-full" />
        <MapPoster
          year={posterTime.kind === 'year' ? posterTime.year : null}
          focus={focus}
          country={country ? { iso: country.iso, bbox: country.bbox } : null}
          hidden={liveReady}
          onView={onPosterView}
        />
      </div>
      <div ref={labels} dir="ltr" className="map-labels pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0">
        {/* One wrapping row: stat cards, then the layers panel (never on top of each other). */}
        <div className="absolute inset-x-3 top-3 flex flex-wrap items-start gap-2">
          {/* The country view shows its stat cards above the map (CountryStats). */}
          {meta && view && !country ? <Stats view={view} meta={meta} locale={locale} /> : null}

          {/* Phones: the layers panel opens from a button (it would cover the small map). */}
          <button
            type="button"
            className="t-label pointer-events-auto ms-auto min-h-11 border border-(--line) bg-panel/90 px-3 text-(--fg) sm:hidden"
            aria-expanded={layersOpen}
            aria-controls={layersId}
            onClick={() => setLayersOpen((o) => !o)}
            data-testid="layers-toggle"
          >
            {t('layers')}
          </button>
          <fieldset
            id={layersId}
            className={`pointer-events-auto ms-auto border border-(--line) bg-panel/90 px-3 py-1 ${layersOpen ? '' : 'max-sm:hidden'}`}
          >
            <legend className="t-caption px-1 text-(--fg-muted)">{t('layers')}</legend>
            {(['empires', 'cities', 'routes'] as const).map((k) => (
              <label key={k} className="t-body-sm flex min-h-11 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="size-4 accent-(--accent)"
                  checked={layers[k]}
                  onChange={(e) => setLayers((l) => ({ ...l, [k]: e.target.checked }))}
                />
                {t(k)}
              </label>
            ))}
            {layers.routes ? (
              <div className="t-caption max-w-52 pb-2 text-(--fg-muted)">
                {overlaySources.some((s) => ROUTE_SOURCES.has(s)) ? null : (
                  <p data-testid="routes-no-data">
                    {tRoot('noData')} {t('routesNoData')}
                  </p>
                )}
                <p data-testid="routes-missing">
                  {tRoot('noData')} {t('routesMissing')}
                </p>
              </div>
            ) : null}
          </fieldset>
        </div>

        {effects.level > 0 && !reduced ? (
          <p
            role="status"
            className="t-body-sm pointer-events-auto absolute top-16 start-1/2 flex -translate-x-1/2 flex-wrap items-center gap-2 border border-(--line) bg-panel/95 px-3 py-1 text-(--fg) rtl:translate-x-1/2"
            data-testid="effects-note"
          >
            {t('effectsReduced')}
            <button
              type="button"
              className="min-h-11 px-2 text-(--accent) underline hover:text-(--accent-strong)"
              onClick={effects.restore}
              data-testid="effects-restore"
            >
              {t('effectsRestore')}
            </button>
          </p>
        ) : null}
        {/* While the picture is up its own view stands in; the line is for the live map. */}
        {(liveReady ? status !== 'ready' : !view) ? (
          <p
            role="status"
            className="t-body-sm absolute bottom-14 start-1/2 -translate-x-1/2 border border-(--line) bg-panel/90 px-3 py-1 text-(--fg-muted) rtl:translate-x-1/2"
          >
            {status === 'loading'
              ? t('loading')
              : status === 'error'
                ? t('error')
                : `${tRoot('noData')} ${t('empty')}`}
          </p>
        ) : null}

        {/* Zoom buttons stacked above the credit line, whatever its height. */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col">
          <div className="pointer-events-auto mb-2 me-3 flex flex-col gap-1 self-end">
            <button
              type="button"
              aria-label={t('zoomIn')}
              className={control}
              onClick={() => ctl.current?.zoomBy(1)}
            >
              +
            </button>
            <button
              type="button"
              aria-label={t('zoomOut')}
              className={control}
              onClick={() => ctl.current?.zoomBy(-1)}
            >
              −
            </button>
          </div>

          {/* The fixed credit never changes size; datasets on screen get their own line
              (a growing line was re-reported as the page's largest paint seconds later). */}
          <div
            className="t-caption pointer-events-auto bg-obsidian/80 px-2 py-0.5 text-(--fg-muted)"
            data-testid="map-credit"
          >
            {overlaySources.length ? (
              <p data-testid="map-credit-overlays">
                {t('creditOverlays', {
                  list: formatList(
                    overlaySources.flatMap((s) =>
                      SOURCE_KEY[s] ? [t(`datasets.${SOURCE_KEY[s]}`)] : [],
                    ),
                    locale,
                  ),
                })}
              </p>
            ) : null}
            <p>
              {t('credit')} ·{' '}
              <Link href="/methodology" className="underline hover:text-(--accent-strong)">
                {t('methodology')}
              </Link>
            </p>
          </div>
        </div>
      </div>
      {hover && meta && view?.year != null ? (
        <div dir="ltr" className="pointer-events-none absolute inset-0 z-20">
          <Tooltip hover={hover} meta={meta} year={view.year} locale={locale} width={width} />
        </div>
      ) : null}
    </div>
  );
}

const CERTAINTY_OF = ['low', 'medium', 'high'] as const;

/** A map click as the one selection (lib/store/selection.ts); empty map = the year overview. */
function selectFromMap(s: AtlasState, h: MapHover | null) {
  if (!h) return s.clearSelection();
  switch (h.kind) {
    case 'polity':
      return s.select('polity', h.props.p, { from: 'map' });
    case 'capital':
      return s.select('polity', h.polity, { from: 'map' });
    case 'place':
      return s.select('city', `${h.props.d}:${h.props.n}:${h.props.s}`, {
        from: 'map',
        detail: {
          name: { en: h.props.n, ar: h.props.a ?? null },
          kind: 'city',
          start: h.props.s,
          end: h.props.e,
          certainty: CERTAINTY_OF[h.props.c],
          ...(h.props.me || h.props.m
            ? { lines: [[h.props.me ?? h.props.m ?? '', h.props.m ?? h.props.me ?? '']] }
            : {}),
        },
      });
    case 'focus-place':
      return s.select('city', h.place.id, {
        from: 'map',
        detail: {
          name: { en: h.place.en, ar: h.place.ar },
          kind: 'city',
          start: h.place.start,
          certainty: h.place.certainty,
          note: h.place.note ? { en: h.place.note[0], ar: h.place.note[1] } : null,
        },
      });
    case 'early-place': {
      const first = h.place.items[0];
      if (!first) return s.clearSelection();
      return s.select('culture', first.id, {
        from: 'map',
        detail: {
          name: { en: first.en, ar: first.ar },
          kind: first.kind === 'settlement' ? 'settlement' : 'culture',
          start: first.start,
          end: first.end,
          certainty: first.certainty,
          lines: h.place.items.slice(1).map((i) => [i.en, i.ar] as [string, string]),
        },
      });
    }
    case 'prophet-star':
      return s.openFigure(h.star.figureId, { prophet: true, from: 'map', polity: null });
    default:
      return undefined;
  }
}
