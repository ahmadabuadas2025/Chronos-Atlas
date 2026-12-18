# Data gaps

What phases 4 and 5 deliberately left out or could not source, and where the sources disagree.
The app shows `[NO DATA]` for anything missing; nothing here was filled in by guesswork.
Last updated 2026-12-18.

## Missing (left out)

| Gap                                                           | Why                                                                                                                                                                                       | Next step                                                                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Medina state, 622–632 (polygon)                               | Cliopatria v0.2.2 has no polygon for it; its Rashidun Caliphate starts in 633.                                                                                                            | Source a scholarly map of the Hijaz 622–632, or show the period as [NO DATA] on the map.  |
| Egypt, 682–691 (country view)                                 | No Cliopatria row covering Cairo in those years (the Umayyad rows stop at 681 and restart at 692, the time of the second fitna).                                                          | Check Cliopatria's source for the gap; do not bridge it by hand.                          |
| Polity populations                                            | Only **world** population is imported (OWID, below). No cited per-polity series yet; stats hold Cliopatria areas.                                                                         | A cited polity-population dataset with ranges.                                            |
| Event places (`place`)                                        | Wikidata coordinates were not checked against a second source yet; every `place` is null.                                                                                                 | Add with sources when the map shows events.                                               |
| `body` text of events, figures, documents                     | Only short summaries were written; long text needs sources per claim.                                                                                                                     | Write with citations, or derive from `source_chunks` (see `rag-plan.md`).                 |
| Farewell Pilgrimage, Isra' and Mi'raj (events)                | No date on Wikidata, and the traditional dates need a scholar's choice.                                                                                                                   | Religious review.                                                                         |
| Aisha bint Abi Bakr: birth year                               | Sources disagree widely (Wikidata lists dates from 604 to 617). `born` is null; `died` is 678 (earliest 677).                                                                             | Religious review of which tradition to show, as a range.                                  |
| Khadija bint Khuwaylid: birth year                            | Traditional, single-source dates; left null rather than shown as fact.                                                                                                                    | Religious review.                                                                         |
| Emperor An of Han: image                                      | No suitable public-domain or CC image found on Commons.                                                                                                                                   | —                                                                                         |
| Trade routes (map layer)                                      | No sourced, dated route dataset chosen yet. The layer exists and shows [NO DATA].                                                                                                         | Owner to pick a dataset (e.g. a published Silk Road / Indian Ocean route set with dates). |
| Cities beyond capitals (map layer)                            | The Reba et al. historical urban-population dataset (NASA SEDAC) was unreachable; its successor, NASA Earthdata, needs a login. The cities layer shows Wikidata capitals only.            | Owner: an Earthdata login, or a preferred city dataset.                                   |
| Capitals of many polities                                     | Wikidata gives no dated capital (or several undated ones) for about 600 polities, e.g. the Parthian Empire; they show [NO DATA]. Polities sharing one Wikidata item get none (see below). | Add dated capitals to Wikidata or from a cited atlas.                                     |
| Rulers                                                        | Reigns (Wikidata P39 with dates) only for the 12 rulers already in `figures.json`; other polities show [NO DATA].                                                                         | Import rulers per polity from Wikidata with review.                                       |
| Dates of the chronicles (al-Tabari, Ibn Hisham, al-Baladhuri) | `when` is null; composition dates were not sourced.                                                                                                                                       | Add from OpenITI metadata with citation.                                                  |

## Needs human review (included as drafts)

- **All religious records** (9 events, 13 figures, 3 documents, 6 sacred-lane entries) are
  `review_status: draft`. `StaticJsonSource` hides them unless `ATLAS_SHOW_DRAFTS=1`, so nothing
  religious is published before approval. The sacred lane also needs `reviewed_by`.
- **Sacred-lane Qur'an references** (Adam 2:30-38; Nuh 71:1-28, 11:25-49; Ibrahim 6:74-83,
  14:35-41; Musa 20:9-98, 28:3-46; Isa 19:16-36, 3:45-59; Muhammad ﷺ 33:40, 48:29) were chosen by
  Claude and need a scholar's check.
- **Arabic**: every data string has `ar_reviewed: false` (listed in `docs/arabic-review.md`).
  Polity names come from Wikidata's Arabic labels, except 8 written by Claude where the Wikidata item
  Cliopatria links is not the polity itself (British Africa, Harsha's Empire, Lower Egypt,
  Muhammad Ali Dynasty, Assyrian Egypt, Arab Republic of Egypt, Mayan City-States, Eastern Roman
  Empire); see `AR_OVERRIDES` in `scripts/data/import-cliopatria.mjs`.
- **Arabic names missing** (shown in English, marked as English, listed as **MISSING** in
  `docs/arabic-review.md`): 376 polity names and the rest of 540 imported names (capitals, Egypt periods).
  Cliopatria links some distinct polities to one Wikidata item (Eastern and Western Gökturks → Q205466,
  Western Kushans → the Kushan Empire item). That item's Arabic label and capitals describe the umbrella
  entity, so a polity sharing a QID uses them only if its own name is the item's English label.
- **Muhammad ﷺ: birth** is stored as 570 (latest 571), certainty `traditional`.

## Where sources disagree (we follow the cited dataset)

| Topic                          | Cliopatria (used for polygons and Egypt periods)              | Wikidata / literature          |
| ------------------------------ | ------------------------------------------------------------- | ------------------------------ |
| Early Dynastic → Old Kingdom   | Old Kingdom from 2500 BCE                                     | Old Kingdom from c. 2686 BCE   |
| Alexander → Ptolemies in Egypt | Ptolemaic 331–324, Macedonian 323–308, Ptolemaic from 307 BCE | Ptolemaic Kingdom from 305 BCE |
| Rashidun Caliphate             | 633–665                                                       | 632–661                        |
| Harsha's Empire                | 612–655                                                       | Harsha reigned c. 606–647      |
| Tang dynasty                   | 623–910                                                       | 618–907                        |
| Pharaonic Egypt                | Snapshots before 1000 BCE are `certainty: low`                | —                              |

**Year 0:** Cliopatria uses astronomical years in places; a row ending in "0" ends in 1 BCE here
(`roman-empire-14bce-1bce`). Our calendar has no year 0.

**World population, year 0:** OWID (HYDE 3.3) lists an estimate for "year 0"; we store it as 1 CE.
The overlay shows the estimate of the latest source year at or before the selected moment, labelled
with that year (HYDE has one value per millennium before 1 CE, per century to 1700). Projections
after 2023 are not imported.

**Resolved in phase 5:** the Kitos War has its Arabic title (حرب كيتوس, owner-supplied, reviewed);
Mu'awiya I was added after the honorific decision (prophets only).

**Great Oxidation Event:** the brief asked for ~2.4–2.1 bn years ago. The cited sources give
**2.43 → 2.22 bn** (Poulton et al. 2021, _Nature_: first rise c. 2.43 Ga, permanent oxygenation
c. 2.22 Ga; the earlier estimate of 2.32 Ga is kept as the end's range; Gumsley et al. 2017,
_PNAS_: onset c. 2.426 Ga). We store what the sources say.
