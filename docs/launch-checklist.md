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
- [ ] `ATLAS_SHOW_DRAFTS` is **not** set in any Netlify deploy context (it would show drafts).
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
- [ ] **`DATA_CDN_URL` set in Netlify** (Production and Deploy Previews) to the custom domain. The
      Netlify build command (`scripts/deploy/netlify-build.mjs`) refuses to build without it: the
      border files are never built or published with the app.

## 4. Netlify site

- [ ] **Site created from the GitHub repository (owner):** Netlify > Add new project > Import from
      Git > `Chronos-Atlas`, branch `main`. `netlify.toml` sets the build command
      (`node scripts/deploy/netlify-build.mjs`) and publish directory (`.next`); Node comes from
      `.nvmrc` (22). Netlify installs and updates its Next.js adapter (OpenNext) by itself.
- [ ] **Deploy only through Netlify's builds** (git pushes, Deploy Previews), never
      `netlify deploy --build` from the Windows development machine: Next 15 does not apply
      `outputFileTracingExcludes` on Windows, so ~500 MB of raw data would go into the function
      (the build script stops a Windows build). Measured on 2026-12-28: the server function is
      ~74 MB unzipped (limit 250 MB); a map picture renders in 0.2–1.0 s (limit 60 s), ≤ 170 kB
      (limit 6 MB), so no pictures need pre-rendering into R2.
- [ ] **Environment variables** (Site configuration > Environment variables; variables in
      `netlify.toml` do not reach the server function at run time):
  - Production and Deploy Previews: `DATA_CDN_URL`; `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`
    (section 6); optional `PLAUSIBLE_DOMAIN`.
  - Production only: `NEXT_PUBLIC_SITE_URL` (the final https origin; previews use their own URL by
    themselves), the admin sign-in (section 8), the error-report token.
  - Never: `ATLAS_SHOW_DRAFTS`. `ENABLE_ALTHURAYYA` only per section 1.
  - `CONTEXT`, `URL` and `DEPLOY_PRIME_URL` are Netlify's own build-time values; `next.config.ts`
    bakes them in (`lib/buildEnv.mjs`) for the site URL and Sentry's environment.
- [ ] **Deploy Previews on** (Site configuration > Build & deploy > Deploy Previews: "Any pull
      request against your production branch"), with Netlify's GitHub app installed so each
      preview reports to GitHub. `.github/workflows/preview-checks.yml` then runs
      `e2e/preview.spec.ts` against it: religious drafts hidden, al-Ṯurayyā off, attribution,
      Arabic first paint, border files from the CDN. Without the app, run it by hand
      (Actions > preview-checks > Run workflow, with the preview URL) or locally:
      `PREVIEW_URL=<url> npx playwright test --project=preview`.
- [ ] On the first Deploy Preview: the preview checks pass, the four manual checks (world, country,
      deep time, Arabic) and Lighthouse (`node scripts/perf/lighthouse.mjs <preview url>`); record
      the scores in CLAUDE.md.
- [ ] **Analytics (optional):** either Netlify Analytics (paid add-on, from server logs; no code)
      or Plausible: set `PLAUSIBLE_DOMAIN` to the site's domain as registered in Plausible
      (`PLAUSIBLE_SCRIPT_URL` for a self-hosted instance). Both are cookieless, so no consent
      banner. `ATLAS_ANALYTICS=0` turns Plausible off.
- [ ] **Rate limit** on `/api/report-error` with Netlify's rate limiting, if the plan offers it
      (check the plan's features), on top of the in-memory limits in `lib/report/`.

## 5. Domain

- [ ] **Custom domain (owner):** Netlify > Domain management > Add a domain; point DNS as Netlify
      shows (or use Netlify DNS) and wait for the Let's Encrypt certificate. Set it as the primary
      domain, set `NEXT_PUBLIC_SITE_URL` to it (Production) and redeploy (canonicals, sitemap,
      OG URLs).
- [ ] The data CDN domain (section 3) is on the same registrable domain or allowed by CORS
      (the production domain and `https://*--<site>.netlify.app` for Deploy Previews).
- [ ] `robots.txt` and `sitemap.xml` on the live domain list the right origin.

## 6. Error monitoring (Sentry, free tier)

- [ ] **Sentry project (owner):** create a free Sentry account and a Next.js project; copy its DSN.
- [ ] Set `SENTRY_DSN` (server errors, `instrumentation.ts`) and `NEXT_PUBLIC_SENTRY_DSN` (browser
      errors, `components/shell/ErrorReporting.tsx`) in Netlify. Unset = off (local, CI). The
      environment is `production` or `preview` from Netlify's deploy context (`lib/deploy.ts`).
      `NEXT_PUBLIC_SENTRY_DSN` is built into the page: change it, then redeploy.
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

## 8. Historian agents, admin access and error reports

- [ ] **Agent secrets (owner):** `ANTHROPIC_API_KEY` and `AGENT_GITHUB_TOKEN` (fine-grained PAT,
      contents + pull requests write on this repository) as GitHub repository secrets.
- [ ] **Repository setup (owner):** `GITHUB_ADMIN_TOKEN=... node scripts/agents/setup-repo.mjs`
      (auto-merge, branch protection with the agent-checks jobs, `AGENT_AUTOMERGE=off`, labels).
- [ ] Review the first three agent PRs by hand; then set `AGENT_AUTOMERGE` to `on`.
- [ ] **Admin sign-in:** a GitHub OAuth app (callback `<site>/api/auth/callback/github`), then
      `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `AUTH_SECRET`, `ADMIN_GITHUB_LOGINS=ahmadabuadas2025`,
      `NEXTAUTH_URL` (the production origin: next-auth 4 detects its URL only on Vercel),
      `RESEARCH_LAB_URL` (the Cloudflare Access URL) in Netlify, **Production context only** (an
      OAuth app has one callback URL, so on Deploy Previews the admin routes stay 404).
- [ ] **Error reports:** `ERROR_REPORTS_GITHUB_TOKEN` (Issues: write
      on one repository), `ERROR_REPORTS_REPO` in Netlify (Production); the rate-limit rule in
      section 4.
- [ ] `HIDE_AGENT_RECORDS=1` is the kill switch: set it in Netlify and redeploy to hide every
      AI-verified record.
