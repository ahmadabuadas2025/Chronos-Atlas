# Launch checklist

Items to settle before the app goes public. Tick each with the date and who checked it.

## Data licences

- [ ] **al-Ṯurayyā:** get written confirmation from the al-Ṯurayyā maintainers that reuse of routes/coordinates in a public app is allowed; otherwise disable.
  - The flag is `ENABLE_ALTHURAYYA`. It is on by default in `next dev` and off in a production build unless set to `1`.
  - When it is off, the app neither loads nor credits the al-Ṯurayyā files, and the Methodology page leaves the dataset out.
  - The files still sit in `public/data/overlays/` (`routes-th*`, `cities-th*`, `cities-major-th`). Delete them from the deployment if the answer is no.
  - The reasoning is in `docs/data-gaps.md` → "Roads and places".
- [ ] **NASA SEDAC (Historical Urban Population):** the terms were recorded from NASA's catalogue pages, but the dataset's own page was unreachable. Confirm them from the documentation shipped with the file before publishing city sizes.

## Review

- [ ] Every religious record is approved by a named reviewer (`review_status`, `reviewed_by`). `ATLAS_SHOW_DRAFTS` is not set in production.
- [ ] Arabic UI copy has been reviewed (`messages/ar.json`, `reviewed: true`).
- [ ] Arabic place names in `docs/arabic-places-priority.md` have been reviewed (Wikidata labels are unreviewed).
