# Chronos Atlas (أطلس الزمن)

A bilingual (EN + AR, full RTL) interactive world-history simulator, from the Big Bang to 2026.
One global timeline drives the map, stats, Chronicle sidebar, key figures and the top events window.

## Product summary

- **World view**: polities, borders, cities, trade routes and stats for any moment in time.
- **Country view** (`/[locale]/country/[iso]`): territory, rulers, capital, population and events of a modern country over time.
- **Deep time** (`/[locale]/deep-time`): a log scale from 13.8 bn years ago to 5000 BCE, plus a separate Sacred History lane (Creation → Adam → … → Muhammad ﷺ).
- **Focus modes**: All world · Islamic history (Hijri dates, Muslim-ruled lands highlighted) · Abrahamic prophets.
- **Honesty is a feature**: every polygon, stat, event and figure carries `certainty` (`high | medium | low | traditional`) and `sources[]`. Missing data shows `[NO DATA]`. Never invent facts.

## Stack (do not change without asking the owner)

Next.js 15 App Router · TypeScript strict · Tailwind · MapLibre GL JS (no Mapbox) · deck.gl (TripsLayer/ArcLayer) ·
Motion + GSAP/ScrollTrigger · react-three-fiber/three.js · Zustand (URL-synced) · next-intl (EN/AR, RTL) ·
static JSON/GeoJSON in `/data` behind a typed loader (Supabase/PostGIS later) · Zod · Vitest · Playwright · ESLint + Prettier · Vercel.

## Hard conventions

