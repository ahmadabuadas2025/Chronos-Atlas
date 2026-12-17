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
- **Prophets are never drawn as images**: `if (figure.kind === 'prophet') image = null`. Calligraphic medallions only. Honorifics: ﷺ for Muhammad, عليه السلام for other prophets, رضي الله عنه for companions.
- Qur'an text is never stored; store references (e.g. `2:30-38`) and fetch from a trusted API with credit.
- Religious records need `sources[]` and `reviewed_by`; nothing religious ships without human review.
- Images: Wikimedia Commons, public domain or CC only, with credit and license shown.
- Shared motion tokens in `/lib/motion`: ease `[0.22, 1, 0.36, 1]`, plus a `useReducedMotion` gate.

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
| 5   | World map: styles, polities, morphing, certainty, layers                  | todo   |
| 6   | Chronicle sidebar                                                         | todo   |
| 7   | Key figures + Prophets/Rulers lanes                                       | todo   |
| 8   | Top events window                                                         | todo   |
| 9   | Country view                                                              | todo   |
| 10  | Deep time view + sacred lane + cinematic intro                            | todo   |
| 11  | Islamic focus + Hijri                                                     | todo   |
| 12  | Advanced animation pass + story mode                                      | todo   |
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
- `lib/time/format.ts`: `formatTime(t, locale, { hijri })`. `lib/time/hijri.ts`: tabular Hijri year for a CE year (the year current on 1 July; 622 → 1 AH; none before 622).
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
| `t`     | `-13.8Ga`, `-66Ma`, `-300ka` | Years ago (deep time): Ga = 10⁹, Ma = 10⁶, ka = 10³; must be > 7,025 years ago (older than 5000 BCE) and ≤ 13.82 Ga (the track starts just before the Big Bang) |
| `focus` | `all` · `islam` · `prophets` | Focus mode                                                                                                                                                      |

Defaults (`t=1000`, `focus=all`) are omitted. Invalid values fall back to the default. Serialization picks the largest unit (`2,800,000` → `-2.8Ma`) and round-trips exactly for integer years-ago.

## Design system

- **Surfaces**: `.surface-dark` / `.surface-obsidian` (light on dark) and `.surface-parchment` (dark on parchment, paper grain). They set `--bg --fg --fg-muted --accent --accent-strong --on-accent --line --control-line`; components use only these variables, so one component works on both.
- **Typography tokens** (`app/globals.css`): `t-display-xl|lg|md` (36/28/20px), `t-label`, `t-body`, `t-body-sm`, `t-caption`. Fonts switch on `:lang()` so a nested `lang="ar"` block switches too. **Reem Kufi only for display text 20px and up**; Arabic body and small labels use Amiri. English display text is uppercase and letter-spaced; Arabic never is.
- **Colour rules**: `islamicGreen` is for fills and large text (3.85:1 on parchment); use `islamicGreenInk` for body text. `gold` is never text on parchment (use `terracotta` accent there).
- **Year separator**: EN `11 AH · 632 CE`; AR `١١ هـ / ٦٣٢ م` (a middle dot next to Arabic-Indic digits reads as ٠). Hijri comes first in Islamic focus. `هـ` is U+0647 U+0640. Each part is rendered in its own `<bdi>`; the logical strings contain no bidi controls (tested code point by code point).
- **Header**: one row at ≥1280px (EN and AR, tested); 900–1279px the search becomes an icon button; <900px nav + focus chips move into a menu (Escape closes and returns focus).

## Timeline (phase 3)

- Two zones: deep time 30% (log of years ago, 13.8 Ga → 7,025 years ago), recorded history 70% (piecewise linear per era, weights in `lib/time/eras.ts`). Calendar years go through the astronomical count, so there is no gap at year 0.
- Keyboard: ←/→ step (swapped in RTL so the arrow towards the present moves later), ↑/↓ step, PageUp/PageDown 10 steps, Home = Big Bang, End = 2026. Steps: neolithic 50, bronze 25, iron/classical 10, post-classical 5, early modern/modern 1; deep time one unit of the second significant digit.
- Drag: pointer events → `rafThrottle(setTime)`; deep-time drags round to 3 significant digits. Ctrl/⌘+wheel zooms around the pointer, horizontal wheel pans.
- Marker hit areas are 44px, narrowed to the gap between neighbours (min 16px) so close markers stay reachable; zoom in to separate them.

## Data layer (phase 4)

