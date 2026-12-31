# Chronos Atlas · أطلس الزمن

A bilingual (English + Arabic) interactive world-history simulator, from the Big Bang to 2026.
One global timeline drives a map of civilizations, empires, borders, trade routes and stats, plus a Chronicle
of events, primary sources and key figures. Every fact shows its certainty and sources.

**Status:** phases 0–14 done; phase 15 (deploy) prepared but not deployed: the launch checklist
is in `docs/launch-checklist.md` (accounts, secrets, domain and reviews the owner has to provide);
it deploys to Netlify (`netlify.toml`); Plausible analytics and Sentry error monitoring are wired
in and stay off until configured. Phase 14 (performance, accessibility, SEO): first-load JS is 226–228 kB gzipped
on the map pages (was ~540 kB; CI fails over 250 kB), axe finds no WCAG A/AA issue on any page in
either language, every timeline button is at least 24 px, the map has a text summary for screen
readers, and each page has localized titles, descriptions, canonical URLs with the time and focus,
hreflang, a sitemap and a share image drawn for its moment and country (Arabic shaped with
HarfBuzz). The map shows as a picture (WebP, same style and camera) until MapLibre loads; effects
step down by themselves on slow devices. Lighthouse (local build): accessibility 100, best practices 100,
SEO 92–100, performance 89–99 on desktop and 68–79 on mobile, first paint 0.9 s (see CLAUDE.md).
Phase 13 (Arabic/RTL polish): search finds people and the 200 priority places in
either script (hamza, ta marbuta, alef maqsura, vowel marks and tatweel do not matter; "al-Qahira"
finds القاهرة), every number in Arabic uses Arabic-Indic digits with a setting for Latin digits,
directional icons mirror in Arabic, a lint rule rejects left/right CSS, Arabic line heights come
from the fonts' measured boxes, and every page is screenshot in Arabic at 375, 768, 1280 and
1920 px with an overlap test (`docs/screenshots/ar-sweep/`).

Phase 12 (animation pass and story mode): borders morph part by part (plans
precomputed at build), Play drifts the camera towards the biggest change and sends an ink wave
from the capital of a polity that gains land, travellers glow along the sourced roads (deck.gl),
the year rolls like an odometer (Arabic-Indic digits in Arabic), the timeline handle springs,
bands grow on hover, ticks pop in and pictures appear like ink. Everything sits behind the
Animations toggle (and is off under reduced motion). Story mode walks through "Rise of Islam
610–750", "Age of Dinosaurs" and "Out of Africa"; every caption is the title and summary of a
sourced record, and religious steps wait for review. Short videos: `docs/videos/`.
Phase 11 (Islamic focus): in Islamic focus every year shows the Hijri years it
overlaps (`632 CE · 10–11 AH`, tabular calendar), the timeline gains a lane of Islamic eras,
the map highlights Muslim-ruled polities (sourced from Wikidata) and marks Mecca, Medina,
Jerusalem, Damascus, Baghdad, Cairo, Córdoba and Istanbul when they exist, the Chronicle and Top
events put Islamic history first, and Qur'an references fetch their verses on request (never
stored). Phase 10 (Deep time): `/en/deep-time` shows a log scale from 13.82 billion years
ago to 5000 BCE (eons, spans, sourced markers that cluster and split as you zoom, cards with
ranges and licensed pictures), the sacred-history lane (ordered, undated, reviewed records only)
and a zoom into recorded history at 5000 BCE; an opt-in intro, "Watch the origin of everything" (react-three-fiber).
Deep-time scenes (behind `DEEP_TIME_SCENES`, on in `next dev`, off in production until approved):
before 10,000 BCE the map panel shows the cosmos (Big Bang to the Sun), Earth forming (disk,
molten Earth, the Moon-forming impact, crust, oceans) and a globe of the changing Earth
(continents from the MERDITH2021 plate model, CC BY 4.0; ice-age shores from ETOPO1 at the
Spratt & Lisiecki sea level; sourced effects, sites and dashed migration lines) that unrolls
into the map's projection and hands over to MapLibre at 10,000 BCE. Every caption is a sourced,
certainty-tagged record; `node scripts/data/build-paleo.mjs --build` rebuilds the globe's data.
Phase 9 (Country view): `/en/country/egy` (and nine more) zooms to the country,
draws its modern border, rivers and the ruling polity in gold, with stat cards (ruler, capital,
ruling polity, population, language), a dynasty band on the timeline (Egypt: 49 periods), and the
Chronicle, figures and top events filtered to the country. Phase 8 added the Top events window and
Play, phase 7 Key figures and lanes, phase 6 the Chronicle, phase 5 the world map.
See [CLAUDE.md](./CLAUDE.md) for the stack, conventions and phase plan.