- Years are integers, BCE negative, **no year 0**. Deep time is stored as `yearsAgo` and converted at the boundary. The scales meet at 5000 BCE (about 7,000 years ago).
- Every user-facing string is `{ en: string; ar: string }`. Missing Arabic is flagged for human translation, never machine-translated silently.
- Logical CSS only (`ms/me/ps/pe/start/end`), never left/right.
- Accessibility: keyboard, screen reader, 4.5:1 contrast, 44px touch targets, `prefers-reduced-motion` respected.
- **Prophets are never drawn as images**: `if (figure.kind === 'prophet') image = null`. Calligraphic medallions only. Honorifics (owner's decision B, prophets only): ﷺ for Muhammad, عليه السلام for other prophets, nothing for companions or anyone else. One rule from figure data (`kind`, `is_companion`) in `lib/figures/honorific.ts`, never stored per person; companions are never pictured either.
- Qur'an text is never stored; store references (e.g. `2:30-38`) and fetch from a trusted API with credit.
- Religious records need `sources[]` and `reviewed_by`; nothing religious ships without human review.
- Images: Wikimedia Commons, public domain or CC only, with credit and license shown.
- Shared motion tokens in `/lib/motion`: ease `[0.22, 1, 0.36, 1]` (`EASE`, `ease(t)`), `DURATION`, `useReducedMotion` / `prefersReducedMotion`.

## Visual design: "museum at night / ancient archive"

Obsidian `#14110d`, panel `#1a1611`, bronze `#4a3d28`, gold `#c9a24a`, bright gold `#f0d48a`, parchment `#e9dcc0`, ink `#2b2116`,
terracotta `#9c3d26`, lapis `#2f5d8a`, jade `#4f7a5c`, porphyry `#6b4a7a`, Islamic green `#2f7a4f`.
Fonts: Cinzel (EN display), Cormorant Garamond (EN body), Reem Kufi (AR display), Amiri (AR body). No emoji, no glossy gradients.
Map: ocean `#18232a` + graticule, land `#3a3125`, bronze coasts, polities at 70% opacity; border style encodes certainty
(solid = high, dashed = medium, dotted + hatched = low).

## Git rules

- Commit and push after each phase, e.g. `feat(timeline): adaptive deep-time scale`. Push to `main`; if it is protected, use a branch and a PR per phase.
- Never commit secrets. Use `.env.example`.
- After each phase: lint, type-check, tests, Playwright screenshots in EN + AR, update CLAUDE.md and README, then commit and push.

## Tooling chosen (phase 0)

| Tool                                   | Status                                                                                                                                                       | Why                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Playwright MCP (`@playwright/mcp`)     | Available in the user's Claude Code setup                                                                                                                    | Open the running app, screenshot every phase in EN and AR, record animation checks              |
| Context7 MCP (`@upstash/context7-mcp`) | Added in `.mcp.json` (works without a key)                                                                                                                   | Current docs for Next.js 15, MapLibre, deck.gl, Motion, GSAP, next-intl                         |
| GitHub                                 | `gh` CLI **not installed**; git push over HTTPS works                                                                                                        | Branches/PRs. Install `gh` or add the GitHub MCP (needs a PAT from the owner) if PRs are needed |
| Supabase MCP                           | Deferred                                                                                                                                                     | Only when data moves off static JSON (needs an owner-provided token)                            |
| claude-mem                             | Installed (v17.13.0)                                                                                                                                         | Cross-session memory and work-state tracking                                                    |
| Skills                                 | `frontend-design`, `ui-ux-pro-max` (design system, UI), `dataviz` (stats, charts), `run` (launch app), `code-review`, `pdf`/`xlsx` (reading source datasets) | Loaded per phase                                                                                |

## Phases

| #   | Phase                                                                     | Status |
| --- | ------------------------------------------------------------------------- | ------ |
| 0   | Setup: CLAUDE.md, tooling, .gitignore, .env.example                       | done   |
| 1   | Scaffold: routes, Zustand + URL sync, shell, next-intl + RTL              | done   |
| 2   | Design system + /styleguide                                               | done   |
| 3   | Time scale + timeline (`/lib/time/scale.ts`, tests)                       | done   |
| 4   | Data layer: Zod schemas, loaders, seed scripts, validation, first dataset | done   |
| 5   | World map: styles, polities, morphing, certainty, layers                  | done   |
| 6   | Chronicle sidebar                                                         | done   |
| 7   | Key figures + Prophets/Rulers lanes                                       | done   |
| 8   | Top events window                                                         | done   |
| 9   | Country view                                                              | done   |
| 10  | Deep time view + sacred lane + cinematic intro                            | done   |
| 11  | Islamic focus + Hijri                                                     | done   |
| 12  | Advanced animation pass + story mode                                      | done   |
| 13  | Arabic/RTL polish (search normalization, digits, mirroring)               | todo   |
| 14  | Performance, a11y, SEO (Lighthouse ≥ 90, axe, OG images)                  | todo   |
| 15  | Deploy + Methodology page                                                 | todo   |

## Code map

- `app/[locale]/…`: routes `/` (world), `/country/[iso]` (lowercase ISO alpha-3, the 10 deep-dive countries in `lib/countries.ts`), `/deep-time`. The `[locale]` layout is the root layout (sets `lang`/`dir`, fonts).
- `i18n/`: next-intl routing (`en`, `ar`, always prefixed), request config, locale-aware `Link`/`usePathname`. `middleware.ts` redirects `/` to a locale.
- `messages/en.json`: English UI source. `messages/ar.json`: **every Arabic UI string**, same keys, each leaf `{ en, ar, reviewed, notes? }`. No Arabic copy anywhere else in code (a unit test enforces it). Data strings use `LocalizedText` in `/data`.
- `lib/time/types.ts`: `TimePoint` (`{kind:'year'}` or `{kind:'ago'}`), the no-year-0 `addYears`, range constants (recorded history runs 5000 BCE to 2026; deep time is > 7,025 years ago).
- `lib/url/state.ts`: URL codec (format below). `lib/url/server.ts`: `initialStateFrom(searchParams)` for pages.
- `lib/store/atlas.ts` + `lib/store/provider.tsx`: Zustand store **created per request** (`createAtlasStore`) and provided via context (`useAtlas(selector)`, `useStateQuery()`). Pages parse `searchParams` on the server and pass `initialState` to `AppShell`, so the first paint already shows the URL's moment. `UrlStateSync` keeps store and URL in step afterwards (`replaceState`, back/forward).
- `lib/time/format.ts`: `formatTime(t, locale, { hijri })`. `lib/time/hijri.ts`: tabular (civil, arithmetic) Islamic calendar: `jdnForCe` (Julian before 15 Oct 1582), `hijriFromJdn` (day-by-day equal to Intl `islamic-civil`, tested), `hijriSpanForCe` (the Hijri years on 1 Jan and 31 Dec; 622 → before Hijra – 1; 1258 → 655–657). Not Umm al-Qura (modern dates only).
- `lib/i18n/text.ts`: `formatNumber` (Arabic-Indic digits, ٬ thousands, ٫ decimals), `formatCount` (CLDR plural forms, Arabic zero/one/two/few/many/other).
- `lib/design/`: `tokens.ts` (colours, surfaces, every allowed contrast pairing; tested), `contrast.ts` (WCAG), `labels.ts` (built-in component strings).
- `lib/figures/imagePolicy.ts`: `imageForFigure()` returns null for prophets.
- `components/ui/`: Button, Chip/Tag, Panel, StatCard, EraBandTrack, CertaintyBadge, Medallion (no image prop by design), PictureFrame (credit + license required), icons.
- `components/shell/`: Header (responsive), AppShell, TimeLabel + TimeText (each date part in `<bdi>`), UrlStateSync (URL writes debounced 150 ms; ignores its own echo).
- `components/timeline/`: Timeline (zoom presets, ± zoom, overview strip with the zoom lens, axis, Eras lane, handle = `role=slider`), MarkerLane (deep-time markers; tooltip shows central value, range, certainty, sources), hooks (element width, canvas text measuring).
- `lib/time/scale.ts`: `toPosition`/`fromPosition` (p 0 = 13.8 Ga … 1 = 2026; `SEAM` = 0.3 = 5000 BCE = 7,025 years ago), `stepAt`, `stepTime` (grid-snapped, skips year 0, crosses the seam), `snapForDrag`, re-exports `formatTime`. `lib/time/eras.ts`: recorded-history eras (weight = share of the 70%, keyboard step). `lib/time/view.ts`: zoom lens (`ZONE_VIEWS`, `zoomView`, `revealInView`). `lib/time/ticks.ts`: tick candidates + greedy non-overlapping placement. `lib/time/keys.ts`: slider keys (RTL swaps ←/→).
- `lib/perf/rafThrottle.ts`: `rafThrottle` (drag → one store update per frame; `flush` on pointerup) and `debounce`.
- `lib/i18n/catalog.ts`: `ui(key)` → `{en, ar}`, `uiText`, `countForms`; `arMessages` (the Arabic projection given to next-intl).
- `scripts/i18n.mjs`: `npm run i18n` syncs `messages/ar.json` with `en.json` (new/changed English → `reviewed: false`) and writes `docs/arabic-review.md`; `--check` fails if either is stale.
- `/[locale]/styleguide`: every token and component in EN + AR, on dark and parchment, with contrast ratios.
- Scripts: `npm run dev | build | lint | typecheck | test | check | validate:data`; `npm run test:e2e` (Playwright, needs `npm run build` first).

## URL format

| Param   | Example                      | Meaning                                                                                                                                                         |
| ------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `t`     | `632`, `-500`                | Calendar year; negative = BCE; no year 0; range −5000 … 2026                                                                                                    |
| `p`     | `roman-empire`               | Selected polity (slug); invalid ids are ignored                                                                                                                 |
| `t`     | `-13.8Ga`, `-66Ma`, `-300ka` | Years ago (deep time): Ga = 10⁹, Ma = 10⁶, ka = 10³; must be > 7,025 years ago (older than 5000 BCE) and ≤ 13.82 Ga (the track starts just before the Big Bang) |
| `focus` | `all` · `islam` · `prophets` | Focus mode                                                                                                                                                      |

Defaults (`t=1000`, `focus=all`) are omitted. Invalid values fall back to the default. Serialization picks the largest unit (`2,800,000` → `-2.8Ma`) and round-trips exactly for integer years-ago.

## Design system

- **Surfaces**: `.surface-dark` / `.surface-obsidian` (light on dark) and `.surface-parchment` (dark on parchment, paper grain). They set `--bg --fg --fg-muted --accent --accent-strong --on-accent --line --control-line`; components use only these variables, so one component works on both.
- **Typography tokens** (`app/globals.css`): `t-display-xl|lg|md` (36/28/20px), `t-label`, `t-body`, `t-body-sm`, `t-caption`. Fonts switch on `:lang()` so a nested `lang="ar"` block switches too. **Reem Kufi only for display text 20px and up**; Arabic body and small labels use Amiri. English display text is uppercase and letter-spaced; Arabic never is.
- **Colour rules**: `islamicGreen` is for fills and large text (3.85:1 on parchment); use `islamicGreenInk` for body text. `gold` is never text on parchment (use `terracotta` accent there).
- **Year separator**: EN `632 CE · 10–11 AH`; AR `٦٣٢ م / ١٠–١١ هـ` (a middle dot next to Arabic-Indic digits reads as ٠). In Islamic focus the CE year comes first, then the range of Hijri years it overlaps (a single Hijri year only when a month or day is known; year-only data never has one); before 622 `before Hijra` / `قبل الهجرة`. Windows: `formatRange` → `630 CE – 650 CE · 8–30 AH`. `هـ` is U+0647 U+0640. Each part is rendered in its own `<bdi>`; the logical strings contain no bidi controls (tested code point by code point).
- **Header**: one row at ≥1280px (EN and AR, tested); 900–1279px the search becomes an icon button; <900px nav + focus chips move into a menu (Escape closes and returns focus).

## Timeline (phase 3)

- Two zones: deep time 30% (log of years ago, 13.8 Ga → 7,025 years ago), recorded history 70% (piecewise linear per era, weights in `lib/time/eras.ts`). Calendar years go through the astronomical count, so there is no gap at year 0.
- Keyboard: ←/→ step (swapped in RTL so the arrow towards the present moves later), ↑/↓ step, PageUp/PageDown 10 steps, Home = Big Bang, End = 2026. Steps: neolithic 50, bronze 25, iron/classical 10, post-classical 5, early modern/modern 1; deep time one unit of the second significant digit.
- Drag: pointer events → `rafThrottle(setTime)`; deep-time drags round to 3 significant digits. Ctrl/⌘+wheel zooms around the pointer, horizontal wheel pans.
- Marker hit areas are 44px, narrowed to the gap between neighbours (min 16px) so close markers stay reachable; zoom in to separate them.

## Data layer (phase 4)

- **Tables** (`data/<table>.json`, schemas in `lib/data/schema.ts`): sources, polities, border_snapshots, events, figures, documents, images, stats, country_periods, historical_capitals, era_bands, muslim_rule, focus_places, sacred_sequence; `sourceChunk` is designed for RAG but not populated (`docs/rag-plan.md`).
- **Provenance on every record**: `created_by` (human | agent), `agent_model` (required for agents, null for humans), `verified_by` (required when verified/approved), `review_status` (draft | verified | approved | rejected), `updated_at`, `certainty`, `source_ids` (≥ 1). Agents add records the same way: draft + model name.
- **Text**: every localized field is `{ en, ar, ar_reviewed }`; events, figures and documents have `summary` + nullable `body`. `npm run i18n` lists every data string in `docs/arabic-review.md` (key = `table/id field`).
- **Time**: `timeValue` = `{ year, earliest?, latest? }` (calendar, no year 0, −5000…2026) or `{ ago, earliest?, latest? }` (deep time only, ≤ 13.82 Ga); `when` = `{kind:'point', at}` or `{kind:'span', start, end}`. In years-ago values `earliest` is the larger number.
- **IDs**: stable kebab-case slugs; `wikidata_qid`, `seshat_id` (polities), `openiti_id` (documents, figures) where they exist.
- **Religious rules (validator)**: no stored honorifics (derived by `honorificFor`: `pbuh` for `muhammad`, `as` for other prophets, none otherwise); figures carry `is_companion`; prophets and companions have `image_id: null` and no image may depict them; names never embed honorifics (the UI adds them); sacred-lane entries need `quran_refs` (references only) and `reviewed_by`.
- **Access**: `lib/data/source.ts` (`DataSource`: `getWorldAt`, `getCountryAt`, `getEventsInWindow`, `getFiguresAt`, `getSacredSequence`, `getDeepTimeEvents`, `getSources`, `getImage`, `getDocuments`; all async). `lib/data/static.ts`: `StaticJsonSource` + `getDataSource()` (server only). It never returns rejected records, and hides unapproved religious records unless `ATLAS_SHOW_DRAFTS=1`. Country view picks the smallest-area period when Cliopatria rows overlap.
- **Timeline**: `lib/data/timelineLane.ts` turns deep-time events into era bands and markers; spans (Great Oxidation Event) are bands, published ranges are whiskers clamped to the track.
- **Validation**: `lib/data/validate.ts` (pure; tests include broken fixtures) via `npm run validate:data` (`scripts/validate-data.ts`, run with tsx): schemas, unique ids, references, snapshot overlaps per polity and within polity validity, every snapshot in all three LOD levels of the built border files (skipped with a warning if not built), real Arabic in every `ar` (imported names may be `null` = awaiting translation, a warning), religious rules. Warnings list unreviewed religious records.
- **Import scripts** (`scripts/data/`): `import-cliopatria.mjs` (Cliopatria v0.2.2, CC BY 4.0, from `data/raw/`, gitignored → polities, snapshots, area stats, Egypt periods; mapshaper LODs: 8% / 30% / full, `keep-shapes`), `bootstrap-curated.mjs` (one-time: sources, events, figures, documents, images, sacred lane; dates/labels/licences from Wikidata and Commons), `wikidata.mjs` (lookup helper). After bootstrap, `data/*.json` is the source of truth.
- **Gaps and disagreements**: `docs/data-gaps.md`. Never fill a gap by hand without a source.

## World map (phase 5)

- **Border files** (`scripts/data/build-geo.mjs` → `public/data/geo/`, gitignored, rebuilt by `predev`/`prebuild` when the inputs hash changes): Cliopatria v0.2.2 pinned + SHA-256 (`scripts/data/cliopatria.mjs`). Compact "cgeo" JSON: quantized, delta-encoded rings (`lib/map/geoCodec.ts`). lod0 (zoom < 3): 51 time buckets, one file per moment, each < 290 KB raw. lod1 (3–5) / lod2 (≥ 5): one file per snapshot + per-century index `[id, polity, s, e, bbox…, bytes]` (`lib/map/geoIndex.ts`). Feature props: `i p s e c a l` (c: 0 low, 1 medium, 2 high).
- **Client** (`components/map/`): `controller.ts` (MapLibre + `lib/map/geo.worker.ts`; outside React) and `WorldMap.tsx` (overlays), `PolityPanel.tsx` (sidebar). The worker fetches/decodes and hands MapLibre a GeoJSON Blob; the main thread gets only feature props. Two GeoJSON sources (slots) swap when new files arrive; which snapshots show is **feature state `v`**, so a year change only repaints. Changes cross-fade 300 ms, one-piece shape changes morph (`lib/map/morph.ts`, rings resampled in the worker); none while scrubbing (< 180 ms between changes) or under reduced motion. Outside the loaded files' years the old borders stay until the new file is ready. Prefetch: next bucket / next century index in the play direction, only after the timeline has moved.
- **Style**: inline MapLibre style, no tiles or glyphs. Ocean + graticule, Natural Earth land 110m/50m (`public/data/base/`, `scripts/data/import-basemap.mjs`), coasts in gold at 45%. Fills 70% via feature state; borders solid / dashed `[4,3]` / dotted + canvas hatch by certainty; selected polity outlined bright gold.
- **Labels**: DOM overlay (`.map-label` in globals.css, dark halo), greedy collision placement largest-first (`lib/map/labels.ts`), only polities ≥ 28 px across. EN Cinzel; AR Reem Kufi at 20 px, Amiri at 14 px (Reem Kufi only ≥ 20 px). Missing Arabic falls back to English with `lang="en"`.
- **Metadata**: `GET /api/map-meta` (force-static, `lib/map/meta.ts`): polity names/colours/capitals, reigns, world population. `populationAt` = latest source year ≤ t (never interpolated), `capitalsAt`, `rulersAt`.
- **Store**: `polity` (URL `p`) and `mapView` (what the map shows; not in the URL). The controller publishes the view asynchronously (never inside a store listener).
- **Data**: polity `name` and capitals use `importedName` (`ar` may be null → warning + **MISSING** in the review sheet). Figures have `reigns` (Wikidata P39). World population stats from OWID (`scripts/data/import-population.mjs`).
- **Review page** `/[locale]/review` (`lib/data/review.ts`, `reviewStore.ts`, `app/[locale]/review/`): only when `ATLAS_SHOW_DRAFTS=1` and not on Vercel; one server action per button (`formAction`); every change is validated before it is written; `ATLAS_DATA_DIR` points it at a copy for testing.
- **Methodology** `/[locale]/methodology`: datasets + licences, Cliopatria CC BY attribution, certainty legend, known gaps. The map's credit line links to it.
- **Tests**: `lib/map/map.test.ts`; `e2e/map.spec.ts` (screenshots 117 CE, 632 CE, 1259 BCE in EN + AR, < 300 KB of borders per moment, tooltip, selection, layers, methodology, /review 404); `e2e/*-perf.spec.ts` run in the serial `perf` project with the hardware GPU (skipped on software GL; 60 fps median and p90 while the year changes every frame).

## Roads and places (before phase 6)

- **Importer** `scripts/data/import-overlays.mjs` (`npm run data:import:overlays`; helpers in `overlay-lib.mjs`, tested): downloads (Zenodo md5-pinned where published) into `data/raw/`, writes `public/data/overlays/` (**committed**, ~7 MB in 190 files) + `manifest.json` (packs with years, zoom range, 10° tile bbox, sources and per-source year spans, input SHA-256s). Licences and how each dataset is used: `docs/data-gaps.md` → "Roads and places".
- **Routes**: Itiner-e main roads (shown −300…300), al-Ṯurayyā routes (800–1000, medium), Pažout roads per period (650–1517). Overview zooms (< 4): one MultiLineString per property set (~50 KB a file); zoom 4–6 and ≥ 6: tiled, named segments, Islamic roads split per period. Silk Road / Indian Ocean: not drawn, the layer says [NO DATA].
- **Cities**: Pleiades settlements (years from dated locations), al-Ṯurayyā toponyms (with Arabic), Pažout sites. `cities-major` (world zoom, 70 KB) + tiled detail packs from zoom 4. Marker: filled = high, faint = medium, ring = low; sized by population only where `reba-urban-population` has a figure (latest data year ≤ t, never interpolated). SEDAC: the importer refuses until `SEDAC_CERTAINTY` is filled from the dataset's documentation.
- **Client** `components/map/overlayLayers.ts`: one GeoJSON source per pack, added when year/zoom/view need it, hidden (not removed; LRU cap 48) otherwise. The year is MapLibre **global state** used in paint opacity, so a year change is a repaint only (a per-frame `setFilter` cost 33 ms frames). Hover: places then routes (tooltip: type, name, years shown, dataset, certainty). Credit line lists only datasets on screen (`creditedSources`).

## Chronicle (phase 6)

- **Data**: `GET /api/chronicle` (force-static, `DataSource.getChronicle()`): published events, figures, documents, images + cited sources. Client hook `lib/chronicle/useChronicleData.ts`.
- **Selection** `lib/chronicle/select.ts` (pure, client-safe, tested): events whose `when` overlaps a window of ±10 timeline steps (±10% in deep time; deep-time events only in deep time), people alive at t (reigning first; unknown birth = ≤ 100 years before death), documents in the window or by those people, images of any of them (never of prophets or companions, whatever the data says). Prophets focus filters by tag; Islamic focus ranks Islamic history first and keeps the rest.
- **UI** `components/chronicle/`: `Chronicle` (follows the timeline) → memoized `ChronicleView` (re-renders only when the selection changes). Tabs Overview | Documents | Images | People (ARIA tabs, arrows mirrored in RTL, Home/End; counts). Overview = selected polity card (the page's `sidebar` prop), events, rulers now. Cards (`cards.tsx`): certainty badge + source count opening to the source list. Figure profile: Motion shared layout (`layoutId`) from the card, focus to the name and back; Medallion for prophets/companions, `PictureFrame` with credit/licence otherwise; honorific from `honorificFor` via `chronicle.honorific.*`. `MotionConfig reducedMotion="user"`.
- **Playback**: changes < 300 ms apart are a burst. A single change shows at once; during a burst the content holds and turns to static skeletons only once it no longer matches, until 300 ms of stillness; a new burst within 800 ms of settling keeps the content (no flicker when a frame stalls). `data-stale` on the root.
- **Tests**: `lib/chronicle/select.test.ts`; `e2e/chronicle.spec.ts` (EN + AR at 117 CE: tabs, keyboard, Kitos War code points, profile focus, images with licence, [NO DATA] documents; screenshots); `e2e/chronicle-perf.spec.ts` (one skeleton phase per burst). The `perf` project runs with `workers: 1`.
- Timeline exposes `data-hydrated="true"` once its handlers are attached; e2e tests that press keys or click wait for it.

## Key figures and lanes (phase 7)

- **Logic** `lib/figures/keyFigures.ts` (pure, tested): `keyFigures(figures, t, {focus, filter})` = alive or reigning at t (same rule as the Chronicle), ordered: focus first (Islamic → caliphs and Muslim rulers = `kind: ruler` + tag `islam`; Prophets → prophets), then reigning, then Wikidata sitelinks (`figures.sitelinks`, from `scripts/data/fetch-figure-sitelinks.mjs`; a coverage proxy, not a claim), then name. Filters All | Prophets | Caliphs & kings (`kind: ruler`) | Scholars. `figurePolityAt` (reign in force, else nearest, else `polity_ids[0]`). Lanes: `prophetLane` (dated prophets only; undated counted, never placed), `rulerLane` (selected polity's rulers; no polity → Muslim rulers in Islamic focus, else all dated reigns), `stackLabels` (rows of text line over mark line; a label that does not fit is dropped, its mark keeps an accessible name).
- **Panel** `components/figures/KeyFigures.tsx` beside the map (below it < 1280px), in a fixed box that scrolls (its content must never resize the map canvas: that cost 33 ms frames). Rows: `MedallionMark` (no image prop), name + honorific (rule B via `honorificFor`), the other-language name, role(s), life, reign. Only re-renders when who is listed changes.
- **Opening a figure** (`components/figures/useOpenFigure.ts`): store `openFigure` → Chronicle People tab + profile (focus to the name; Back returns to the panel row); `setPolity` (map outline, URL `p`); `flyTo` the polity's capital at t (store `camera`; controller `flyTo`, a jump under reduced motion; none without a capital in the data).
- **Lanes** `components/timeline/FigureLane.tsx`: Prophets (2 rows; line birth→death, filled dots = attested, hollow = traditional) and Rulers (3 rows; one bar per reign in the polity's colour; title says whose rulers). Choosing an item moves time to its start and opens the person. Religious records are drafts, so in production the Prophets lane shows [NO DATA] until they are approved.
- **Tests**: `lib/figures/keyFigures.test.ts`; `e2e/figures.spec.ts` (EN + AR: ranking, filters, open → profile/polity/camera, lane labels never overlap at several zooms, Roman rulers, Islamic focus; screenshots `figures-*`, `lanes-*`).

## Top events window (phase 8)

- **Logic** `lib/events/topEvents.ts` (pure, tested): window half-width by era (`topWindowHalf`: ±200 years before 3000 BCE, ±50 before 500 CE, ±10 after; deep time ±10% of years ago), `topEvents` = top 6 by `importance` (ties: nearer), shown oldest first; `nearestEvent` (gold); `windowFraction` (the "now" diamond); `boundToTime` (no year 0).
- **UI** `components/events/TopEvents.tsx` above the timeline, fixed height (`h-[13.5rem]`, the map never moves; the Chronicle column scrolls on its own at ≥ lg for the same reason). Header range via `formatRange` (Hijri range after it in Islamic focus). Islamic focus ranks Islamic events first and fills the six with others (`focusRank`). Cards are buttons with roving tabindex, ←/→ mirrored in RTL, Home/End. Motion: enter fade + rise 14px staggered 0.18 s, exit fade, diamond pulses while playing; reduced motion = instant, no pulse.
- **Perf rule**: React renders only when the card set or the highlight changes; range/diamond/ticks are DOM writes. During a scrub (changes < 100 ms apart) the window holds still and updates 200 ms after it stops: any repaint there while the map redraws each frame cost the map its p90. Play (one step per 120 ms, `PLAY_MS` in Timeline) updates on every step.
- **Open** a card: `setPlaying(false)`, `setTime(eventStart)`, `flyTo(place)` when it has one, store `openEvent` → Chronicle Overview shows the event detail at the top (title focused, place + coordinate source, Back returns focus to the card).
- **Play**: Timeline Play/Pause button (store `playing`); stops at 2026, on any key or drag.
- **Event places**: `place {name, lon, lat, source:{wikidata, property: P625|P276}}` from `scripts/data/fetch-event-places.mjs`; P625/P276 disagreements > 150 km are left null; gaps in `docs/data-gaps.md`; `validate:data` warns per event without one.
- **Figure dating**: `figures.dating` = `historical | traditional | null`; only `traditional` is drawn hollow in the Prophets lane. Muhammad ﷺ is historical ("c. 570–632 CE", `lib/figures/lifeRange.ts`).
- **Ancient vs modern place names**: the importer uses a Wikidata Arabic label as the primary name only when its P31 is an ancient class (`WD_ANCIENT`); when it is the modern city (`WD_MODERN`) the tooltip shows it as "Today: …" (props `m`/`me`).
- **Tests**: `lib/events/topEvents.test.ts`; `e2e/top-events.spec.ts` (EN + AR at 117 CE: range, order, highlight, diamond, keyboard, open → time/camera/Chronicle; no layout shift while playing; Hijri range; reduced motion); `e2e/map-perf.spec.ts` "60 fps while playing".

## Country view (phase 9)

- **Build** `scripts/data/build-countries.mjs` (run after the Cliopatria import; the importer reads its output): Natural Earth 1:50m borders → `public/data/countries/<iso>.json`, modern capital + bbox → `lib/country/countries.generated.json`, rivers → `public/data/base/rivers-50m.json`, ruling periods (`countryPeriods` in `scripts/data/cliopatria.mjs`: Cliopatria rows covering ≥ 15% of the modern country's area **or** holding one of the country's capitals **while it was a capital** (`data/historical_capitals.json` with `capital_periods`, the modern capital included, `scripts/data/fetch-historical-capitals.mjs`: Wikidata coordinates via English Wikipedia titles, P1376 kept as `capital_of` evidence), `scripts/data/country-coverage.mjs`, turf on lod0-simplified rows for area and point-in-polygon on the full geometry for capitals, cached in `data/raw/cache/`; each period has `coverage` [start, end, share] and `holds` [capital ids]) → `data/country_periods.json` (only this script writes it), OWID population per modern country → `data/stats.json` (scope `country`), Wikidata P37 → `polities.languages`. Unchanged records keep `updated_at`.
- **Page** `app/[locale]/country/[iso]/page.tsx` builds `CountryInfo` (`lib/country/logic.ts`) on the server and passes it to `AppShell` → `CountryProvider` (`lib/country/context.tsx`, `useCountry`, `useCountryBorder`). Header `components/country/CountryHeader.tsx` (both names, Back to world with the same `t`/`focus`, current time).
- **Map**: the controller starts fitted to the country's bbox, draws rivers and the modern border (dashed parchment), and `setRuling(polities)` fills every polity in force gold (the main one 80%, the others 50%), all others 30% (a paint change only when that list changes). Main = `rulingPeriods(...)[0]`: largest share of the country now, then smaller territory on the map, then later start (same rule as `getCountryAt`). `data-ruling` / `data-ruling-all` on the map box.
- **Stats** `components/country/CountryStats.tsx`: ruler (reigns), capital (polity capitals at t), ruling polity (with its share of today's area and "+N more"), population (modern borders, OWID, never interpolated), language (P37); each [NO DATA] when missing.
- **Dynasty band** `components/timeline/PeriodLane.tsx`: an extra timeline row (`ROWS_COUNTRY`) with the periods on the same scale; overlapping periods on parallel rows packed in time (`lib/country/periodRows.ts` `packPeriods`, max 3 rows, the rest of a crowded stretch collapses into a "+N" band whose name lists them); a label shows only if it ends before the next band on its row; click → time to the period's start.
- **Filtering**: `useChronicleData()` returns `filterBundle(all, border, periods)` in the country view (sites inside the modern border; region/no place → a polity of the event ruled then; people whose polity ruled in their life; their documents and images), so the Chronicle, Key figures, lanes and Top events follow. `useAllChronicleData()` is the unfiltered bundle.
- **Events (phase 8 follow-ups)**: `place.scale` (`site | region`), `place.certainty`, `place.source` either Wikidata (`property`) or a cited source (`source_id` + `locator`, e.g. Nahavand from Encyclopaedia Iranica; `fetch-event-places.mjs` never overwrites those), `place.region` (`scripts/data/build-event-regions.mjs`: Natural Earth outline, or `method: hull` = concave hull of al-Ṯurayyā's places in a province for the Levant and Khorasan; `visibleRegion()` in `lib/map/regions.ts` drops regions whose source is disabled, so with `ENABLE_ALTHURAYYA` off those are points). Top events fit regions (`fitBounds`), the map outlines the open event's region (store `selectedEvent`, closed by the Chronicle's Back).
- **Tests**: `lib/country/logic.test.ts`; `e2e/country.spec.ts` (10 countries × 5 moments without errors; Egypt EN + AR header/stats/ruling/filtering; every period shown as a band or in a "+N" group, ≤ 3 rows, labels apart at several zooms, click → start; Back keeps t and focus; screenshots `country-*`).

## Deep time (phase 10)

- **Page** `app/[locale]/deep-time/page.tsx`: without `t` it redirects to `?t=-13.8Ga` (URL sync would otherwise reset the store to the site default). `AppShell` props `stage` (the scale), `aside` (the sacred lane, in place of Key figures) and `timelineZone="deep"` (`Timeline initialZone`).
- **Scale** `lib/deepTime/scale.ts` (pure, tested): fraction 0 = 13.82 Ga … 1 = 7,025 years ago by log10(years ago); views `{start,end}`, `MIN_SPAN` 0.004 (enough to split 4.567 and 4.54 Ga), `zoomDeepView`, `fitDeepView`, `clusterMarkers` (28 px), `decadeTicks` (powers of ten, else nice linear steps). `components/deepTime/DeepTimeScale.tsx`: eon bands, span bands (GOE) and range whiskers, markers (44 px) and numbered clusters (Arabic-Indic digits; choosing one animates the zoom to it), axis labels that never overlap, Ctrl/⌘ + wheel zoom. Choosing a marker sets time and `openEvent` → the Chronicle's event detail with `event-range` (earliest – latest) and the event's picture (`images` with `subject.kind: event`, `scripts/data/fetch-deep-time-images.mjs`: Wikidata P18, PD/CC only).
- **Seam**: "Into recorded history" (or Ctrl + wheel in at the 5000 BCE end) animates the view into the seam (900 ms; instant under reduced motion) and `router.push({ pathname: '/', query })` to the world map at 5000 BCE (or the current year if already there), focus kept. The locale-aware router drops a query inside a string href: use the object form.
- **Sacred lane** `components/deepTime/SacredLane.tsx` (server): 27 steps (Creation, then the 25 prophets named in the Qur'an plus Shith) in the order of Ibn Kathīr's Qaṣaṣ al-Anbiyāʾ (ed. Muṣṭafā ʿAbd al-Wāḥid, Cairo 1968; `order_source.locator` = volume:page from OpenITI's page markers), Muhammad last (33:40); `order_uncertain` (Ayyub, Dhul-Kifl, Yunus) and `note` (Dhul-Kifl's debated prophethood, Ibn Kathīr 1:369) shown; ordered chain, name marks only (`MedallionMark`, never images), honorifics by rule, Qur'an references linked to quran.com (no text stored), the note that scripture gives no calendar date, `[NO DATA]` when nothing is approved. Schema: `figure_id` nullable (Creation), `basis: quran | tradition` (tradition = no Qur'an refs + a non-Qur'an source, e.g. Shith from Ibn Kathīr via OpenITI).
- **Intro** `components/intro/IntroGate.tsx` (in AppShell, not on country pages): first visit only (`localStorage chronos-intro-seen`), never under reduced motion, starts on `requestIdleCallback` after paint, `React.lazy` loads `IntroScene.tsx` (three.js + @react-three/fiber, its own chunk; not in any page's first-load JS). 6,000 particles: expansion (2.2 s), cooling into a sphere of land/sea colours (to 5 s), camera dive (to 7.2 s), 600 ms fade. Skip button focused, Escape skips, focus returns. Playwright's `storageState` marks it seen for every test except `e2e/intro.spec.ts`.
- **Tests**: `lib/deepTime/scale.test.ts` (scale, zoom, clusters, ticks, sacred order and schema rules); `e2e/deep-time.spec.ts` (EN + AR: eons, GOE band, ticks apart, cluster → split, marker → card with range and licensed picture, sacred lane note/no images/hidden drafts, seam with and without reduced motion; screenshots `deep-time-*`); `e2e/intro.spec.ts` (first visit, Skip, Escape in Arabic, ends by itself, never under reduced motion).

## Islamic focus (phase 11)

- **Hijri**: see `lib/time/hijri.ts` and the year separator above. Every place that formats a year in Islamic focus (time label, slider `aria-valuetext`, Top events range and cards, Chronicle) uses the CE year + Hijri range.
- **Era lane** (`era_bands`, focus `islam`): Prophetic era 610–632 (religious: hidden until approved), Rashidun, Umayyad, Abbasid, al-Andalus, Fatimid, Seljuk, Ayyubid (to 1260; Wikidata says 1341, noted), Mamluk, Ottoman, Safavid, Mughal, Modern (from the abolition of the caliphate, 1924). Dates checked against Wikidata P571/P576. Drawn by `BandLane` (`components/timeline/PeriodLane.tsx`, shared with the country dynasty band), up to 4 parallel rows (`ERA_ROWS`), a same-year handover shares a row (`packPeriods(…, handover)`), notes in the tooltip (the Ayyubids' Hama branch to 1341), `data-testid="lane-islamic-eras"`; `AppShell` passes them to `Timeline islamicEras`.
- **Map** (`controller.setIslamFocus`, one `paintPolities()` for world / Islamic / country paint; `data-paint` on the map element): Muslim-ruled polities (`data/muslim_rule.json`, `scripts/data/fetch-muslim-rule.mjs`: Wikidata, every official religion P3075 (or, without one, every P140) Islamic, **or** a dynasty in Bosworth, _The New Islamic Dynasties_ 1996, by entry and page (`scripts/data/bosworth.mjs`, overlap-checked); `basis` lists each; 223 polities; the 24 still unmarked are in docs/data-gaps.md, never guessed) Islamic green 70% with gold borders, others at 40% of their opacity. Places (`data/focus_places.json`): Mecca (from 501, its first sourced mention, Morris 2018), Medina, Jerusalem, Damascus, Baghdad, Cairo, Córdoba, Istanbul from their sourced start (`start_source`; hover tooltip with start, certainty and `note`; a `religious` note is hidden until approved; `/api/map-meta` is force-static, so drafts in map metadata need `ATLAS_SHOW_DRAFTS=1 npm run build`), under the name in force (Byzantium, Constantinople, Yathrib, Corduba); circle layer + collision-placed DOM labels + a visually hidden list (`data-testid="focus-places"`). In the country view the ruling-polity paint keeps priority.
- **Chronicle / Top events**: Islamic history first, other items after (Prophets focus still filters).
- **Qur'an**: `components/ui/QuranRefs.tsx`: references link to quran.com; "Show verses" fetches Tanzil's Uthmani text + Saheeh International (EN UI) from api.alquran.cloud into component state only (never stored), max 10 ayahs then "continue on quran.com", credit shown. Used by the sacred lane and event cards (`events.quran_refs`, 8 Islamic events, each checked against the API for its key word).
- **Religious records** stay hidden in production until approved (the Prophetic-era band, the sacred lane, the Islamic events with Qur'an references).
- **Tests**: `lib/time/format.test.ts` (seams 621/622/623/632/1258/1924, Arabic code points, ranges, day-by-day Intl cross-check), `lib/chronicle/select.test.ts`, `lib/events/topEvents.test.ts`; `e2e/islamic.spec.ts` (EN + AR at 632: Hijri range, era lane rows, paint mode, places and their names then; 1500; before Hijra; leaving the focus; screenshots `islamic-*`); the drafts-only branches (sacred lane order/notes, verse fetch with the API mocked, Prophetic band) run with `ATLAS_SHOW_DRAFTS=1 npx next start -p 3100` then `ATLAS_SHOW_DRAFTS=1 npx playwright test e2e/deep-time.spec.ts e2e/islamic.spec.ts`.

## Animation pass and story mode (phase 12)

- **Motion setting** `lib/motion/settings.ts`: `useMotion()` / `motionEnabled()` = the Animations toggle (timeline toolbar, icon button, `aria-pressed`, `localStorage chronos-motion=off`) AND not `prefers-reduced-motion`; mirrored to `<html data-motion="on|off">` for CSS-only effects. Every phase-12 effect checks it; the map gets it as `setReducedMotion(!motion)` (so the toggle also stops cross-fades and morphs).
- **Morph plans** (build): `scripts/data/morph-match.mjs` pairs the parts of consecutive snapshots of one polity (greedy by bounding-box overlap, largest first; ≤ 12 non-tiny parts a side; both largest parts must pair) → `public/data/geo/morph/lod<n>/<century>.json` (`"from|to": [ia, ib, …]`, -1 = grows from / shrinks to its centre; ~8,800 of 9,553 pairs, largest file 83 KB). The worker fetches the century's plans and builds `planMorph` parts (`lib/map/morph.ts`); without a plan the old one-ring rule applies. Geo version hashes the script.
- **Camera drift + conquest waves** `lib/map/motionFx.ts` (pure: `areaChanges` from Cliopatria areas, ≥ 25,000 km², `driftTarget`, `waveCandidates`, `waveRadius`) + `components/map/mapFx.ts` (canvas over the map, rAF only while a wave runs). Drift: during Play only, ease 30% of the way to the biggest gain/loss every ≥ 1.2 s, stops for the play once the user moves the map, never in the country view. Waves: polities that existed before and gained land, from their capital in the data (no capital = no wave). Never while scrubbing. Counters `data-fx-waves` / `data-fx-drifts` on the map box.
- **Travellers** `lib/map/trips.ts` (pure: `linesAt`, `buildTrips`: 1–3 travellers per line ≥ 1.5°, longest first, ≤ 360, loop 30 s with wrap copies) + `components/map/tripsFx.ts` (deck.gl `TripsLayer` ×2: gold glow + parchment core, `MapLibreOverlay` from `@deck.gl/maplibre`; dynamic import only when the Roads layer is on and motion is enabled). Overview route packs only (Itiner-e, Pažout's Bilād al-Šām roads, al-Ṯurayyā when `ENABLE_ALTHURAYYA`), only in their years. `data-trips` on the map box.
- **Timeline**: `components/timeline/useHandleSpring.ts` (spring on the handle's line and diamond via transform; the slider itself stays at the true position; drags snap); CSS in `app/globals.css`: `.fx-tick` pop (individual `scale` property, so it never fights Tailwind rotate/translate), `.fx-band` grows on hover, `.fx-era` thickens on hover. The toolbar group wraps rather than overflowing.
- **Odometer** `components/shell/TimeLabel.tsx`: digits (ASCII and Arabic-Indic, detected by code point; no Arabic literals in code) sit in `.odo-cell`; the replaced digit is a `::before` from `data-prev`, so `textContent` is exactly the formatted time. Rolls up when time moves later, down when earlier.
- **Ink reveal** `components/ui/InkImage.tsx` (used by `PictureFrame`): radial mask + sepia → colour once loaded (`data-loaded`).
- **Story mode**: table `stories` (`lib/data/schema.ts`: steps reference `events` / `era_bands` / `polities`, optional `at`, `camera`, `focus`, `polity_id`; validator: refs exist, one zone per story, cameras only on the world map). Captions are never written in the story: `DataSource.getStories()` (`/api/stories`, force-static) resolves each step to its record's title/name and summary, certainty and sources, and drops steps whose record is hidden (religious drafts), so "Rise of Islam" shows 8 of 12 steps in production. `components/story/StoryMenu.tsx` (toolbar book icon; a story for the other page is handed over via `sessionStorage chronos-story` and `router.push`), `StoryPlayer.tsx` (panel over the stage, above the credit line; sets focus/time/polity/camera and opens the event in the Chronicle with `openEvent(id, { focus: false })`; ←/→ mirrored in RTL, Escape closes and returns focus to the menu; GSAP loaded on first use for captions and the autoplay bar, 7 s a step). Stories: Rise of Islam 610–750 (events 610–642, then the Umayyad, al-Andalus and Abbasid era bands), Age of Dinosaurs (Mesozoic, early dinosaurs (Martínez et al. 2011), Jurassic and Cretaceous bases (ICS), K–Pg), Out of Africa (Jebel Irhoud, Misliya (Hershkovitz et al. 2018), Madjedbebe (Clarkson et al. 2017), Bacho Kiro (Hublin et al. 2020), White Sands (Bennett et al. 2021)); dates from the papers' abstracts, DOIs checked on Crossref.
- **Tests**: `lib/map/motion.test.ts` (plans, planMorph, area changes, waves, trips); `e2e/motion.spec.ts` (toggle + persistence + reduced motion, waves/drift/plans while playing, travellers only in their years and only flagged datasets, odometer EN + AR code points and spring settling, tick pop only with motion, ink reveal, story EN + AR with hidden religious steps (12 with drafts), panel clear of the credit line, keyboard, deep-time hand-over; screenshots `story-{en,ar}`); `e2e/map-perf.spec.ts` "60 fps while playing with every phase-12 effect on"; `e2e/videos.spec.ts` (on demand, `E2E_VIDEOS=1`) → `docs/videos/` (9 clips, ~14 MB, kept out of the Vercel upload).

## Test runs and perf

- Each Playwright run writes to `test-results/<run id>/` (traces, videos and screenshots of failures, `results.json`); nothing is overwritten. Set `E2E_RUN_ID` to name a run.
- The `perf` project records **no video and no trace screenshots**: screen capture runs every frame and was itself the cause of failed frame-time runs. Scrub test assertions: median < 18 ms, ≤ 20% of frames over 20 ms, p95 ≤ 34 ms (at most one missed vsync), no long task > 100 ms. Frame times snap to 16.7 / 33.3 ms, so a p90 limit flipped between runs. The Chronicle burst test times its key presses inside the page.
- This development machine has ~12 GB RAM and often < 2 GB free; perf numbers vary a lot with memory pressure. Run perf tests with the browser and other apps closed.
- Perf (2026-12-19, apps closed): 20 × 4 perf specs, one worker, no video/screenshots: 80/80 passed, so they stay in the default suite.

## Data CDN and deploy

- Border files (23k files, 111 MB) and overlay packs are **not built or uploaded on Vercel**. `.github/workflows/data-cdn.yml` builds them and syncs them to **Cloudflare R2** under `geo/<version>/` and `overlays/<version>/` (`Cache-Control: immutable`; manifest uploaded last; an existing version is skipped). Versions: `scripts/data/data-version.mjs` (geo = hash of the pinned Cliopatria SHA-256, encoding version and build scripts; overlays = hash of the committed packs) → `lib/data/cdn.generated.json` (`npm run data:version`; `npm run check` fails if stale).
- The app reads `DATA_CDN_URL` (inlined by `next.config.ts`; `lib/data/cdn.ts` `GEO_BASE`/`OVERLAY_BASE`). Unset = `public/data/` (local dev). With it set, `build-geo --if-missing` does nothing.
- Owner setup (needs their accounts): R2 bucket + custom domain (or r2.dev) + CORS GET from the site's origins, an R2 API token → GitHub secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`; Vercel env `DATA_CDN_URL`. Without the secrets the workflow publishes nothing (a notice, not a failure).
- `.vercelignore` keeps `data/raw/` and `public/data/geo/` out of the CLI upload (Hobby: 15,000 files, 100 MB): ~390 files, 24 MB.

## Data flags and audits

- `lib/flags.ts`: `ENABLE_ALTHURAYYA` (inlined by `next.config.ts`; default on in `next dev`, off in production builds). Off: al-Ṯurayyā packs (`routes-th*`, `cities-th*`, `cities-major-th`, kept apart by the importer) are never loaded or credited and the Methodology page leaves the dataset out. e2e reads the same variable. Launch item in `docs/launch-checklist.md`.
- Arabic order: `lib/i18n/arabicOrder.ts` + test: every Arabic string in `data/` and `messages/ar.json` is checked for reversed (visual-order) text; the Kitos War is asserted code point by code point (first = U+062D). Never trust terminal output for Arabic.
- Arabic place names: Pleiades places without Arabic take Wikidata's label (items linked by P1584; `scripts/data/fetch-pleiades-ar.mjs` → `data/raw/wd/pleiades-ar.json`), flagged `as: 'wd'` in the packs and in the tooltip as unreviewed. English fallbacks carry an "EN" marker in the Arabic UI. `docs/arabic-places-priority.md` (generated by the importer) lists 200 places for review.

## Known follow-ups

- The Arabic UI copy was written by Claude; the owner (a native speaker) reviews it via `docs/arabic-review.md` and sets `reviewed: true` in `messages/ar.json`.
- Recorded-history era boundaries are conventional and Eurasia-centred (they only shape the scale); revisit with regional era lanes.
- Client components that format time import the message catalog (both JSON files, ~10 kB gzipped); trim in phase 14.
- `next build` lists `/[locale]` and `/deep-time` as SSG (●), but they read `searchParams` and render per request (verified: server HTML contains the URL's year).
- Silk Road / Indian Ocean routes: no sourced dataset (owner to choose). City populations: SEDAC file pending from the owner; then map its Certainty codes and import.
- al-Ṯurayyā data is georeferenced from Cornu's atlas; its licence excludes "source-derived material" unless otherwise noted. Owner to confirm the reading in `docs/data-gaps.md`.
- ~10,100 place names (Pleiades, Pažout) have no Arabic; they render in English with an "EN" marker. 1,073 Pleiades places use unreviewed Wikidata labels. City labels are not drawn on the map yet (tooltips only).
- Prophets lane: only Muhammad ﷺ has dates; Adam, Nuh, Ibrahim, Musa and Isa (peace be upon them) are undated and not placed (their place is the deep-time sacred lane, phase 10).
- Chronicle: event `place` is still null everywhere, so events are not drawn on the map; most religious records stay hidden until approved.
- `/[locale]` first-load JS is ~508 kB (501 kB before phase 12; MapLibre is ~1 MB raw of it); deck.gl and GSAP load on demand. Consider `next/dynamic` for the map in phase 14.
- Detail zooms prefetch only the next century index, not the snapshot files.
- Polity labels sit at Cliopatria's most-interior point of the snapshot; they don't follow a morph mid-animation.
- Next 15's bundled postcss is pinned via `overrides` to clear advisories (`npm audit --omit=dev` is clean).

## Definition of done (summary)

Every moment from 13.8 bn years ago to 2026 renders (with an era step-through script). No year 0, correct BCE/CE/AH in EN and AR.
Every fact sourced and certainty-tagged. No prophet images, correct honorifics, religious content reviewed. RTL, keyboard and reduced motion work everywhere.
60fps animations and a skippable intro. Shareable URLs restore time, country, focus and locale. Image licenses and credits are shown.
