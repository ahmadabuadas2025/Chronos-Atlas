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
| 2   | Design system + /styleguide                                               | todo   |
| 3   | Time scale + timeline (`/lib/time/scale.ts`, tests)                       | todo   |
| 4   | Data layer: Zod schemas, loaders, seed scripts, validation, first dataset | todo   |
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
- `messages/{en,ar}.json`: UI strings. Data strings use `LocalizedText` (`lib/i18n/text.ts`).
- `lib/time/types.ts`: `TimePoint` (`{kind:'year'}` or `{kind:'ago'}`), the no-year-0 `addYears`, range constants (recorded history runs 5000 BCE to 2026; deep time is > 7,025 years ago).
- `lib/url/state.ts`: URL codec. `t=632`, `t=-500` (BCE), `t=66000000ya`; `focus=all|islam|prophets`. Defaults are omitted from URLs.
- `lib/store/atlas.ts`: Zustand store. `components/shell/UrlStateSync.tsx` syncs store and URL both ways (`replaceState`).
- `components/shell/`: Header, AppShell (map stage, top events, timeline placeholder, Chronicle aside), TimeLabel.
- Scripts: `npm run dev | build | lint | typecheck | test | check`.

## Known follow-ups

- Pages render default state on the server, then hydrate from the URL on the client (brief flash). Revisit with OG images in phase 14.
- The header wraps onto two rows at 1440px in EN. Tighten it in phase 2.
- Next 15's bundled postcss is pinned via `overrides` to clear advisories (`npm audit --omit=dev` is clean).

## Definition of done (summary)

Every moment from 13.8 bn years ago to 2026 renders (with an era step-through script). No year 0, correct BCE/CE/AH in EN and AR.
Every fact sourced and certainty-tagged. No prophet images, correct honorifics, religious content reviewed. RTL, keyboard and reduced motion work everywhere.
60fps animations and a skippable intro. Shareable URLs restore time, country, focus and locale. Image licenses and credits are shown.
