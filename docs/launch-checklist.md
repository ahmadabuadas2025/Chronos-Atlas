# Launch checklist (phase 15)

Everything to settle before the app goes public. Tick each item with the date and who checked it.
Counts are as of 2026-12-27 (`npm run validate:data`, `messages/ar.json`); re-run before ticking.
Items marked **owner** need the owner's accounts or decisions; nothing here is done automatically.

## 1. Data licences

- [ ] **al-Ṯurayyā (owner):** written confirmation from the al-Ṯurayyā maintainers that routes and
      coordinates may be reused in a public app; otherwise keep it disabled.
  - Flag `ENABLE_ALTHURAYYA`: on by default in `next dev`, off in a production build unless set to `1`.
    Off = its files are never loaded or credited and the Methodology page leaves the dataset out.
  - The files stay in `public/data/overlays/` (`routes-th*`, `cities-th*`, `cities-major-th`):
    delete them from the deployment (and the CDN) if the answer is no.
  - Reasoning: `docs/data-gaps.md` → "Roads and places".
- [ ] **NASA SEDAC (Historical Urban Population):** confirm the terms from the documentation shipped
      with the file before publishing city sizes (the dataset page was unreachable). Until then city
      dots are not sized by SEDAC.

## 2. Human review

- [ ] **Religious records approved (owner + named reviewer):** 73 records are still drafts and are
      hidden in production: 34 figures, 27 sacred-lane steps, 9 events, 3 documents. Review them on
      the local `/review` page (`ATLAS_SHOW_DRAFTS=1 npm run dev`); each needs `reviewed_by`.
- [ ] `ATLAS_SHOW_DRAFTS` is **not** set in any Vercel environment (it would show drafts).
- [ ] **Arabic UI copy reviewed (owner):** 514 of 515 strings in `messages/ar.json` still have
      `reviewed: false` (the sheet is `docs/arabic-review.md`; run `npm run i18n` after editing).
- [ ] **Arabic data strings:** imported names marked **MISSING** in `docs/arabic-review.md` are
      either translated or accepted as English fallbacks (they show an "EN" marker).
- [ ] **Arabic place names:** the 200 places in `docs/arabic-places-priority.md` are reviewed
      (1,073 Pleiades places use unreviewed Wikidata labels).

## 3. Data CDN (Cloudflare R2)

- [ ] **R2 bucket on a public custom domain (owner)**, e.g. `data.<domain>`, **not** `r2.dev`
      (r2.dev is rate-limited and not meant for production). CORS: `GET` from the site's origins.
- [ ] **GitHub secrets (owner):** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
      `R2_BUCKET`. The last `data-cdn` run (87f5603) reported all four empty and published nothing.
- [ ] Re-run `data-cdn` (push a change under its trigger paths) and confirm it uploads
      `geo/<version>/` and `overlays/<version>/` (versions in `lib/data/cdn.generated.json`).
- [ ] **`DATA_CDN_URL` set in Vercel** (Production and Preview) to the custom domain. Without it a
      Vercel build has no border files (they are not uploaded with the app).

## 4. Vercel project

- [ ] **Project linked (owner):** `vercel login`, then `vercel link` in the repo (the CLI is not
      installed on the development machine: `npm i -g vercel`). Hobby limits: 15,000 files / 100 MB
      per upload; `.vercelignore` keeps the upload ~390 files.
- [ ] **Environment variables:** `DATA_CDN_URL`, `NEXT_PUBLIC_SITE_URL` (the final https origin:
      canonical links, sitemap, OG images), `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` (section 6).
      Not set: `ATLAS_SHOW_DRAFTS`; `ENABLE_ALTHURAYYA` only per section 1.
- [ ] **Speed Insights on:** enable it in the Vercel project (Speed Insights tab). The page already
      includes Vercel's script on Vercel deployments only (`components/shell/VercelInsights.tsx`,
      `lib/monitoring/analytics.ts`; `ATLAS_ANALYTICS=0` turns it off).
- [ ] **Web Analytics on:** enable it in the Vercel project (Analytics tab); same script switch.
      Both are cookieless, so no consent banner is needed for them.
- [ ] Preview deployment: run the four checks (world, country, deep time, Arabic) and Lighthouse
      (`node scripts/perf/lighthouse.mjs <preview url>`) and record the scores in CLAUDE.md.

## 5. Domain

- [ ] **Custom domain (owner):** add it in Vercel (Domains), point DNS as Vercel shows, wait for the
      certificate. Set `NEXT_PUBLIC_SITE_URL` to it and redeploy (canonicals, sitemap, OG URLs).
- [ ] The data CDN domain (section 3) is on the same registrable domain or allowed by CORS.
- [ ] `robots.txt` and `sitemap.xml` on the live domain list the right origin.

## 6. Error monitoring (Sentry, free tier)

- [ ] **Sentry project (owner):** create a free Sentry account and a Next.js project; copy its DSN.
- [ ] Set `SENTRY_DSN` (server errors, `instrumentation.ts`) and `NEXT_PUBLIC_SENTRY_DSN` (browser
      errors, `components/shell/ErrorReporting.tsx`) in Vercel. Unset = off (local, CI).
- [ ] Collection is minimal by design (`lib/monitoring/sentry.ts`): no user info, cookies, headers or
      bodies; query parameters only (moment and focus). No tracing, no session replay. The browser
      SDK is loaded only after the first uncaught error.
- [ ] After the first production deploy, trigger a test error on a preview and check it arrives.
- [ ] Optional: source-map upload needs `SENTRY_AUTH_TOKEN` and `withSentryConfig`; not set up.

## 7. Final pass

- [ ] `npm run check`, `npm run build`, `npm run budget`, the e2e workflow (4 shards) and
      `npm run test:perf` (locally, browser and other apps closed) all pass on the release commit.
- [ ] Methodology page lists every dataset in use with its licence and credit.
- [ ] Production smoke test in EN and AR: world at 632 CE, Egypt, deep time, a story, search,
      share a URL and open it elsewhere.

## Historian agents and error reports

- [ ] **Agent secrets (owner):** `ANTHROPIC_API_KEY` and `AGENT_GITHUB_TOKEN` (fine-grained PAT,
      contents + pull requests write on this repository) as GitHub repository secrets.
- [ ] **Repository setup (owner):** `GITHUB_ADMIN_TOKEN=... node scripts/agents/setup-repo.mjs`
      (auto-merge, branch protection with the agent-checks jobs, `AGENT_AUTOMERGE=off`, labels).
- [ ] Review the first three agent PRs by hand; then set `AGENT_AUTOMERGE` to `on`.
- [ ] **Admin sign-in:** a GitHub OAuth app (callback `<site>/api/auth/callback/github`), then
      `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `AUTH_SECRET`, `ADMIN_GITHUB_LOGINS=ahmadabuadas2025`,
      `RESEARCH_LAB_URL` (the Cloudflare Access URL) in Vercel.
- [ ] **Error reports:** `ERROR_REPORTS_GITHUB_TOKEN` (Issues: write
      on one repository), `ERROR_REPORTS_REPO` in Vercel; a Vercel firewall rate-limit rule on
      `/api/report-error`.
- [ ] `HIDE_AGENT_RECORDS=1` is the kill switch: set it in Vercel and redeploy to hide every
      AI-verified record.
