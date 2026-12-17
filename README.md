# Chronos Atlas · أطلس الزمن

A bilingual (English + Arabic) interactive world-history simulator, from the Big Bang to 2026.
One global timeline drives a map of civilizations, empires, borders, trade routes and stats, plus a Chronicle
of events, primary sources and key figures. Every fact shows its certainty and sources.

**Status:** phase 2 (design system) done: tokens, typography, core components and a
`/en/styleguide` page showing each in English and Arabic on both surfaces, with contrast ratios.
See [CLAUDE.md](./CLAUDE.md) for the stack, conventions and phase plan.

## Stack

Next.js 15 · TypeScript · Tailwind · MapLibre GL · deck.gl · Motion · GSAP · react-three-fiber · Zustand · next-intl · Zod · Vitest · Playwright

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000 -> /en
```

| Script             | What it does                                            |
| ------------------ | ------------------------------------------------------- |
| `npm run dev`      | Dev server                                              |
| `npm run build`    | Production build                                        |
| `npm run check`    | Lint + type-check + unit tests                          |
| `npm run test:e2e` | Playwright end-to-end tests (run `npm run build` first) |

## Routes and shareable URLs

- `/en`, `/ar`: world view
- `/{locale}/country/{iso}`: country view (`egy`, `irq`, `irn`, `sau`, `syr`, `tur`, `chn`, `ind`, `ita`, `mex`)
- `/{locale}/deep-time`: deep time

- `/{locale}/styleguide`: design system reference

Query params: `t` = time (`632` = 632 CE, `-500` = 500 BCE; deep time as `-13.8Ga`, `-66Ma`, `-300ka`; there is no year 0),
`focus` = `all` | `islam` | `prophets`. Example: `/ar/country/egy?t=632&focus=islam`.
