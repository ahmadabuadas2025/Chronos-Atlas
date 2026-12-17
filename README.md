# Chronos Atlas · أطلس الزمن

A bilingual (English + Arabic) interactive world-history simulator, from the Big Bang to 2026.
One global timeline drives a map of civilizations, empires, borders, trade routes and stats, plus a Chronicle
of events, primary sources and key figures. Every fact shows its certainty and sources.

**Status:** phase 1 (scaffold) done: localized routes, RTL, URL-synced state and the page shell.
See [CLAUDE.md](./CLAUDE.md) for the stack, conventions and phase plan.

## Stack

Next.js 15 · TypeScript · Tailwind · MapLibre GL · deck.gl · Motion · GSAP · react-three-fiber · Zustand · next-intl · Zod · Vitest · Playwright

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000 -> /en
```

| Script          | What it does                   |
| --------------- | ------------------------------ |
| `npm run dev`   | Dev server                     |
| `npm run build` | Production build               |
| `npm run check` | Lint + type-check + unit tests |

## Routes and shareable URLs

- `/en`, `/ar`: world view
- `/{locale}/country/{iso}`: country view (`egy`, `irq`, `irn`, `sau`, `syr`, `tur`, `chn`, `ind`, `ita`, `mex`)
- `/{locale}/deep-time`: deep time

Query params: `t` = time (`632` = 632 CE, `-500` = 500 BCE, `66000000ya` = 66 million years ago; there is no year 0),
`focus` = `all` | `islam` | `prophets`. Example: `/ar/country/egy?t=632&focus=islam`.
