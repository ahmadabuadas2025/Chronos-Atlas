# Data gaps

What phase 4 deliberately left out or could not source, and where the sources disagree.
The app shows `[NO DATA]` for anything missing; nothing here was filled in by guesswork.
Last updated 2026-12-17.

## Missing (left out)

| Gap                                                           | Why                                                                                                                              | Next step                                                                                |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Medina state, 622–632 (polygon)                               | Cliopatria v0.2.2 has no polygon for it; its Rashidun Caliphate starts in 633.                                                   | Source a scholarly map of the Hijaz 622–632, or show the period as [NO DATA] on the map. |
| Egypt, 682–691 (country view)                                 | No Cliopatria row covering Cairo in those years (the Umayyad rows stop at 681 and restart at 692, the time of the second fitna). | Check Cliopatria's source for the gap; do not bridge it by hand.                         |
| Populations (all polities, all times)                         | No population figures were imported. Stats hold only areas computed from Cliopatria polygons (`method: computed`).               | Phase 5+: a cited population dataset with ranges.                                        |
| Event places (`place`)                                        | Wikidata coordinates were not checked against a second source yet; every `place` is null.                                        | Add with sources when the map shows events.                                              |
| `body` text of events, figures, documents                     | Only short summaries were written; long text needs sources per claim.                                                            | Write with citations, or derive from `source_chunks` (see `rag-plan.md`).                |
| Farewell Pilgrimage, Isra' and Mi'raj (events)                | No date on Wikidata, and the traditional dates need a scholar's choice.                                                          | Religious review.                                                                        |
| Kitos War (117 event)                                         | Wikidata has no Arabic label; Arabic was not written without review.                                                             | Owner to supply the Arabic title.                                                        |
| Mu'awiya I (figure)                                           | Left out until an editorial decision on whether and how an honorific is shown for him.                                           | Owner's decision, then add (Wikidata Q181154).                                           |
| Aisha bint Abi Bakr: birth year                               | Sources disagree widely (Wikidata lists dates from 604 to 617). `born` is null; `died` is 678 (earliest 677).                    | Religious review of which tradition to show, as a range.                                 |
| Khadija bint Khuwaylid: birth year                            | Traditional, single-source dates; left null rather than shown as fact.                                                           | Religious review.                                                                        |
| Emperor An of Han: image                                      | No suitable public-domain or CC image found on Commons.                                                                          | —                                                                                        |
| Dates of the chronicles (al-Tabari, Ibn Hisham, al-Baladhuri) | `when` is null; composition dates were not sourced.                                                                              | Add from OpenITI metadata with citation.                                                 |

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

**Great Oxidation Event:** the brief asked for ~2.4–2.1 bn years ago. The cited sources give
**2.43 → 2.22 bn** (Poulton et al. 2021, _Nature_: first rise c. 2.43 Ga, permanent oxygenation
c. 2.22 Ga; the earlier estimate of 2.32 Ga is kept as the end's range; Gumsley et al. 2017,
_PNAS_: onset c. 2.426 Ga). We store what the sources say.