## Stack

Next.js 15 · TypeScript · Tailwind · MapLibre GL · deck.gl · Motion · GSAP · react-three-fiber · Zustand · next-intl · Zod · Vitest · Playwright

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000 -> /en
```

| Script                                                                   | What it does                                                                                                                                                          |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                                            | Dev server                                                                                                                                                            |
| `npm run build`                                                          | Production build                                                                                                                                                      |
| `npm run check`                                                          | Lint + type-check + Arabic catalog check + data validation + unit tests                                                                                               |
| `npm run validate:data`                                                  | Validate every table in `data/` and the border files                                                                                                                  |
| `npm run data:import:cliopatria`                                         | Rebuild polities (names, capitals), snapshots, areas and Egypt periods from Cliopatria v0.2.2 (downloaded and checksum-verified)                                      |
| `npm run geo:build`                                                      | Build the map's border files in `public/data/geo/` (runs automatically before `dev` and `build` when missing or stale)                                                |
| `npm run data:import:population`                                         | World population estimates from Our World in Data                                                                                                                     |
| `npm run data:import:overlays`                                           | Roads and places for the map (Itiner-e, al-Ṯurayyā, Pažout, Pleiades; NASA SEDAC city populations once the file is in `data/raw/sedac/`) into `public/data/overlays/` |
| `node scripts/data/fetch-pleiades-ar.mjs`                                | Arabic labels from Wikidata for Pleiades places (run before `data:import:overlays`)                                                                                   |
| `node scripts/data/build-countries.mjs`                                  | Country view data: Natural Earth borders, capitals and rivers; ruling periods; OWID population; Wikidata languages                                                    |
| `node scripts/data/build-event-regions.mjs`                              | Natural Earth outlines for region-scale event places (after `fetch-event-places.mjs`)                                                                                 |
| `node scripts/data/fetch-deep-time-images.mjs`                           | Licensed (PD/CC) Wikidata P18 pictures for deep-time markers, with credit                                                                                             |
| `node scripts/data/fetch-historical-capitals.mjs`                        | Historical capitals of the 10 countries (Wikidata coordinates, P1376 evidence) for the country-period capital rule                                                    |
| `node scripts/data/fetch-muslim-rule.mjs`                                | Muslim-ruled polities for the Islamic focus (Wikidata P3075 / P140, and Bosworth 1996 by entry and page)                                                              |
| `npm run data:version`                                                   | Content versions of the CDN data files (`lib/data/cdn.generated.json`; CI publishes to R2)                                                                            |
| `node scripts/data/fetch-event-places.mjs`                               | Event locations from Wikidata (P625, else P276 → P625; conflicts left empty)                                                                                          |
| `node scripts/data/fetch-figure-sitelinks.mjs`                           | Wikidata sitelink counts for figures (orders the Key figures panel)                                                                                                   |
| `npm run i18n`                                                           | Sync `messages/ar.json` and regenerate the review sheet                                                                                                               |
| `npm run test:e2e`                                                       | Playwright end-to-end tests, chromium project (run `npm run build` first; CI runs them in 4 shards)                                                                   |
| `npm run test:perf`                                                      | Frame-time tests (needs a GPU; run locally before each phase report)                                                                                                  |
| `npm run budget`                                                         | First-load JS per route, gzipped; fails over 250 kB (after `npm run build`)                                                                                           |
| `node scripts/perf/lighthouse.mjs [baseUrl]`                             | Lighthouse mobile + desktop on four pages (set `CHROME_PATH`); scores in `docs/lighthouse/`                                                                           |
| `E2E_VIDEOS=1 npx playwright test e2e/videos.spec.ts --project=chromium` | Record the short animation videos in `docs/videos/` (one per effect, EN + AR where text animates)                                                                     |

## Routes and shareable URLs

- `/en`, `/ar`: world view
- `/{locale}/country/{iso}`: country view (`egy`, `irq`, `irn`, `sau`, `syr`, `tur`, `chn`, `ind`, `ita`, `mex`)
- `/{locale}/deep-time`: deep time

- `/{locale}/methodology`: datasets, licences and attribution, certainty legend
- `/{locale}/review`: local review queue (only with `ATLAS_SHOW_DRAFTS=1`, never on a deployment)
- `/{locale}/styleguide`: design system reference

Query params: `t` = time (`632` = 632 CE, `-500` = 500 BCE; deep time as `-13.8Ga`, `-66Ma`, `-300ka`; there is no year 0),
`focus` = `all` | `islam` | `prophets`, `p` = selected polity id (e.g. `roman-empire`). Example: `/ar/country/egy?t=632&focus=islam`.

## Arabic review

All Arabic UI text lives in `messages/ar.json`, each entry with its English source and a `reviewed` flag;
every Arabic string in `data/` carries its own `ar_reviewed` flag.
`docs/arabic-review.md` is the review sheet (key | English | Arabic | notes), regenerated by `npm run i18n`.

## Data

Tables live in `data/*.json` (sources, polities, border_snapshots, events, figures, documents, images,
stats, country_periods, sacred_sequence). Map borders are a build artefact (`npm run geo:build`,
gitignored): `public/data/geo/` holds world-zoom time buckets (one file per moment, each under 300 KB)
and one file per snapshot for closer zooms, with per-century indexes. Land: Natural Earth
(`public/data/base/`, public domain). World population: Our World in Data (CC BY 4.0). Roads and places
(`public/data/overlays/`, committed): Itiner-e (CC BY 4.0), al-Ṯurayyā Gazetteer (CC BY 4.0), Pažout's
medieval roads of Bilād al-Šām (CC BY 4.0) and Pleiades (CC BY 3.0); the map's credit line names the
ones on screen, and the Methodology page gives the full attribution. Every record names its sources, certainty and who created
it (human or agent) with its review status. Licences: polygons from
[Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) (CC BY 4.0, v0.2.2),
facts and labels from Wikidata (CC0), images from Wikimedia Commons (licence per image).
What is missing or disputed is listed in [docs/data-gaps.md](./docs/data-gaps.md); the retrieval
design is in [docs/rag-plan.md](./docs/rag-plan.md). Religious records stay hidden until a person
approves them (`ATLAS_SHOW_DRAFTS=1` shows drafts locally). With that flag, `/en/review` lists drafts
and unreviewed Arabic with their sources; Approve / Reject / Edit write back to `data/*.json`
(validated first) and refresh the Arabic review sheet.

The timeline's Civilizations lane has six continent rows (Asia; West Asia and the Islamic world;
Africa; Europe; the Americas; Oceania), each collapsible, built from `data/civilizations_overview.json`
(51 records, each date quoted from its source, ranges kept where a source gives a century) and the
early cultures before them. Choosing a band outlines its Cliopatria polities on the map and opens it
in the Chronicle; hovering a polity on the map lights its band.

The 25 prophets named in the Qur'an appear on the Prophets lane in Ibn Kathīr's order, in three
labelled tiers: historical (Muhammad ﷺ), a traditional range drawn from cited views (never shown
as a historical date), and order only (no date in any source we can cite). Their traditional
locations appear as stars on the map, each with a source and a certainty. All of it is draft
religious content: hidden in production until approved in `/review`. Sources and gaps:
[docs/data-gaps.md](./docs/data-gaps.md).

## Historian agents

An AI pipeline (`agents/`, pilot) researches one piece of history per night, checks every fact
against quoted, archived sources with a separate verifier, and opens a pull request that must pass
deterministic checks (`.github/workflows/agent-checks.yml`). Its records show an "AI-verified"
badge until a person reviews them; `HIDE_AGENT_RECORDS=1` hides them all. See `agents/README.md`.

## Deploying (Netlify)

- **Build:** Netlify builds from git (`netlify.toml`: `node scripts/deploy/netlify-build.mjs`, publish `.next`, Node from `.nvmrc`) with its own Next.js adapter (OpenNext, kept current by Netlify). The map's border files are never built on Netlify: the build script downloads them from the GitHub Release `geo-<version>` (made by `.github/workflows/geo-release.yml`, no secrets) and publishes them with the site, or skips them when `DATA_CDN_URL` points at Cloudflare R2 (`.github/workflows/data-cdn.yml`, optional). It refuses to run on Windows (Next does not apply its trace exclusions there).
- **Environment variables** go in Netlify's UI, not `netlify.toml`: `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`, optional `PLAUSIBLE_DOMAIN`, `DATA_CDN_URL` only with R2; Production only: `NEXT_PUBLIC_SITE_URL`, the error-report token. Full list: `docs/launch-checklist.md`.
- **Deploy Previews** per pull request. `.github/workflows/preview-checks.yml` runs `e2e/preview.spec.ts` against each one Netlify reports (religious drafts hidden, al-Ṯurayyā off, attribution, Arabic first paint, border files load); by hand: `PREVIEW_URL=<url> npx playwright test --project=preview`.
- **Custom domain:** Netlify > Domain management, then set `NEXT_PUBLIC_SITE_URL` and redeploy.

## chronos-research-crew

- **Data contract**: `schema/data-contract.json` (JSON Schema 2020-12 of every table and of the evidence file, plus the rules and source tiers), regenerated on every build; `npm run contract:check` fails when it is stale.
- **Crew pull requests** come from `research-crew/*` branches and must pass the same required checks as the Historian agents' PRs. Religious records can only be drafts. With the repository variable `AGENT_AUTOMERGE=on`, auto-merge turns on and the PR merges once every check passes; it stays `off` for now.

## Screenshots

`docs/screenshots/map-{en,ar}-{117ce,632ce,1259bce}.png`, `map-en-117ce-tooltip.png`,
`map-en-117ce-roads.png` and `map-ar-900ce-roads.png` are written by the Playwright map tests;
`chronicle-{en,ar}-117ce-{overview,profile,images}.png` and `chronicle-en-632ce-documents.png` by the
Chronicle tests; `figures-{en,ar}-117ce(-trajan).png` and `lanes-{en,ar}-roman.png` by the Key figures tests; `top-events-{en,ar}-117ce.png` and `top-events-{en,ar}-open.png` by the Top events tests; `country-{en,ar}-egy-{640,band}.png` by the country tests.

Data flag: `ENABLE_ALTHURAYYA` (see `.env.example`) turns the al-Ṯurayyā roads and places on or off; it is
off in production builds until the launch checklist item is done (`docs/launch-checklist.md`). Frame-time tests (`e2e/*-perf.spec.ts`) run alone after the others and need a
hardware GPU (skipped on software GL).

`docs/screenshots/timeline-{en,ar}-{all,deep,history,goe-band,goe-tooltip}.png` are written by the Playwright timeline tests; `story-{en,ar}.png` by the story-mode tests (`e2e/motion.spec.ts`). Videos (`docs/videos/*.webm`, 960×600) come from `e2e/videos.spec.ts` and are not part of the deployment (Netlify publishes only `.next` and `public/`).