- **Tables** (`data/<table>.json`, schemas in `lib/data/schema.ts`): sources, polities, border_snapshots, events, figures, documents, images, stats, country_periods, sacred_sequence; `sourceChunk` is designed for RAG but not populated (`docs/rag-plan.md`).
- **Provenance on every record**: `created_by` (human | agent), `agent_model` (required for agents, null for humans), `verified_by` (required when verified/approved), `review_status` (draft | verified | approved | rejected), `updated_at`, `certainty`, `source_ids` (≥ 1). Agents add records the same way: draft + model name.
- **Text**: every localized field is `{ en, ar, ar_reviewed }`; events, figures and documents have `summary` + nullable `body`. `npm run i18n` lists every data string in `docs/arabic-review.md` (key = `table/id field`).
- **Time**: `timeValue` = `{ year, earliest?, latest? }` (calendar, no year 0, −5000…2026) or `{ ago, earliest?, latest? }` (deep time only, ≤ 13.82 Ga); `when` = `{kind:'point', at}` or `{kind:'span', start, end}`. In years-ago values `earliest` is the larger number.
- **IDs**: stable kebab-case slugs; `wikidata_qid`, `seshat_id` (polities), `openiti_id` (documents, figures) where they exist.
- **Religious rules (validator)**: honorific `pbuh` (ﷺ) only for `muhammad`, `as` for other prophets, `ra`/`ra_f` for companions by gender, null otherwise; prophets and companions have `image_id: null` and no image may depict them; names never embed honorifics (the UI adds them); sacred-lane entries need `quran_refs` (references only) and `reviewed_by`.
- **Access**: `lib/data/source.ts` (`DataSource`: `getWorldAt`, `getCountryAt`, `getEventsInWindow`, `getFiguresAt`, `getSacredSequence`, `getDeepTimeEvents`, `getSources`, `getImage`, `getDocuments`; all async). `lib/data/static.ts`: `StaticJsonSource` + `getDataSource()` (server only). It never returns rejected records, and hides unapproved religious records unless `ATLAS_SHOW_DRAFTS=1`. Country view picks the smallest-area period when Cliopatria rows overlap.
- **Timeline**: `lib/data/timelineLane.ts` turns deep-time events into era bands and markers; spans (Great Oxidation Event) are bands, published ranges are whiskers clamped to the track.
- **Validation**: `lib/data/validate.ts` (pure; tests include broken fixtures) via `npm run validate:data` (`scripts/validate-data.ts`, run with tsx): schemas, unique ids, references, snapshot overlaps per polity and within polity validity, every feature in all three LOD files, real Arabic in every `ar`, religious rules. Warnings list unreviewed religious records.
- **Import scripts** (`scripts/data/`): `import-cliopatria.mjs` (Cliopatria v0.2.2, CC BY 4.0, from `data/raw/`, gitignored → polities, snapshots, area stats, Egypt periods; mapshaper LODs: 8% / 30% / full, `keep-shapes`), `bootstrap-curated.mjs` (one-time: sources, events, figures, documents, images, sacred lane; dates/labels/licences from Wikidata and Commons), `wikidata.mjs` (lookup helper). After bootstrap, `data/*.json` is the source of truth.
- **Gaps and disagreements**: `docs/data-gaps.md`. Never fill a gap by hand without a source.

## Known follow-ups

- The Arabic UI copy was written by Claude; the owner (a native speaker) reviews it via `docs/arabic-review.md` and sets `reviewed: true` in `messages/ar.json`.
- Recorded-history era boundaries are conventional and Eurasia-centred (they only shape the scale); revisit with regional era lanes.
- Client components that format time import the message catalog (both JSON files, ~10 kB gzipped); trim in phase 14.
- `next build` lists `/[locale]` and `/deep-time` as SSG (●), but they read `searchParams` and render per request (verified: server HTML contains the URL's year).
- Border files are 2.0 / 2.6 / 4.5 MB (lod0/1/2, all 397 snapshots, 6-figure precision only at lod2). Phase 5: load per moment (split by snapshot or convert to vector tiles) instead of whole files.
- Next 15's bundled postcss is pinned via `overrides` to clear advisories (`npm audit --omit=dev` is clean).

## Definition of done (summary)

Every moment from 13.8 bn years ago to 2026 renders (with an era step-through script). No year 0, correct BCE/CE/AH in EN and AR.
Every fact sourced and certainty-tagged. No prophet images, correct honorifics, religious content reviewed. RTL, keyboard and reduced motion work everywhere.
60fps animations and a skippable intro. Shareable URLs restore time, country, focus and locale. Image licenses and credits are shown.
