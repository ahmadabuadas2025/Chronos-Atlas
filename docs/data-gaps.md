# Data gaps

What phases 4–6 deliberately left out or could not source, and where the sources disagree.
The app shows `[NO DATA]` for anything missing; nothing here was filled in by guesswork.
Last updated 2026-12-18.

## Missing (left out)

| Gap                                                           | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Next step                                                                                                                                                                                   |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medina state, 622–632 (polygon)                               | Cliopatria v0.2.2 has no polygon for it; its Rashidun Caliphate starts in 633.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source a scholarly map of the Hijaz 622–632, or show the period as [NO DATA] on the map.                                                                                                    |
| Egypt, 682–691 (country view)                                 | No Cliopatria row covering Cairo in those years (the Umayyad rows stop at 681 and restart at 692, the time of the second fitna).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Check Cliopatria's source for the gap; do not bridge it by hand.                                                                                                                            |
| Polity populations                                            | Only **world** population is imported (OWID, below). No cited per-polity series yet; stats hold Cliopatria areas.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A cited polity-population dataset with ranges.                                                                                                                                              |
| Event places (`place`)                                        | Filled from Wikidata (`scripts/data/fetch-event-places.mjs`): P625 coordinates, else the P625 of its P276 location; each place records which. Still without a location: `kitos-war`, `death-of-trajan`, `hijra`, `death-of-muhammad`, `umayyad-caliphate-founded`, `tang-dynasty-founded`. `battle-of-nahavand` is placed at the town of Nehāvand from Encyclopaedia Iranica (Bosworth, "NEHĀVAND", lat 34°11′ N, long 48°22′ E), location certainty medium, because Wikidata's P625 for the battle is al-Qādisiyyah's point. Region-scale points (`place.scale: region`): Arabian Peninsula and Mesopotamia have a Natural Earth outline (`public/data/regions/`, `scripts/data/build-event-regions.mjs`; the camera fits it and the map outlines it while the event is open); **Levant and Khorasan** use al-Ṯurayyā provinces (al-Šām, Ḫurāsān): the concave hull (max edge 350 km) of the places al-Ṯurayyā assigns to the province (200 and 175 places, from Cornu's atlas), marked `method: hull` and labelled "approximate outline" in the Chronicle; shown only when `ENABLE_ALTHURAYYA` is on, otherwise a centre point. The province is 9th–10th-century, so for Trajan's campaign (115–117) it is a stand-in for "the Levant", not a Roman province. **Roman Egypt has no sourced outline** and keeps a centre point. `assassination-of-uthman` uses the event's own coarse Wikidata point (named Medina Province), about 60 km from Medina. `validate:data` warns for each event without a location. | Find a cited location (or correct Wikidata) for each; a sourced outline for Roman Egypt (and drawn province boundaries instead of hulls); never place or draw one by hand without a source. |
| `body` text of events, figures, documents                     | Only short summaries were written; long text needs sources per claim.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Write with citations, or derive from `source_chunks` (see `rag-plan.md`).                                                                                                                   |
| Farewell Pilgrimage, Isra' and Mi'raj (events)                | No date on Wikidata, and the traditional dates need a scholar's choice.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Religious review.                                                                                                                                                                           |
| Aisha bint Abi Bakr: birth year                               | Sources disagree widely (Wikidata lists dates from 604 to 617). `born` is null; `died` is 678 (earliest 677).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Religious review of which tradition to show, as a range.                                                                                                                                    |
| Khadija bint Khuwaylid: birth year                            | Traditional, single-source dates; left null rather than shown as fact.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Religious review.                                                                                                                                                                           |
| Emperor An of Han: image                                      | No suitable public-domain or CC image found on Commons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | —                                                                                                                                                                                           |
| Silk Road and Indian Ocean routes                             | No sourced, dated route dataset. Not drawn; the roads layer says so ([NO DATA]).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Owner to pick a published, dated route dataset.                                                                                                                                             |
| Roads outside the Roman world and Bilād al-Šām                | Itiner-e covers the Roman Empire (c. 300 BCE–300 CE); al-Ṯurayyā the 9th–10th-c. Islamic world; Pažout the Levant 650–1517. Elsewhere and at other times: [NO DATA].                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | More datasets of the same kind (open licence, dated, with certainty).                                                                                                                       |
| City populations (marker size)                                | Reba, Reitsma & Seto's Historical Urban Population (NASA SEDAC) is not imported yet: the owner is downloading it to `data/raw/sedac/`. Cities are plain markers drawn by certainty.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Map the file's `Certainty` codes from its documentation (`SEDAC_CERTAINTY`), then import.                                                                                                   |
| Arabic names of places                                        | 10,868 Pleiades and Pažout places have no Arabic name; they are shown in English with an "EN" marker in the Arabic UI. A Wikidata Arabic label is the primary name only when the Wikidata item is the ancient place itself (P31: ancient city, archaeological site, historical settlement…): 348 places, unreviewed. When the item is the modern city (e.g. Parthenope → Naples), the ancient name stays and the modern Arabic name appears in the tooltip as "اليوم: …". al-Ṯurayyā toponyms carry their own Arabic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Review `docs/arabic-places-priority.md` first; then a translator or a cited Arabic gazetteer.                                                                                               |
| Capitals of many polities                                     | Wikidata gives no dated capital (or several undated ones) for about 600 polities, e.g. the Parthian Empire; they show [NO DATA]. Polities sharing one Wikidata item get none (see below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Add dated capitals to Wikidata or from a cited atlas.                                                                                                                                       |
| Rulers                                                        | Reigns (Wikidata P39 with dates) only for the 12 rulers already in `figures.json`; other polities show [NO DATA].                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Import rulers per polity from Wikidata with review.                                                                                                                                         |
| Dates of the chronicles (al-Tabari, Ibn Hisham, al-Baladhuri) | `when` is null; composition dates were not sourced.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Add from OpenITI metadata with citation.                                                                                                                                                    |

## Islamic focus and the capital rule (phase 11)

- **Muslim-ruled polities** (223): a polity counts when Wikidata says every official religion
  (P3075), or with no P3075 every religion (P140), is Islam or a branch; **or** when it matches
  a dynasty in C. E. Bosworth, _The New Islamic Dynasties_ (Edinburgh 1996), cited as entry
  number, line and printed page (`scripts/data/bosworth.mjs`; pages read from the book's table
  of contents and each entry's first page, scan + OCR checked by hand). The earlier rule took
  Islam from P3075 even beside other religions and wrongly marked 14 polities (Austria-Hungary,
  Israel, the Sasanian Empire, Ayutthaya, Champa, Castile, Aksum, Georgia, Yugoslavia, the Yuan,
  the British Raj, the Cretan State, the Second Syrian Republic, Volga Bulgaria): fixed.
  The whole polity is marked (no dates); a dynasty that converted part-way (Golden Horde,
  Ilkhanate, Chaghatayids, Qarakhanids) or an entry covering part of the polity (Adal, Khiva,
  the Emirate of Sicily, Ottoman Tripolitania) is certainty medium with the reason in its basis.
  Bosworth lists some non-Muslim lines for completeness: the Dabuyids ("as Zoroastrians, had
  never accepted Islam", p. 162) and the Mongol Great Khans/Yuan are never marked. Of the 55
  phase-11 gaps, 31 are resolved; **24 stay unmarked** (no Bosworth entry): carnatic-sultanate,
  dabuyid-dynasty, demak-sultanate, emirate-of-asir, emirate-of-crete, funj-sultanate,
  ifat-sultanate (mentioned only, in the Harar entry), imamate-of-oman (the 1913 Ibadi imamate,
  not the Āl Bū Saʿīd), peoples-republic-of-zanzibar, pontianak-kadriyah-sultanate,
  sultanate-of-bima, sultanate-of-bone, sultanate-of-cirebon, sultanate-of-darfur,
  sultanate-of-gowa, sultanate-of-kedah, sultanate-of-kutai-kartanegara, sultanate-of-mempawah,
  sultanate-of-palembang, sultanate-of-sambaliung, sultanate-of-selangor, sultanate-of-sukadana,
  sultanate-of-terengganu, zaydi-alid-dynasties. Also unmarked now: volga-bulgaria (Muslim from
  922; Wikidata also lists Tengrism, no Bosworth entry) and kingdom-of-mysore (Muslim rulers only
  1760–99 of a mostly Wodeyar polity).
- **Era bands**: the owner's dates, checked against Wikidata P571/P576; all agree except the
  Ayyubids: the main band ends in 1260; its tooltip names the Hama branch, Mamluk vassals to
  1341 (Wikidata; Bosworth no. 30, pp. 71–72: the last Hama prince, enthroned 1332, was removed
  soon after). The Prophetic era (610–632) uses the traditional year of the first revelation and
  is a religious record (hidden until approved). The era lane lets a band that starts the year
  another ends share its row (Fatimid → Ayyubid 1171), so the Ayyubid band is drawn, not folded.
- **Marked places' start years**: Wikidata inception where it exists (Medina −900, Jerusalem
  −4000, Damascus −2000 are Wikidata's round figures, certainty low; Baghdad 762, Cairo 969;
  Byzantium −666, Constantinople 330, Istanbul 1453). Mecca is shown from 501 (the sixth century),
  its earliest sourced mention: I. D. Morris, "Mecca and Macoraba", _Al-ʿUṣūr al-Wusṭā_ 26
  (2018), pp. 42–43 (Arabic poetry of the sixth and seventh centuries; Ptolemy's Macoraba as
  Mecca is conjecture; no Late Antique source names it). The owner asked for the Encyclopaedia
  of Islam ("Makka"); it is paywalled and could not be read, so it is not cited. Its tooltip note
  ("Existed earlier; founding date unknown. Tradition links it to Ibrahim and Ismāʿīl …") is
  the owner's wording, a religious draft, hidden in production until approved. The note stores
  "peace be upon them" in its text, as the owner wrote it (honorifics are otherwise derived). Córdoba has none
  either: shown from 330 BCE, Pleiades' earliest dated location of Corduba.
- **Historical capitals** (country periods): 63 places (Tehran added as Iran's modern capital;
  the separate always-on "modern capital" point is gone, every capital now has periods). A
  capital counts only **while it was a capital** (`capital_periods`, envelope `capital_from` /
  `capital_to`): Wikidata "capital of"/"capital" claims to a state (not a province), also via the
  items of older names (Chang'an, Constantinople, Bianjing, Yinxu, Zhongdu, Khanbaliq, Shuntian
  Fu, al-Qaṭāʾiʿ, Shahjahanabad, Fatehpur Sikri, Jiankang), span = the claim's qualifiers clamped
  to the state's lifetime, else the state's inception/dissolution. Claims dropped as wrong for
  the city are listed in the script (`EXCLUDE`, `EXCLUDE_FOR`: "Chinese Empire" for Beijing,
  "Persian Empire" for Tehran, "Medieval Egypt" without end, Islamic State's 1999 founding,
  West Bengal, the Mongol Empire, the Abbasid Caliphate for Cairo). Sites Wikidata lacks take
  cited periods: Avaris −1785…−1580, Tula 900–1150, Monte Albán −100…500, Hangzhou 907–978 and
  1138–1276 (English Wikipedia, revision ids in the records, certainty low); Mari, Ebla and
  Teotihuacan as city-states for the city's own Wikidata span. Known approximations: the
  Fatimids count from 909 for Cairo (their capital was Mahdia until 973); Raqqa's Abbasid years
  (796–809) and Fustat before 868 are missing. Period counts with the rule: egy 49, irq 69, irn
  55, sau 20, syr 66, tur 64, chn 70, ind 51, ita 84, mex 13 (were 53, 72, 66, 24, 74, 75, 94,
  66, 89, 13). Egypt loses the French occupation (Cairo was not their capital). Two links are
  explicit (`polity_ids` on the capital period, owner's request 2026-12-26): Avaris for the
  Hyksos and the Fifteenth Dynasty (their coarse Cliopatria shapes miss the point; Avaris as
  their capital: en.wikipedia "Hyksos", citing Ilin-Tomich 2016, p. 7) and Cairo for the
  Muhammad Ali dynasty 1805–1953 (Wikidata gives Cairo then only as a province's seat;
  en.wikipedia "Ottoman Egypt" infobox capital Cairo 1517–1914, the dynasty's span from its
  article). A capital record is low certainty only when all its periods are Wikipedia-cited
  (Hangzhou is now high: one period is from Wikidata).

## Animation and stories (phase 12)

- **Travellers on the roads** are a picture of movement along sourced road lines (Itiner-e,
  Pažout's Bilād al-Šām roads, al-Ṯurayyā when enabled), not a record of any journey, trade
  volume or speed. Silk Road and Indian Ocean routes still have no sourced dataset, so they carry
  no travellers.
- **Camera drift and conquest waves** use the difference between two Cliopatria snapshots
  (areas in km²), never an interpolation; a wave starts only at a capital that is in the data.
- **Stories** contain no prose of their own: each caption is the referenced record's title and
  summary. Seven deep-time events were added for them, each from a paper's abstract (DOIs checked
  on Crossref): early dinosaurs about 230 Ma (Martínez et al., Science 2011), Jurassic base
  201.4 ± 0.2 Ma and Cretaceous base about 145 Ma (ICS chart; the latter marked approximate),
  Misliya 177–194 ka (Hershkovitz et al., Science 2018), Madjedbebe about 65 ka (Clarkson et al.,
  Nature 2017), Bacho Kiro before 45 ka (Hublin et al., Nature 2020), White Sands 23–21 ka
  (Bennett et al., Science 2021). The end-Triassic date (Blackburn et al. 2013) was left out: the
  abstract gives no number. Places are null (no sourced coordinates were added). Their Arabic
  is unreviewed (`ar_reviewed: false`).
- "Rise of Islam" has 12 steps; the four about the Prophet ﷺ (first revelation, Hijra, conquest of
  Mecca, his death) are religious records and stay hidden until approved, so production shows 8.
  There is no event record for 711 or 750 yet: those steps use the al-Andalus and Abbasid era bands.

## Sacred lane order (phase 10 follow-up)

- Order = the chapter order of Ibn Kathīr's Qaṣaṣ al-Anbiyāʾ, ed. Muṣṭafā ʿAbd al-Wāḥid,
  Maṭbaʿat Dār al-Taʾlīf, Cairo, 1st ed. 1388 AH / 1968 CE (OpenITI
  0774IbnKathir.QisasAnbiya.Shamela0000932-ara1; volume:page from its page markers). Notes on
  the locators: Yaqub has no chapter of his own (1:305, "events in the life of Israel", before
  Yusuf); Harun is told within Musa's story (1:398); Ilyas is told with al-Khidr after Musa
  (2:213); Zakariyya and Yahya share one chapter (2:346). Muhammad ﷺ is not in the Qaṣaṣ: he
  comes last as the seal of the prophets (33:40).
- Ayyub, Dhul-Kifl and Yunus are marked "order uncertain" (owner's decision). Dhul-Kifl's
  note follows Ibn Kathīr 1:369 (the well-known view is that he was a prophet; others said a
  righteous man; Ibn Jarīr left it open).
- 18 new prophet figures (Wikidata items "X in Islam" where they exist) and their Qur'an
  references were checked against the alquran.cloud API for the prophet's name in the cited
  verses (Yunus also as "Dhul-Nun", 21:87). All drafts for review.

## Prophets: dating tiers and traditional locations (2026-12-29, drafts)

All of this is religious content: every record stays a draft, hidden in production, until the
owner approves it in /review.

- **Order** is Ibn Kathīr's (the sacred sequence above). Only the 25 prophets named in the
  Qur'an are placed by order; Shith (tradition only) is not on the lane.
- **Adam: first, no date** (owner, 2026-12-30): `dating: unknown`, no range. He opens the Prophets
  lane before every early culture and settlement (just before 12000 BCE, the earliest year the
  schema allows a culture to start; `FIRST_PROPHET_YEAR`), labelled "First human in Islamic belief
  — scripture gives no date" (owner's wording, EN + AR). No year appears in his label or tooltip,
  and choosing him never moves time. His map stars keep "traditions differ".
- **Considered and rejected for Adam**: the Byzantine Anno Mundi (the creation era of Byzantine
  chronology). It is a Christian chronicle reckoning, not an Islamic source, and would give Adam a
  calendar date scripture does not give; the owner rejected it (2026-12-30).
- **Order only, no date (`dating: unknown`)**: Idris, Nuh, Hud, Salih (in the band "Before
  Ibrahim — dates unknown", 5000–2000 BCE on the scale, evenly spaced; a position, not a
  date), Ayyub and Dhul-Kifl (order uncertain, owner's instruction: a dashed band between Yusuf
  and Musa). No source we could cite gives any of them a date; none is invented. Nūḥ's sacred
  entry notes the hadith of Abū Umāmah: ten qurūn between Ādam and Nūḥ (Ibn Ḥibbān, cited by Ibn
  Kathīr, Qaṣaṣ 1:74–75; a qarn = a century or a generation), shown in his lane tooltip and the
  sacred lane. It gives no calendar date.
- **Traditional ranges (`dating: traditional`)**: from English Wikipedia articles, each quote
  stored with its revision id (Britannica refuses automated fetches; the quotes cite the
  scholarship and chronologies they report). Each range is the span covering the views listed
  in the tooltip and the profile (tradition per view: modern scholarship, biblical chronology,
  Jewish tradition, Christian chronology):
  - Ibrahim, Yaqub: 2000–1001 BCE (the patriarchal age placed in the 2nd millennium BCE;
    Albright's 19th century BCE). Many scholars doubt the patriarchs' historicity (noted).
  - Yusuf: 2000–1001 BCE. Musa: 1592–1201 BCE (13th century BCE in modern scholarship; Seder
    Olam 1391–1271; Jerome 1592, Ussher 1571). Dawud: 1100–801 BCE. Sulayman: 1000–801 BCE
    (biblical 970–931; Seder Olam's 9th century; Finkelstein and Silberman's 10th). Ilyas:
    9th century BCE. al-Yasaʿ: 892–832 BCE. Yunus: 8th century BCE. Yahya: 6 BCE–30 CE. ʿĪsā:
    6 BCE–33 CE as his time on earth, with no death date (Qur'an 4:157–158).
  - Dated through a relative (same range, the relation sourced): Lut (nephew of Ibrahim, Ibn
    Kathīr 1:168), Ismaʿil and Ishaq (sons of Ibrahim, 14:39), Harun (brother of Musa,
    20:29–30), Zakariyya (father of Yahya, 19:7).
  - Shuʿayb: dated through Musa **on one identification** (with Jethro, Moses' father-in-law),
    which many Muslim scholars reject; the note says so. Remove the range if the owner prefers
    order only.
- **Traditional locations (stars)**: 34 places with Wikidata coordinates (a two-item midpoint
  carries a note). Named in the Qur'an = medium certainty (with the verse); tradition only = low
  (Ibn Kathīr's Qaṣaṣ, volume:page). Adam has two low-certainty stars, India and Dahnā (between
  Mecca and Ṭāʾif), both noted "traditions differ"; ʿArafāt (the meeting with Hawwāʾ) was not
  found in Ibn Kathīr's text, so it is not drawn. **No place** for Idris, Dhul-Kifl or Shith:
  nothing sourced, no star.
- Stars show while the time is inside the prophet's range, or all of them in the Abrahamic
  prophets focus; order-only prophets only in that focus (a year would date them). On a marked
  Islamic place (Mecca, Medina) the hover belongs to the place; the star stays in the
  screen-reader list.

## Deep-time scenes: the cosmos (2026-12-29)

- Stage dates come from the quoted sources in `data/deep_time_stages.json`: Big Bang 13.787 ± 0.020 bn years ago (Planck 2018, Table 2); first light 380,000 years after it (ESA, Planck 2013); the dark ages (NASA, Webb "Early Universe"); the first stars; the first galaxies (about 280 million years after the Big Bang, NASA; luminous galaxies by 300 million, Carniani et al. 2024); the Milky Way's old disk from about 13 bn years ago (Xiang & Rix 2022); the Solar System's first solids 4.567 bn years ago (Connelly et al. 2012).
- **First stars**: the brief suggested ~100–200 million years after the Big Bang; no source we could quote gives that. NASA says the date is not known ("after … Recombination … and before the oldest-known galaxies existed (less than 300 million years after the big bang)") and places Cosmic Dawn from about 50 million years. The stage starts there, ranges from first light to 300 million years, certainty low.
- The Sun's stage begins with the first solids (4.567 bn years ago); the collapse of the gas cloud before it is drawn but not dated (no sourced date).
- The pictures are illustrations of each caption, not measurements (particle layouts in `components/deepTime/scenes/cosmosModel.ts`).

## Deep-time scenes: Earth forming, the changing Earth, the Ice Age (2026-12-29)

- **Licences checked before use.** Continents: plate model **MERDITH2021** (Merdith et al. 2021, _Earth-Science Reviews_ 214, 103477; model files v1.2.4 on Zenodo, doi:10.5281/zenodo.10346399, **CC BY 4.0**), reconstructed through the **GPlates Web Service** (software GPL-2.0; its documentation invites use of its servers; the outputs carry no separate terms). Shores of the last 430,000 years: **ETOPO1** (NOAA NCEI, "may be used and redistributed for free") raised or lowered to the **Spratt & Lisiecki (2016)** sea-level stack (_Climate of the Past_ 12, 1079, **CC BY 3.0**, from NOAA NCEI). All three are credited on the globe, in its sources and on the Methodology page (with the flag on).
- **Snapshots** (`scripts/data/build-paleo.mjs` → `public/data/paleo/`, 1.3 MB, committed): coastlines every 50 Myr from 1 Ga to 250 Ma, every 10 Myr to 10 Ma, every 1 Myr to today (50 snapshots), rasterised to 1024×512 land masks; the globe cross-fades between the two snapshots around the moment. **Not in R2 yet**: R2 is not configured, so they are served with the site; the build script can upload them with the other data once R2 exists.
- **Before 1 Ga** the model has no continents: a generic early-Earth globe with the note "Continent shapes before one billion years ago are not known".
- **Ice-age shores** ignore isostasy and ice loading (today's sea floor at the sea level of the time). **No ice-sheet shapes**: we found no ice-sheet reconstruction with a licence and format we could use quickly; per the brief only the cited sea-level curve is shown (value + 95% range, never interpolated). Land bridges (Beringia, Doggerland, Sahul/Sunda) appear only as far as that simple method shows them.
- **Human migration lines** are dashed great circles between dated sites (Jebel Irhoud → Misliya → Madjedbebe / Bacho Kiro), certainty low, captioned "the paths people took are not known". **No Americas line**: drawn from the Levant it would cross the Atlantic; White Sands is shown as a site only.
- **Farming** is not on the globe: it starts after 10,000 BCE, on the map.
- **Molten Earth** has no published start of its own: the stage sits at the midpoint between the Earth's formation and the Moon-forming impact, certainty low.
- **Pangaea's breakup** has no stage of its own (no single sourced date); the plate model shows it.
- **Sites "then"**: Chicxulub (66 Ma) and Ischigualasto (230 Ma) are placed where the plate model puts them (`reconstruct_points`); human-era sites use today's coordinates (Wikidata).
- **Scripture card** (Qur'an 21:30, deep-time page with the sacred lane, or the prophets focus): a religious draft, hidden until approved in /review; the verse is fetched with credit and never merged into the scientific captions.
- **Pictures in the Chronicle** (`scripts/data/fetch-deep-time-images.mjs`): HL Tauri disk (ALMA, CC BY 4.0), living stromatolites (Landing & Johnson, CC BY 4.0), banded iron formation (USGS, public domain), Anomalocaris and Herrerasaurus paleoart (CC BY 4.0, CC BY-SA 4.0), White Sands footprints (USGS, public domain). Arabic alt text unreviewed.

## Needs human review (included as drafts)

- **All religious records** (9 events, 15 figures, 3 documents, 9 sacred-lane entries) are
  `review_status: draft`. `StaticJsonSource` hides them unless `ATLAS_SHOW_DRAFTS=1`, so nothing
  religious is published before approval. The sacred lane also needs `reviewed_by`.
- **Sacred-lane Qur'an references** (Adam 2:30-38; Nuh 71:1-28, 11:25-49; Ibrahim 6:74-83,
  14:35-41; Musa 20:9-98, 28:3-46; Isa 19:16-36, 3:45-59; Muhammad ﷺ 33:40, 48:29; phase 10 added
  Creation 7:54, 41:9-12 and Idris 19:56-57, 21:85-86, each checked against the alquran.cloud API
  for the named word in the cited verse) were chosen by Claude and need a scholar's check.
- **Shith** is not named in the Qur'an: his step has `basis: tradition`, no Qur'an references, and
  cites Ibn Kathīr's Qaṣaṣ al-Anbiyāʾ (OpenITI `0774IbnKathir.QisasAnbiya`, whose text has the
  section on Adam's bequest to Shith). Whether to show him, and with which source, is the
  reviewer's call.
- **Sacred lane order** after Nuh lists only the prophets that already had records (Ibrahim, Musa,
  Isa, Muhammad ﷺ). The other prophets named in the Qur'an (Hud, Salih, Lut, Ismail, Ishaq, Yaqub,
  Yusuf, Ayyub, Shuayb, Harun, Dhul-Kifl, Dawud, Sulayman, Ilyas, al-Yasa, Yunus, Zakariyya,
  Yahya) are not added: their relative order is partly a matter of scholarly opinion, so the
  owner or a reviewer should choose the sequence and its source first.
- **Deep-time pictures**: Wikidata P18 images, public domain, with credit (Big Bang: NASA/WMAP
  timeline; K–Pg: an artist's impression; stone tools: a satellite photo of Lake Turkana, where
  Lomekwi lies; Homo sapiens: a locator map of Jebel Irhoud). No picture for the Solar System,
  the Cambrian and the Great Oxidation Event (no P18) or the Earth's formation (its P18 is a 2025
  photo of today's Earth, not used); first life has no Wikidata item.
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

## Country view (phase 9)

- **Ruling periods** (`data/country_periods.json`) are the Cliopatria polities covering **at
  least 15% of the modern country's area** at the time (`scripts/data/country-coverage.mjs`: turf
  intersections of the rows simplified as at the coarse zoom level, lod0 5%, with the Natural
  Earth 1:50m border; each period keeps its share per row in `coverage`). This is a rule, not a
  claim about who ruled the people: a polity holding a small but populous part (a city state, a
  river valley under 15% of a large desert country) is left out, and the share is of today's
  area, so a country with much desert (Egypt, Saudi Arabia) lists fewer polities. Counts: Egypt
  42, Iraq 63, Iran 39, Saudi Arabia 19, Syria 64, Turkey 61, China 46, India 39, Italy 60,
  Mexico 10. Overlapping polities each get a period; the main one at a moment is the largest
  share now (ties: the smaller territory on the map, then the later start).
- **Modern borders** are Natural Earth 1:50m admin-0 in its default (de facto) view; disputed
  areas follow that view and are not a statement by the atlas.
- **Population** is OWID's historical estimate for the modern territory (HYDE 3.3 before 1800,
  low certainty), shown for the latest source year at or before the moment, never interpolated.
- **Language** is Wikidata P37 (official language) of the ruling polity; many historical
  polities have none there and show [NO DATA].
- **Chronicle, Key figures, lanes and Top events** keep events whose site lies inside the modern
  border, events without a site (or with a region point) when one of their polities ruled the
  country then, and people one of whose polities ruled the country in their lifetime.

## Where sources disagree (we follow the cited dataset)

| Topic                          | Cliopatria (used for polygons and country periods)            | Wikidata / literature          |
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

## Roads and places (phase 6 prerequisites)

Licences were checked at the source before import (2026-12-18):

| Dataset                                                                                           | Licence (where stated)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | What we use, and how                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Itiner-e 2024, v1.3 (Zenodo 10.5281/zenodo.17122148)                                              | CC BY 4.0 (Zenodo record)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Main roads only (`Type = Main Road`), shown 300 BCE – 300 CE, the dataset's stated period. Per-segment `Lower_Date`/`Upper_Date` are mostly unknown (9999) and mix construction with use, so they are not used. Certainty = `Segment_s` (Certain / Conjectured / Hypothetical → high / medium / low).                                                                                                                                                     |
| al-Ṯurayyā Gazetteer (github.com/althurayya)                                                      | Data: CC BY 4.0 (`DATA-LICENSE.md`); code: Apache-2.0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Route sections and toponyms, shown 800 – 1000 CE (9th–10th c.). The licence covers "route records, coordinates, … transliterations" but "does not automatically apply to source-derived material"; the data is georeferenced from G. Cornu's atlas (Brill, 1983). We use the project's own records (coordinates, names) and credit both. **Owner check:** confirm this reading is acceptable. No per-record certainty exists; routes are drawn as medium. |
| Pažout, Medieval roads of Bilād al-Šām, v1.1 (Zenodo 10.5281/zenodo.21904951; JOAD 14, 23)        | CC BY 4.0 (readme and Zenodo)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Roads and sites for Early Islamic 650–950, Middle Islamic 950–1250, Early Mamluk 1250–1350, Late Mamluk 1350–1517. Road certainty = `roadCer` (the readme's definition; the paper's Methods section words it differently). Site certainty from the period flags: any "yes" → high, "possible" → low, else medium. Reprojected from EPSG:3395.                                                                                                             |
| Pleiades GIS export                                                                               | CC BY 3.0 (pleiades.stoa.org/downloads)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Settlements (`settlement`, `urban`, `polis`, `fortified-settlement`) with dated locations; years = earliest `year_after_which` to latest `year_before_which` of the place's locations; certainty from `association_certainty` and `location_precision`. At world zoom only 300 places plus `urban`/`polis` show, ranked by how many Pleiades connections point to them (a display priority, not a claim of size).                                         |
| Reba, Reitsma & Seto, Historical Urban Population 3700 BC – AD 2000, v1.00 (doi:10.7927/H4ZG6QBX) | **Terms recorded, not a named licence.** NASA's Earthdata catalogue (via search; the page returned 403 to us) describes it as "openly shared, without restriction, in accordance with the EOSDIS Data Use and Citation Guidance". data.nasa.gov lists "License not specified". The SEDAC site refused connections. Required citation: Reba, M. L., F. Reitsma, and K. C. Seto. 2018. Historical Urban Population: 3700 BC – AD 2000. Version 1.00. Palisades, NY: NASA SEDAC. https://doi.org/10.7927/H4ZG6QBX. Paper: Scientific Data 3:160034 (doi:10.1038/sdata.2016.34). | Not imported yet (the owner will put the file in `data/raw/sedac/`). The importer refuses until the `Certainty` codes are mapped from the dataset's own documentation.                                                                                                                                                                                                                                                                                    |

**al-Ṯurayyā is behind a data flag.** `ENABLE_ALTHURAYYA` is on in development and off in production builds until the maintainers confirm, in writing, that public reuse is allowed (`docs/launch-checklist.md`). While it is off, the app neither loads nor credits the dataset.

**SEDAC:** as of 2026-12-18, `data/raw/sedac/` does not exist yet. City markers stay unsized until the file and its documentation arrive. The next steps are to map the reliability codes, import, and size markers by population.

## Earliest civilizations (2026-12-30, `data/early_cultures.json`)

Cultures and states as sequences per region, plus early settlements. Every date is quoted from the
source in the record's `evidence` (exact text). Coordinates are Wikidata P625 of the site's item
(UNESCO's for Caral). Arabic names are unreviewed (Wikidata labels where they exist, otherwise
written by Claude).

Sources used: CDLI periods (Mesopotamia, Elam), Encyclopaedia Iranica "Elam i" (Elam), UCL Digital
Egypt (Egypt chronology table; Kerma), UNESCO World Heritage pages (Mehrgarh tentative list, Caral,
Minoan Palatial Centres, Ebla tentative list, Yin Xu, Göbekli Tepe, Jericho, Çatalhöyük, Ahwar for
Eridu), Harappa.com, Shady Solis et al. 2001 (Science), Inomata et al. 2020 (Nature), Zhang et al.
2021 (PLOS ONE, Yangshao 7000–5000 BP), Zhang & Zhang 2025 (Frontiers in Microbiology, Longshan
2500–1900 BC), Columbia's Asia for Educators (Shang start), EBSCO Research Starters "Ubaid Culture in
Mesopotamia" (Descartes 2022; Ubaid), Harrigan 2012 (AramcoWorld, "Discovery at al-Magar"), Reuters
on Gulf News 2011 ("Saudi Arabia discovers 9,000-year-old civilisation"; al-Magar's announcer).

Owner-chosen sources (2026-12-30): EBSCO read; Encyclopaedia Iranica (403) and Britannica (refuses
automated fetches) skipped for Ubaid; Radiocarbon "14C Dating of the Erlitou Site" (Zhang et al.
2021, doi:10.1017/rdc.2021.72) read, but its abstract gives no dates and the full text is paywalled;
AramcoWorld read. Second round (owner, 2026-12-30): Gulf News read; arXiv:2006.04674 (Khalisi 2020,
"The Solar Eclipse of the Xia Dynasty: A Review") read, see Erlitou.

Not added, because no source that could be read gave a date (never guessed):

- **Ubaid** is shown 6500–6200 BCE (start range) to 3800 BCE (certainty low; owner's choice): EBSCO
  gives about 6500 BCE in its overview and c. 6200 BCE in its date line. Schema: `valid.start` = the
  earliest start, `valid.start_latest` = the latest; the lane draws that stretch striped. Its five
  phases (Ubaid 0–4) are one band: the source dates only Ubaid 1 (about 5500 BCE).
- **Early Uruk** phases (c. 3800–3500 BCE): CDLI starts at Uruk V (3500 BCE); the gap stays. The
  Met's timeline essays answer 429 to scripts (not worked around). Candidate: Carter & Philip
  (eds.), _Beyond the Ubaid_ (ISAC, SAOC 63).
- **Erlitou** (link to the Xia disputed): the Radiocarbon review the owner chose discusses the
  dating (and the Xia/Shang debate) but gives no range in its abstract; the full text is paywalled.
  Antiquity 2007's abstract gives none either; Wikidata's 2000–1500 BCE is unreferenced. The owner
  then proposed arXiv:2006.04674 (sec. 2.3: "One sample has a tree-ring-corrected age of 1900 ±70
  BCE"). Not added: that sample is from excavations "at a site Yangcheng in Honan", not said to be
  Erlitou, and the paper goes on "the affiliation of the archaeological samples remains unclear"; it
  gives no Erlitou range or end date. Waiting for the owner's decision.
- **al-Magar** is shown 7250–6590 BCE (certainty low) from AramcoWorld (Harrigan 2012): one
  radiocarbon result on organic traces found with some objects, "provisionally dated to about 7000
  bce"; the horse-domestication claim "remains to be proven". The note says it was announced by the
  Saudi antiquities authority (the owner's wording). AramcoWorld does not name the announcer; Reuters
  (Gulf News, 24 Aug 2011) does: "Ali Al Ghabban, Vice-President of Antiquities and Museums at the
  Saudi Commission for Tourism and Antiquities", at a news conference in Jeddah. Its "9,000 years
  ago" is the announcement's claim; the dates shown stay AramcoWorld's radiocarbon range. No map point: the
  article names no exact place and Wikidata has no coordinates (Q20399406). Region `arabia`.
- **Mature / Late Harappan** split (c. 2600–1900 / 1900–1300 BCE): the source read gives one range
  for Harappa (2600–1700 BCE); shown as one band.
- **Minoan sub-phases** (Protopalatial, Neopalatial, Knossos c. 1450 BCE) and a start c. 3100 BCE:
  UNESCO gives 2800–1100 BCE for the civilization and 1900–1100 BCE for the palaces; shown as two bands.
- **Badarian from c. 5500 BCE**: UCL gives 4400–4000 BCE; that is what is shown.
- **Maya from c. 2000/1500 BCE**: Inomata et al. 2020 start villages and pottery with the Middle
  Preclassic (1000 BCE); the lane starts there.
- **Ebla**: the UNESCO tentative list gives only millennia (mid-3rd to first half of the 2nd), so the
  band (2500–1500 BCE) is certainty low.
- **Early Kerma**: UCL says only "about 2100 BC"; the band fills 2200–2000 BCE between Pre-Kerma and
  Middle Kerma (low).
- **Eridu**: UNESCO dates Uruk, Ur and Eridu together (4th–3rd millennium BCE); Eridu's older levels
  are not dated in a source read (low).
- **Areas**: no sourced outlines for these cultures, so the map shows points at their sites; Akkad,
  the Early Dynastic periods, Badari, Maadi, Yangshao and Longshan have no point (no sourced site
  position, or the capital is unlocated).

## Civilizations overview (2026-12-31, `data/civilizations_overview.json`)

51 records in six continent rows, plus the early cultures and states (`data/early_cultures.json`)
before them. Every date quotes the body text of its source (Encyclopaedia Britannica articles,
read on 2026-12-31; Clarkson et al. 2017 for Aboriginal Australians). Arabic names and summaries
are unreviewed (`ar_reviewed: false`). All records are drafts by an agent.

**Dates that differ from the owner's starting points, and why**

- Achaemenid Empire: 559–330 BCE, not 550 (Britannica: "Achaemenid Empire, (559–330 bce)").
- Phoenicia: 15th century BCE (the Amarna Letters) to 64 BCE ("in 64 bce was incorporated into
  the Roman province of Syria"), not 1500–332; low certainty.
- Ottoman Empire: about 1300 (Britannica: founded "about 1300"), not 1299; medium.
- Rome: ends in the 5th century CE (Britannica: "the final eclipse of the Empire of the West in
  the 5th century ad"), stored as 401–500, not 476.
- Inca Empire: ends 1532 ("at the time of the Spanish conquest in 1532"), not 1533.

**Stored as ranges, where the source gives a century or two dates**

Gupta (start 301–333, end 534–566), Qing (end 1911–1912), Mongol Empire and Yuan (start
1206–1271), Goryeo (start 918–935), Ayyubid (end 1250–1260), Kush (end 301–400), Viking Age (end
1001–1100), Khmer (start 801–900), Ghana (601–700 to 1201–1300, low), Songhai, Great Zimbabwe,
Tiwanaku (start 200 BCE–200 CE, low), Tonga (start 901–1000). Korean Three Kingdoms: low, the
founding dates are legendary (Britannica).

**Not added (no readable source or no quote in the body text)**

- Britannica answered 403 (unreadable, not retried): Song dynasty, Mali, the Renaissance,
  Mississippian culture, Māori, Babylonia, Ptolemaic Egypt. So Mesopotamia to 539 BCE, Egypt to
  30 BCE, Song, Mali and the Māori have no record yet.
- No date in the body text: Kofun Japan, Aksum's end, Ancient Greece (classical), Russia /
  Russian Empire, Teotihuacan (only its apogee c. 500), the Maya to 1697, Polynesian voyaging,
  the end of the Tuʻi Tonga line (1865), al-Andalus 756–1031, the Abbasids in Cairo 1261–1517.
- UNESCO's World Heritage pages disallow AI agents in robots.txt; the Met Museum answered 429.
  Neither was used.
- Xia: Britannica calls it "quasi-legendary"; it is a note on the Shang, not a band.

## Seed anchors: Wikidata matches (2027-01-01)

The 326 rows of `data/raw/events_seed_anchors.csv` (344 anchors: a few rows name two events), matched to
Wikidata one request at a time, at most 1 a second, Retry-After obeyed, every answer cached in
`data/cache/wikidata-anchors.json`:

1. `scripts/data/match-anchors.mjs`: label search, then full-text search, then a search on the shortened title.
2. `scripts/data/pick-anchors.mjs` (no network): **122 clear** matches (one candidate dated near the anchor,
   sharing half its name words, not a disambiguation or Wikimedia page), each read on review; 3 wrong ones rejected
   (`data/cache/anchor-rejects.json`).
3. For the other 222, a suggested English Wikipedia article per anchor (`data/cache/anchor-enwiki-titles.json`),
   resolved to its Wikidata item through Wikipedia's page properties (redirects followed) by
   `scripts/data/resolve-anchor-titles.mjs`. Runner-ups were looked up the same way
   (`data/cache/anchor-runnerup-titles.json`), never written from memory: seven first written from memory were checked
   this way and six were wrong.
4. Each suggestion marked **confident** (the item is the event, work, site, polity or period, or the person for a
   birth or death, with dates that fit), **check** (a person, a place or a broader item standing in for the event, or
   dates that do not fit) or **none**, with a reason (`data/cache/anchor-suggestions.json`).

**173 confident** (copied to `data/cache/anchor-picks.json`), **48 check** (below, waiting for
the owner), **1 none** (no Wikidata item; still included if it can be sourced, without the sitelinks vote).
Picks in `anchor-picks.json` win over the rule; a list is a row naming two events.

### Check: owner to confirm or replace

- **5000 BCE · Ubaid temple building at Eridu** [dev]: [Q210065](https://www.wikidata.org/wiki/Q210065) Eridu (53 sitelinks). The site, not the temple building; Wikidata dates it 4900 BCE.
- **3500 BCE · Earliest wheeled vehicles appear** [dev]: [Q446](https://www.wikidata.org/wiki/Q446) wheel (182 sitelinks). The wheel as an object, not its first use.
- **3300 BCE · Early Harappan towns in the Indus valley** [dev]: [Q42534](https://www.wikidata.org/wiki/Q42534) Indus Valley Civilization (121 sitelinks). The whole civilization, not its early phase.
- **1792 BCE · Hammurabi becomes king of Babylon**: [Q36359](https://www.wikidata.org/wiki/Q36359) Hammurabi (127 sitelinks). The person; no item for his accession.
- **1500 BCE · Ibrahim (AS) and his family (traditional range)** [R]: [Q1768161](https://www.wikidata.org/wiki/Q1768161) Abraham in Islām (57 sitelinks). The figure in Islam (religious; stays a draft).
- **1250 BCE · Musa (AS) and the Exodus (traditional range)** [R]: [Q1990155](https://www.wikidata.org/wiki/Q1990155) Moses in Islam (46 sitelinks). The figure in Islam, not the Exodus (religious). Runner-up: [Q1233823](https://www.wikidata.org/wiki/Q1233823) Crossing the Red Sea (22 sitelinks).
- **1000 BCE · Dawud (AS) rules in Jerusalem (traditional)** [R]: [Q1257863](https://www.wikidata.org/wiki/Q1257863) David in Islam (38 sitelinks). The figure in Islam (religious; stays a draft).
- **970 BCE · Sulayman (AS) and the Temple (traditional)** [R]: [Q1768167](https://www.wikidata.org/wiki/Q1768167) Solomon in Islam (34 sitelinks). The figure in Islam (religious); not the Temple.
- **879 BCE · Ashurnasirpal II builds Nimrud**: [Q237614](https://www.wikidata.org/wiki/Q237614) Nimrud (61 sitelinks). The city; Ashurnasirpal rebuilt it, Wikidata dates it from 1300 BCE.
- **522 BCE · Darius I becomes king**: [Q44387](https://www.wikidata.org/wiki/Q44387) Darius I (113 sitelinks). The person; no item for his accession.
- **508 BCE · Cleisthenes' reforms in Athens**: [Q207634](https://www.wikidata.org/wiki/Q207634) Cleisthenes (61 sitelinks). The person; no item for the reforms.
- **331 BCE · Alexandria founded**: [Q1244206](https://www.wikidata.org/wiki/Q1244206) Ancient Alexandria (6 sitelinks). The ancient city (from the first search; no dates on it). Runner-up: [Q2595730](https://www.wikidata.org/wiki/Q2595730) history of Alexandria (8 sitelinks).
- **268 BCE · Ashoka becomes emperor**: [Q8589](https://www.wikidata.org/wiki/Q8589) Ashoka (181 sitelinks). The person; no item for his accession.
- **240 BCE · Eratosthenes measures the Earth**: [Q43182](https://www.wikidata.org/wiki/Q43182) Eratosthenes (112 sitelinks). The person; no item for the measurement.
- **138 BCE · Zhang Qian's mission opens the Silk Road**: [Q197276](https://www.wikidata.org/wiki/Q197276) Zhang Qian (41 sitelinks). The person; no item for the mission.
- **27 BCE · Augustus becomes emperor**: [Q1405](https://www.wikidata.org/wiki/Q1405) Augustus (248 sitelinks). The person; no item for the title of 27 BCE.
- **100 CE · Kingdom of Aksum rises**: [Q139377](https://www.wikidata.org/wiki/Q139377) Kingdom of Aksum (77 sitelinks). The kingdom; Wikidata dates it from 400 BCE.
- **105 CE · Cai Lun improves papermaking**: [Q229235](https://www.wikidata.org/wiki/Q229235) Cai Lun (74 sitelinks). The person; no item for the invention.
- **117 CE · Roman Empire at its greatest extent**: [Q2277](https://www.wikidata.org/wiki/Q2277) Roman Empire (210 sitelinks). The empire, not its extent in 117.
- **127 CE · Kanishka rules the Kushan Empire**: [Q312544](https://www.wikidata.org/wiki/Q312544) Kanishka (52 sitelinks). The person; no item for his reign.
- **250 CE · Classic Maya period begins**: [Q28567](https://www.wikidata.org/wiki/Q28567) Maya civilization (142 sitelinks). The whole civilization, not the Classic period.
- **330 CE · Aksum adopts Christianity**: [Q379898](https://www.wikidata.org/wiki/Q379898) Ezana of Axum (38 sitelinks). The king, not the conversion.
- **508 CE · Clovis and the Frankish kingdom**: [Q82339](https://www.wikidata.org/wiki/Q82339) Clovis I (91 sitelinks). The person; no item for 508.
- **527 CE · Justinian becomes emperor**: [Q41866](https://www.wikidata.org/wiki/Q41866) Justinian I (120 sitelinks). The person; no item for his accession.
- **531 CE · Khosrow I becomes shah**: [Q207381](https://www.wikidata.org/wiki/Q207381) Khosrow I (65 sitelinks). The person; no item for his accession.
- **552 CE · Buddhism reaches Japan**: [Q736311](https://www.wikidata.org/wiki/Q736311) Buddhism in Japan (47 sitelinks). Buddhism in Japan as a topic, not its arrival in 552.
- **589 CE · Sui reunify China**: [Q7405](https://www.wikidata.org/wiki/Q7405) Sui dynasty (82 sitelinks). The dynasty (from 581), not the reunification of 589.
- **590 CE · Gregory the Great becomes pope**: [Q42827](https://www.wikidata.org/wiki/Q42827) Gregory I (113 sitelinks). The person; no item for his election.
- **629 CE · Xuanzang's journey to India**: [Q42063](https://www.wikidata.org/wiki/Q42063) Xuanzang (78 sitelinks). The person; no item for the journey. Runner-up: [Q1146069](https://www.wikidata.org/wiki/Q1146069) Record of the Western Regions (18 sitelinks).
- **632 CE · death of the Prophet (PBUH)** [R]: [Q9458](https://www.wikidata.org/wiki/Q9458) Muhammad (293 sitelinks). Wikipedia's "Death of Muhammad" leads to the person; no item for the death.
- **780 CE · Borobudur begun**: [Q42798](https://www.wikidata.org/wiki/Q42798) Borobudur (104 sitelinks). The temple; Wikidata dates it 800, not 780.
- **794 CE · Paper mill in Baghdad**: [Q1811550](https://www.wikidata.org/wiki/Q1811550) history of paper (17 sitelinks). The history of paper as a topic; no item for the mill.
- **800 CE · Charlemagne crowned emperor**: [Q3044](https://www.wikidata.org/wiki/Q3044) Charlemagne (191 sitelinks). "Coronation of Charlemagne" leads to the person; no item for the coronation.
- **868 CE · Diamond Sutra printed**: [Q494235](https://www.wikidata.org/wiki/Q494235) Diamond Sutra (54 sitelinks). The sutra as a text, dated 868 on Wikidata; the printed copy may be meant.
- **945 CE · Buyids take Baghdad**: [Q273874](https://www.wikidata.org/wiki/Q273874) Buyid dynasty (52 sitelinks). The dynasty (from 934), not the taking of Baghdad in 945.
- **1000 CE · Norse reach Vinland**: [Q192823](https://www.wikidata.org/wiki/Q192823) Vinland (53 sitelinks). Vinland the place, not the voyages. Runner-up: [Q582948](https://www.wikidata.org/wiki/Q582948) Norse colonization of North America (26 sitelinks).
- **1055 CE · Seljuks enter Baghdad**: [Q144565](https://www.wikidata.org/wiki/Q144565) Tughril I (55 sitelinks). Tughril the person; no item for 1055. Runner-up: [Q3708094](https://www.wikidata.org/wiki/Q3708094) Seljuk Empire (82 sitelinks).
- **1206 CE · Genghis Khan**: [Q12557](https://www.wikidata.org/wiki/Q12557) Mongol Empire (145 sitelinks). The Mongol Empire (from 1206) for an anchor that names the man. Runner-up: [Q720](https://www.wikidata.org/wiki/Q720) Genghis Khan (213 sitelinks).
- **1324 CE · Mansa Musa's pilgrimage**: [Q309333](https://www.wikidata.org/wiki/Q309333) Mansa Musa (86 sitelinks). The person; no item for the pilgrimage.
- **1325 CE · Ibn Battuta's travels begin**: [Q7331](https://www.wikidata.org/wiki/Q7331) Ibn Battuta (169 sitelinks). The person; the Rihla is the account of the travels.
- **1450 CE · Gutenberg's printing press**: [Q144334](https://www.wikidata.org/wiki/Q144334) printing press (80 sitelinks). The printing press in general. Runner-up: [Q124274986](https://www.wikidata.org/wiki/Q124274986) Gutenberg's press (2 sitelinks).
- **1492 CE · Fall of Granada**: [Q1552718](https://www.wikidata.org/wiki/Q1552718) Granada War (34 sitelinks). The whole Granada War (1482–1492); "Fall of Granada" leads there.
- **1556 CE · Akbar becomes Mughal emperor**: [Q8597](https://www.wikidata.org/wiki/Q8597) Akbar (170 sitelinks). The person; no item for his accession.
- **1644 CE · Qing dynasty takes Beijing**: [Q3427966](https://www.wikidata.org/wiki/Q3427966) transition from Ming to Qing (23 sitelinks). The whole Ming–Qing transition (1616–1683).
- **1805 CE · Muhammad Ali rules Egypt**: [Q182781](https://www.wikidata.org/wiki/Q182781) Muhammad Ali (74 sitelinks). The person; no item for his rule from 1805.
- **1994 CE · End of apartheid in South Africa**: [Q957012](https://www.wikidata.org/wiki/Q957012) 1994 South African general election (25 sitelinks). The 1994 election, not the end of apartheid as a process. Runner-up: [Q3346991](https://www.wikidata.org/wiki/Q3346991) negotiations to end apartheid in South Africa (9 sitelinks).
- **2007 CE · Smartphone era begins**: [Q621427](https://www.wikidata.org/wiki/Q621427) iPhone (54 sitelinks). The first iPhone, standing for the smartphone era.
- **2022 CE · generative AI goes mainstream** [S]: [Q117246174](https://www.wikidata.org/wiki/Q117246174) generative artificial intelligence (76 sitelinks). Generative AI as a topic, not 2022.

### None

- **600 BCE · First coins minted in Lydia**: no Wikidata item for Lydian coinage (tried "Lydian coinage", "Lydian Lion").

### Confident (in `anchor-picks.json`)

- 5000 BCE · Rice farming at Hemudu (Yangtze) [dev]: [Q948642](https://www.wikidata.org/wiki/Q948642) Hemudu culture (22 sitelinks). The culture itself (Wikidata gives no dates).
- 4500 BCE · Megalithic monuments of Carnac (Brittany) [dev]: [Q833850](https://www.wikidata.org/wiki/Q833850) Carnac stones (37 sitelinks). The monuments themselves.
- 4000 BCE · Uruk period begins: first cities in Sumer [dev]: [Q731494](https://www.wikidata.org/wiki/Q731494) Uruk period (40 sitelinks). The period; starts 4000 BCE.
- 3300 BCE · Otzi the Iceman dies in the Alps: [Q171291](https://www.wikidata.org/wiki/Q171291) Ötzi (69 sitelinks). The mummy; dated 3275–3230 BCE.
- 3100 BCE · Unification of Egypt (Narmer): [Q187979](https://www.wikidata.org/wiki/Q187979) Early Dynastic Period of Egypt (60 sitelinks). The period that unification begins; starts 3100 BCE.
- 3000 BCE · Stonehenge first phase: [Q39671](https://www.wikidata.org/wiki/Q39671) Stonehenge (137 sitelinks). The monument; first phase 3000 BCE.
- 3000 BCE · Caral-Supe cities in Peru [dev]: [Q153836](https://www.wikidata.org/wiki/Q153836) Caral–Supe civilization (41 sitelinks). The civilization itself.
- 2900 BCE · Early Dynastic Sumerian city-states [dev]: [Q716742](https://www.wikidata.org/wiki/Q716742) Early Dynastic period (27 sitelinks). The period; 2900–2350 BCE.
- 2600 BCE · Mohenjo-daro and Harappa flourish [dev]: [Q5725](https://www.wikidata.org/wiki/Q5725) Mohenjo-daro (99 sitelinks), [Q185562](https://www.wikidata.org/wiki/Q185562) Harappa (77 sitelinks). The two cities, one item each.
- 2600 BCE · Royal Cemetery of Ur: [Q1796355](https://www.wikidata.org/wiki/Q1796355) Royal Cemetery at Ur (16 sitelinks). The cemetery itself.
- 2334 BCE · Sargon of Akkad founds the first empire: [Q4461035](https://www.wikidata.org/wiki/Q4461035) Akkadian Empire (91 sitelinks). The empire; inception 2334 BCE.
- 2100 BCE · Ziggurat of Ur (Ur-Nammu) and Ur III state: [Q202927](https://www.wikidata.org/wiki/Q202927) Ziggurat of Ur (43 sitelinks), [Q723587](https://www.wikidata.org/wiki/Q723587) Third Dynasty of Ur (49 sitelinks). The ziggurat and the dynasty, one item each.
- 2100 BCE · Earliest Gilgamesh poems written: [Q8272](https://www.wikidata.org/wiki/Q8272) Epic of Gilgamesh (137 sitelinks). The epic itself.
- 1900 BCE · Minoan palaces at Knossos: [Q173527](https://www.wikidata.org/wiki/Q173527) Knossos (72 sitelinks). The palace site.
- 1754 BCE · Code of Hammurabi: [Q93304](https://www.wikidata.org/wiki/Q93304) Code of Hammurabi (100 sitelinks). The code itself.
- 1650 BCE · Hyksos rule in Lower Egypt: [Q728479](https://www.wikidata.org/wiki/Q728479) Fifteenth Dynasty of Egypt (44 sitelinks). The Hyksos dynasty; 1650–1550 BCE.
- 1600 BCE · Shang dynasty founded: [Q128938](https://www.wikidata.org/wiki/Q128938) Shang dynasty (93 sitelinks). The dynasty; inception 1600 BCE.
- 1550 BCE · New Kingdom of Egypt begins: [Q180568](https://www.wikidata.org/wiki/Q180568) Egyptian Empire (74 sitelinks). The period; starts 1550 BCE.
- 1323 BCE · Tutankhamun dies: [Q12154](https://www.wikidata.org/wiki/Q12154) Tutankhamun (114 sitelinks). The person; Wikidata death 1324 BCE.
- 1200 BCE · Olmec centre at San Lorenzo: [Q772613](https://www.wikidata.org/wiki/Q772613) San Lorenzo Tenochtitlán (20 sitelinks). The site itself.
- 1046 BCE · Zhou conquer the Shang: [Q1273506](https://www.wikidata.org/wiki/Q1273506) Battle of Muye (26 sitelinks). The battle that ended the Shang; 1046 BCE.
- 776 BCE · First Olympic Games: [Q188468](https://www.wikidata.org/wiki/Q188468) ancient Olympic Games (69 sitelinks). The ancient Games; start 776 BCE.
- 771 BCE · Zhou move east: Spring and Autumn period: [Q185047](https://www.wikidata.org/wiki/Q185047) Spring and Autumn period (68 sitelinks). The period; starts 771 BCE.
- 750 BCE · Homeric epics composed: [Q8275](https://www.wikidata.org/wiki/Q8275) Iliad (184 sitelinks), [Q35160](https://www.wikidata.org/wiki/Q35160) Odyssey (160 sitelinks). The Iliad and the Odyssey, one item each.
- 722 BCE · Assyria conquers Samaria: [Q3625264](https://www.wikidata.org/wiki/Q3625264) Assyrian captivity (14 sitelinks). The deportation after the fall of Samaria.
- 650 BCE · Library of Ashurbanipal at Nineveh: [Q856544](https://www.wikidata.org/wiki/Q856544) Library of Ashurbanipal (51 sitelinks). The library itself.
- 621 BCE · Draco's law code in Athens: [Q16980440](https://www.wikidata.org/wiki/Q16980440) Draconian constitution (13 sitelinks). The code; 621 BCE.
- 587 BCE · Nebuchadnezzar destroys Jerusalem: [Q1290590](https://www.wikidata.org/wiki/Q1290590) Siege of Jerusalem (25 sitelinks). The siege; 589–587 BCE.
- 551 BCE · Confucius born: [Q4604](https://www.wikidata.org/wiki/Q4604) Confucius (316 sitelinks). The person; Wikidata birth 552/551 BCE.
- 550 BCE · Cyrus founds the Achaemenid Empire: [Q389688](https://www.wikidata.org/wiki/Q389688) Achaemenid Empire (114 sitelinks). The empire; inception 550 BCE.
- 539 BCE · Cyrus takes Babylon: [Q28169617](https://www.wikidata.org/wiki/Q28169617) Fall of Babylon (21 sitelinks). The fall of Babylon; 539 BCE.
- 518 BCE · Persepolis begun: [Q129072](https://www.wikidata.org/wiki/Q129072) Persepolis (104 sitelinks). The city; Wikidata 510 BCE.
- 509 BCE · Roman Republic founded: [Q17167](https://www.wikidata.org/wiki/Q17167) Roman Republic (125 sitelinks). The republic; inception 509 BCE.
- 500 BCE · Life of the Buddha (dates debated): [Q9441](https://www.wikidata.org/wiki/Q9441) The Buddha (280 sitelinks). The person; the anchor is his life.
- 490 BCE · Battle of Marathon: [Q31900](https://www.wikidata.org/wiki/Q31900) Battle of Marathon (76 sitelinks). The battle; 490 BCE.
- 480 BCE · Thermopylae and Salamis: [Q131969](https://www.wikidata.org/wiki/Q131969) Battle of Thermopylae (83 sitelinks), [Q178850](https://www.wikidata.org/wiki/Q178850) Battle of Salamis (67 sitelinks). The two battles, one item each.
- 475 BCE · Warring States period begins: [Q185063](https://www.wikidata.org/wiki/Q185063) Warring States period (74 sitelinks). The period; starts 476 BCE.
- 447 BCE · Parthenon built: [Q10288](https://www.wikidata.org/wiki/Q10288) Parthenon (140 sitelinks). The temple itself.
- 431 BCE · Peloponnesian War begins: [Q33745](https://www.wikidata.org/wiki/Q33745) Peloponnesian War (82 sitelinks). The war; 431–404 BCE.
- 430 BCE · Herodotus' Histories: [Q746583](https://www.wikidata.org/wiki/Q746583) Histories (58 sitelinks). The work; c. 440 BCE.
- 399 BCE · Socrates executed: [Q3110066](https://www.wikidata.org/wiki/Q3110066) trial of Socrates (18 sitelinks). The trial; 399 BCE.
- 387 BCE · Plato founds the Academy: [Q193093](https://www.wikidata.org/wiki/Q193093) Platonic Academy (69 sitelinks). The Academy; inception 387 BCE.
- 323 BCE · Alexander dies in Babylon: [Q5247391](https://www.wikidata.org/wiki/Q5247391) death of Alexander the Great (13 sitelinks). The death itself; 323 BCE.
- 321 BCE · Chandragupta founds the Maurya Empire: [Q62943](https://www.wikidata.org/wiki/Q62943) Maurya empire (96 sitelinks). The empire; inception 322 BCE.
- 221 BCE · Qin unifies China: [Q2986801](https://www.wikidata.org/wiki/Q2986801) Qin's Wars of Unification (20 sitelinks). The wars of unification; end 221 BCE.
- 218 BCE · Hannibal crosses the Alps: [Q1337302](https://www.wikidata.org/wiki/Q1337302) Hannibal's crossing of the Alps (18 sitelinks). The crossing; 218 BCE.
- 210 BCE · Qin Shi Huang dies: Terracotta Army: [Q47672](https://www.wikidata.org/wiki/Q47672) Terracotta Army (93 sitelinks). The Terracotta Army.
- 202 BCE · Han dynasty founded: [Q7209](https://www.wikidata.org/wiki/Q7209) Han dynasty (134 sitelinks). The dynasty; from 206/202 BCE.
- 196 BCE · Rosetta Stone decree: [Q7368696](https://www.wikidata.org/wiki/Q7368696) Rosetta Stone decree (7 sitelinks). The decree itself.
- 146 BCE · Rome destroys Carthage and Corinth: [Q6334](https://www.wikidata.org/wiki/Q6334) Third Punic War (62 sitelinks), [Q587983](https://www.wikidata.org/wiki/Q587983) Battle of Corinth (25 sitelinks). The Third Punic War and the Battle of Corinth, one item each.
- 133 BCE · Gracchi reforms in Rome: [Q1541018](https://www.wikidata.org/wiki/Q1541018) Gracchian reforms (6 sitelinks). The Gracchan reforms themselves (first search).
- 73 BCE · Spartacus revolt: [Q194378](https://www.wikidata.org/wiki/Q194378) Third Servile War (55 sitelinks). The Third Servile War; 73–71 BCE.
- 63 BCE · Pompey takes Jerusalem: [Q3566991](https://www.wikidata.org/wiki/Q3566991) Siege of Jerusalem (18 sitelinks). The siege; 63 BCE.
- 49 BCE · Caesar crosses the Rubicon: [Q25238182](https://www.wikidata.org/wiki/Q25238182) crossing the Rubicon (24 sitelinks). The crossing; 49 BCE.
- 30 BCE · Cleopatra dies: [Q30315441](https://www.wikidata.org/wiki/Q30315441) death of Cleopatra (17 sitelinks). Her death; 30 BCE.
- 30 BCE · Rome annexes Egypt: [Q202311](https://www.wikidata.org/wiki/Q202311) Roman Egypt (59 sitelinks). Roman Egypt; from 30 BCE.
- 5 BCE · Birth of Isa (AS) (c. 6-4 BCE) [R]: [Q51628](https://www.wikidata.org/wiki/Q51628) Nativity of Jesus (74 sitelinks). The Nativity (religious; stays a draft).
- 70 CE · Romans destroy the Temple in Jerusalem: [Q844886](https://www.wikidata.org/wiki/Q844886) Siege of Jerusalem (41 sitelinks). The siege; 70 CE.
- 79 CE · Vesuvius buries Pompeii: [Q2411998](https://www.wikidata.org/wiki/Q2411998) eruption of Mount Vesuvius in 79 (38 sitelinks). The eruption; 79 CE.
- 122 CE · Hadrian's Wall begun: [Q57357](https://www.wikidata.org/wiki/Q57357) Hadrian's Wall (83 sitelinks). The wall; 122 CE.
- 150 CE · Ptolemy's Almagest: [Q155952](https://www.wikidata.org/wiki/Q155952) Almagest (63 sitelinks). The work; c. 148 CE.
- 260 CE · Shapur I captures Emperor Valerian: [Q1165502](https://www.wikidata.org/wiki/Q1165502) Battle of Edessa (35 sitelinks). The battle; 260 CE.
- 272 CE · Aurelian defeats Zenobia of Palmyra: [Q2530973](https://www.wikidata.org/wiki/Q2530973) Battle of Emesa (12 sitelinks). The battle; 272 CE.
- 313 CE · Edict of Milan: [Q180764](https://www.wikidata.org/wiki/Q180764) Edict of Milan (70 sitelinks). The edict; 313 CE.
- 325 CE · Council of Nicaea: [Q133331](https://www.wikidata.org/wiki/Q133331) First Council of Nicaea (85 sitelinks). The council; 325 CE.
- 330 CE · Constantinople founded: [Q16869](https://www.wikidata.org/wiki/Q16869) Constantinople (130 sitelinks). The city; inception 330 CE.
- 380 CE · Christianity made Rome's state religion: [Q1257878](https://www.wikidata.org/wiki/Q1257878) Edict of Thessalonica (37 sitelinks). The edict; 380 CE.
- 395 CE · Roman Empire divided: [Q42834](https://www.wikidata.org/wiki/Q42834) Western Roman Empire (98 sitelinks). The Western Roman Empire; from 395.
- 410 CE · Visigoths sack Rome: [Q1463845](https://www.wikidata.org/wiki/Q1463845) 410 sack of Rome (39 sitelinks). The sack; 410.
- 426 CE · Augustine's City of God: [Q212318](https://www.wikidata.org/wiki/Q212318) The City of God (48 sitelinks). The work itself.
- 451 CE · Battle of the Catalaunian Plains: [Q139808](https://www.wikidata.org/wiki/Q139808) Battle of the Maureaco Fields (59 sitelinks). The battle; 451.
- 476 CE · End of the Western Roman Empire: [Q608613](https://www.wikidata.org/wiki/Q608613) fall of the western Roman Empire (60 sitelinks). The fall; 476.
- 499 CE · Aryabhata's astronomy: [Q3518429](https://www.wikidata.org/wiki/Q3518429) Āryabhaṭīya (20 sitelinks). The treatise itself.
- 570 CE · Birth of the Prophet Muhammad (PBUH) / Year of the Elephant [R]: [Q1265281](https://www.wikidata.org/wiki/Q1265281) Year of the Elephant (36 sitelinks). The Year of the Elephant; 570 (religious; stays a draft).
- 610 CE · First revelation to the Prophet (PBUH) [R]: [Q4115424](https://www.wikidata.org/wiki/Q4115424) Muhammad's first revelation (21 sitelinks). The first revelation; 610 (religious).
- 618 CE · Tang dynasty founded: [Q9683](https://www.wikidata.org/wiki/Q9683) Tang dynasty (129 sitelinks). The dynasty; inception 618.
- 622 CE · Hijra to Medina [R]: [Q131482](https://www.wikidata.org/wiki/Q131482) Hijra (93 sitelinks). The Hijra; 622 (religious).
- 632 CE · Farewell Pilgrimage [R]: [Q3352027](https://www.wikidata.org/wiki/Q3352027) The Farewell Pilgrimage (30 sitelinks). The pilgrimage itself (religious).
- 636 CE · Battle of Yarmouk: [Q194226](https://www.wikidata.org/wiki/Q194226) Battle of Yarmouk (61 sitelinks). The battle; 636.
- 638 CE · Jerusalem enters Muslim rule: [Q815154](https://www.wikidata.org/wiki/Q815154) Siege of Jerusalem (32 sitelinks). The siege that ended with the surrender; 636–637.
- 650 CE · Qur'an compiled in one codex under Uthman [R]: [Q24577654](https://www.wikidata.org/wiki/Q24577654) Uthman's Quran (13 sitelinks). Uthman's Qur'an, the codex itself (religious).
- 651 CE · End of the Sasanian Empire: [Q83891](https://www.wikidata.org/wiki/Q83891) Sasanian Empire (108 sitelinks). The empire; dissolved 651.
- 711 CE · Muslim conquest of al-Andalus begins: [Q1455917](https://www.wikidata.org/wiki/Q1455917) Umayyad conquest of Hispania (47 sitelinks). The conquest; 711–726.
- 756 CE · Umayyad emirate of Cordoba: [Q1337854](https://www.wikidata.org/wiki/Q1337854) Emirate of Córdoba (59 sitelinks). The emirate; 756–929.
- 762 CE · Baghdad founded: [Q1191316](https://www.wikidata.org/wiki/Q1191316) Round city of Baghdad (35 sitelinks). The Round City; founded 762.
- 793 CE · Viking raid on Lindisfarne: [Q133850450](https://www.wikidata.org/wiki/Q133850450) Sack of Lindisfarne (4 sitelinks). The raid; 793.
- 820 CE · Al-Khwarizmi's algebra: [Q8369](https://www.wikidata.org/wiki/Q8369) Al-Jabr (28 sitelinks). The treatise; c. 820.
- 846 CE · Al-Bukhari completes his Sahih [R]: [Q1023470](https://www.wikidata.org/wiki/Q1023470) Sahih al-Bukhari (68 sitelinks). The collection itself (religious; Wikidata dates it 900).
- 859 CE · Al-Qarawiyyin founded in Fez: [Q378014](https://www.wikidata.org/wiki/Q378014) University of al-Qarawiyyin (68 sitelinks). The university; 859.
- 871 CE · Alfred the Great: [Q83476](https://www.wikidata.org/wiki/Q83476) Alfred the Great (102 sitelinks). The king himself.
- 882 CE · Kievan Rus' founded: [Q1108445](https://www.wikidata.org/wiki/Q1108445) Kievan Rus' (98 sitelinks). The state; inception 882.
- 950 CE · Tu'i Tonga dynasty: [Q842390](https://www.wikidata.org/wiki/Q842390) Tuʻi Tonga Empire (30 sitelinks). The Tuʻi Tonga state; from 951.
- 960 CE · Song dynasty founded: [Q7462](https://www.wikidata.org/wiki/Q7462) Song dynasty (99 sitelinks). The dynasty; inception 960.
- 962 CE · Otto I crowned Holy Roman Emperor: [Q12548](https://www.wikidata.org/wiki/Q12548) Holy Roman Empire (182 sitelinks). The empire; Wikidata starts it in 962, the coronation.
- 972 CE · Al-Azhar opens: [Q312342](https://www.wikidata.org/wiki/Q312342) al-Azhar Mosque (41 sitelinks). The mosque; 971.
- 985 CE · Norse settle Greenland: [Q16488964](https://www.wikidata.org/wiki/Q16488964) Norse settlements in Greenland (11 sitelinks). The Norse settlements in Greenland.
- 988 CE · Baptism of Kievan Rus': [Q573211](https://www.wikidata.org/wiki/Q573211) Christianization of Kievan Rus' (35 sitelinks). The Christianization; 988.
- 1010 CE · Ferdowsi completes the Shahnameh: [Q8279](https://www.wikidata.org/wiki/Q8279) Shahnameh (132 sitelinks). The epic; 1010.
- 1025 CE · Ibn Sina's Canon of Medicine: [Q466060](https://www.wikidata.org/wiki/Q466060) Canon of Medicine (47 sitelinks). The work; 1025.
- 1025 CE · Chola expedition to Srivijaya: [Q16957926](https://www.wikidata.org/wiki/Q16957926) Chola invasion of Srivijaya (12 sitelinks). The invasion; 1025.
- 1086 CE · Almoravids win at Sagrajas: [Q392538](https://www.wikidata.org/wiki/Q392538) Battle of Sagrajas (45 sitelinks). The battle; 1086.
- 1099 CE · Crusaders take Jerusalem: [Q456993](https://www.wikidata.org/wiki/Q456993) Siege of Jerusalem (49 sitelinks). The siege; 1099.
- 1100 CE · Great Zimbabwe and Cahokia rise: [Q209217](https://www.wikidata.org/wiki/Q209217) Great Zimbabwe (75 sitelinks), [Q333661](https://www.wikidata.org/wiki/Q333661) Cahokia (54 sitelinks). The two sites, one item each.
- 1111 CE · Al-Ghazali dies: [Q9546](https://www.wikidata.org/wiki/Q9546) Al-Ghazali (150 sitelinks). The person; Wikidata death 1111.
- 1113 CE · Angkor Wat begun: [Q43473](https://www.wikidata.org/wiki/Q43473) Angkor Wat (140 sitelinks). The temple.
- 1144 CE · Zengi takes Edessa: [Q2083368](https://www.wikidata.org/wiki/Q2083368) Siege of Edessa (25 sitelinks). The siege; 1144.
- 1154 CE · Al-Idrisi's world map: [Q1089336](https://www.wikidata.org/wiki/Q1089336) Tabula Rogeriana (36 sitelinks). The Tabula Rogeriana; 1154.
- 1171 CE · Saladin ends the Fatimid Caliphate: [Q160307](https://www.wikidata.org/wiki/Q160307) Fatimid Caliphate (83 sitelinks). The Fatimid Caliphate; Wikidata ends it in 1171.
- 1187 CE · Saladin retakes Jerusalem: [Q815161](https://www.wikidata.org/wiki/Q815161) Conquest of Jerusalem (44 sitelinks). The conquest; 1187.
- 1192 CE · Battle of Tarain: [Q2890128](https://www.wikidata.org/wiki/Q2890128) Second Battle of Tarain (16 sitelinks). The second battle; 1192.
- 1198 CE · Ibn Rushd dies: [Q39837](https://www.wikidata.org/wiki/Q39837) Averroes (132 sitelinks). The person; Wikidata death 1198.
- 1204 CE · Fourth Crusade sacks Constantinople: [Q1750892](https://www.wikidata.org/wiki/Q1750892) Siege of Constantinople (38 sitelinks). The siege; 1204.
- 1235 CE · Sundiata founds the Mali Empire: [Q184536](https://www.wikidata.org/wiki/Q184536) Mali Empire (105 sitelinks). The empire; inception 1235.
- 1258 CE · Mongols sack Baghdad: [Q369560](https://www.wikidata.org/wiki/Q369560) Siege of Baghdad (56 sitelinks). The siege; 1258.
- 1265 CE · Aquinas' Summa Theologica: [Q653871](https://www.wikidata.org/wiki/Q653871) Summa Theologica (39 sitelinks). The work itself.
- 1271 CE · Kublai Khan's Yuan dynasty: [Q7313](https://www.wikidata.org/wiki/Q7313) Yuan dynasty (105 sitelinks). The dynasty; inception 1271.
- 1271 CE · Marco Polo travels: [Q654562](https://www.wikidata.org/wiki/Q654562) The Travels of Marco Polo (39 sitelinks). The book of the travels.
- 1273 CE · Rumi dies: [Q43347](https://www.wikidata.org/wiki/Q43347) Rumi (161 sitelinks). The person; Wikidata death 1273.
- 1291 CE · Fall of Acre: [Q325985](https://www.wikidata.org/wiki/Q325985) Siege of Acre (36 sitelinks). The siege; 1291.
- 1299 CE · Ottoman state founded: [Q12560](https://www.wikidata.org/wiki/Q12560) Ottoman Empire (214 sitelinks). The state; inception 1299.
- 1320 CE · Dante's Divine Comedy: [Q40185](https://www.wikidata.org/wiki/Q40185) The Divine Comedy (132 sitelinks). The poem; 1320.
- 1325 CE · Tenochtitlan founded: [Q13695](https://www.wikidata.org/wiki/Q13695) Tenochtitlan (89 sitelinks). The city; founded 1325.
- 1368 CE · Ming dynasty founded: [Q9903](https://www.wikidata.org/wiki/Q9903) Ming dynasty (139 sitelinks). The dynasty; inception 1368.
- 1377 CE · Ibn Khaldun's Muqaddimah: [Q1259616](https://www.wikidata.org/wiki/Q1259616) Muqaddimah (41 sitelinks). The work itself.
- 1438 CE · Pachacuti builds the Inca Empire: [Q28573](https://www.wikidata.org/wiki/Q28573) Inca Empire (137 sitelinks). The empire; inception 1438.
- 1464 CE · Sunni Ali builds the Songhai Empire: [Q202687](https://www.wikidata.org/wiki/Q202687) Songhai Empire (64 sitelinks). The empire; inception 1464.
- 1492 CE · Columbus reaches the Americas: [Q18578423](https://www.wikidata.org/wiki/Q18578423) voyages by Christopher Columbus (23 sitelinks). The voyages; from 1492.
- 1498 CE · Vasco da Gama reaches India: [Q951383](https://www.wikidata.org/wiki/Q951383) The Portuguese discovery of the sea route to India (13 sitelinks). The discovery of the sea route; 1498.
- 1517 CE · Ottomans take Egypt: [Q4338038](https://www.wikidata.org/wiki/Q4338038) Ottoman–Mamluk War of 1516–17 (28 sitelinks). The war; 1516–1517.
- 1519 CE · Magellan-Elcano circumnavigation begins: [Q1225170](https://www.wikidata.org/wiki/Q1225170) Magellan-Elcano expedition (36 sitelinks). The expedition; 1519–1522.
- 1526 CE · Battles of Panipat and Mohacs: [Q605321](https://www.wikidata.org/wiki/Q605321) Battle of Panipat (47 sitelinks), [Q178510](https://www.wikidata.org/wiki/Q178510) Battle of Mohács (68 sitelinks). The two battles, one item each.
- 1533 CE · Fall of the Inca Empire: [Q636771](https://www.wikidata.org/wiki/Q636771) Spanish conquest of the Inca Empire (33 sitelinks). The conquest; 1532–1572.
- 1543 CE · Copernicus' On the Revolutions: [Q845981](https://www.wikidata.org/wiki/Q845981) De revolutionibus orbium coelestium (39 sitelinks). The book; 1543.
- 1557 CE · Suleymaniye Mosque (Sinan): [Q178643](https://www.wikidata.org/wiki/Q178643) Süleymaniye Mosque (69 sitelinks). The mosque.
- 1607 CE · Jamestown founded: [Q323813](https://www.wikidata.org/wiki/Q323813) Jamestown (61 sitelinks). The settlement; 1607.
- 1610 CE · Galileo's telescope discoveries: [Q1457297](https://www.wikidata.org/wiki/Q1457297) Sidereus Nuncius (27 sitelinks). Sidereus Nuncius; 1610.
- 1632 CE · Taj Mahal begun: [Q9141](https://www.wikidata.org/wiki/Q9141) Taj Mahal (188 sitelinks). The mausoleum; 1631.
- 1683 CE · Siege of Vienna: [Q200855](https://www.wikidata.org/wiki/Q200855) Battle of Vienna (65 sitelinks). The Battle of Vienna; 1683.
- 1687 CE · Newton's Principia: [Q205921](https://www.wikidata.org/wiki/Q205921) Philosophiæ Naturalis Principia Mathematica (80 sitelinks). The book; 1687.
- 1697 CE · Last Maya kingdom (Nojpeten) falls: [Q7573336](https://www.wikidata.org/wiki/Q7573336) Spanish conquest of Petén metides (11 sitelinks). The conquest of Petén; to 1697.
- 1739 CE · Nader Shah sacks Delhi: [Q6957844](https://www.wikidata.org/wiki/Q6957844) Nadir Shah's invasion of India (19 sitelinks). The invasion; 1738–1740.
- 1744 CE · Diriyah alliance (first Saudi state) [S]: [Q146871](https://www.wikidata.org/wiki/Q146871) First Saudi State (35 sitelinks). The First Saudi State; from 1744.
- 1751 CE · Diderot's Encyclopedie: [Q447](https://www.wikidata.org/wiki/Q447) Encyclopédie (66 sitelinks). The Encyclopédie; from 1751.
- 1756 CE · Seven Years' War: [Q33143](https://www.wikidata.org/wiki/Q33143) Seven Years' War (98 sitelinks). The war; 1756–1763.
- 1769 CE · Watt's steam engine: [Q3099902](https://www.wikidata.org/wiki/Q3099902) Watt steam engine (14 sitelinks). The engine itself (Wikidata 1776).
- 1770 CE · Cook reaches eastern Australia: [Q3178839](https://www.wikidata.org/wiki/Q3178839) first voyage of James Cook (17 sitelinks). Cook's first voyage; 1768–1771.
- 1776 CE · Smith's Wealth of Nations: [Q233562](https://www.wikidata.org/wiki/Q233562) The Wealth of Nations (66 sitelinks). The book; 1776.
- 1788 CE · First Fleet: British colony at Sydney: [Q1419429](https://www.wikidata.org/wiki/Q1419429) First Fleet (34 sitelinks). The First Fleet.
- 1798 CE · Napoleon invades Egypt: [Q253684](https://www.wikidata.org/wiki/Q253684) French invasion of Egypt and Syria (47 sitelinks). The campaign; 1798–1801.
- 1834 CE · Slavery abolished in the British Empire: [Q487420](https://www.wikidata.org/wiki/Q487420) Slavery Abolition Act 1833 (29 sitelinks). The Act; passed 1833, in force 1834.
- 1839 CE · Opium War: [Q191282](https://www.wikidata.org/wiki/Q191282) First Opium War (78 sitelinks). The First Opium War; 1839–1842.
- 1848 CE · Revolutions of 1848: [Q3588](https://www.wikidata.org/wiki/Q3588) European Revolutions of 1848 (73 sitelinks). The revolutions; 1848–1849.
- 1857 CE · Indian Rebellion: [Q129864](https://www.wikidata.org/wiki/Q129864) Indian Mutiny of 1857 (82 sitelinks). The rebellion; 1857–1858.
- 1859 CE · Darwin's On the Origin of Species: [Q20124](https://www.wikidata.org/wiki/Q20124) On the Origin of Species (86 sitelinks). The book; 1859.
- 1861 CE · Italian unification: [Q51122](https://www.wikidata.org/wiki/Q51122) Unification of Italy (85 sitelinks). The unification; to 1871.
- 1869 CE · Suez Canal opens: [Q899](https://www.wikidata.org/wiki/Q899) Suez Canal (177 sitelinks). The canal itself.
- 1876 CE · Telephone invented: [Q13443401](https://www.wikidata.org/wiki/Q13443401) invention of telephone (9 sitelinks). The invention of the telephone.
- 1901 CE · Federation of Australia: [Q3310872](https://www.wikidata.org/wiki/Q3310872) Federation of Australia (21 sitelinks). The federation itself.
- 1903 CE · First powered flight: [Q688605](https://www.wikidata.org/wiki/Q688605) Flyer I (44 sitelinks). The Wright Flyer; 1903.
- 1914 CE · World War I begins: [Q361](https://www.wikidata.org/wiki/Q361) World War I (270 sitelinks). The war; 1914–1918.
- 1932 CE · Kingdom of Saudi Arabia proclaimed: [Q251600](https://www.wikidata.org/wiki/Q251600) Unification of Saudi Arabia (22 sitelinks). The unification; to 1932.
- 1939 CE · World War II begins: [Q362](https://www.wikidata.org/wiki/Q362) World War II (296 sitelinks). The war; 1939–1945.
- 1945 CE · United Nations founded: [Q1065](https://www.wikidata.org/wiki/Q1065) United Nations (339 sitelinks). The organization; 1945.
- 1948 CE · Creation of Israel and the Nakba [S]: [Q223732](https://www.wikidata.org/wiki/Q223732) Declaration of the Establishment of the State of Israel (54 sitelinks), [Q3266633](https://www.wikidata.org/wiki/Q3266633) Nakba (57 sitelinks). The declaration and the Nakba, one item each (sensitive).
- 1957 CE · Sputnik launched: [Q80811](https://www.wikidata.org/wiki/Q80811) Sputnik 1 (94 sitelinks). The satellite.
- 1960 CE · Year of Africa: 17 countries independent: [Q387647](https://www.wikidata.org/wiki/Q387647) Year of Africa (18 sitelinks). The Year of Africa; 1960.
- 1969 CE · Moon landing: [Q43653](https://www.wikidata.org/wiki/Q43653) Apollo 11 (111 sitelinks). Apollo 11.
- 1973 CE · Oil crisis: [Q316817](https://www.wikidata.org/wiki/Q316817) 1973 oil crisis (62 sitelinks). The 1973 oil crisis.
- 1991 CE · Soviet Union dissolves: [Q5167679](https://www.wikidata.org/wiki/Q5167679) dissolution of the Soviet Union (90 sitelinks). The dissolution; 1991.
- 1991 CE · World Wide Web: [Q466](https://www.wikidata.org/wiki/Q466) World Wide Web (159 sitelinks). The Web itself.
- 2003 CE · Human Genome Project completed [S]: [Q192446](https://www.wikidata.org/wiki/Q192446) Human Genome Project (53 sitelinks). The project; 1990–2003.
- 2008 CE · Global financial crisis: [Q896666](https://www.wikidata.org/wiki/Q896666) 2007–2008 financial crisis (81 sitelinks). The 2007–2008 financial crisis.
- 2022 CE · Russian invasion of Ukraine [S]: [Q110999040](https://www.wikidata.org/wiki/Q110999040) full-scale Russo-Ukrainian war (178 sitelinks). The full-scale invasion; 2022.

## Century events, batch 1: 601–1300 CE (2027-01-01, `data/seed/events/0601-1300.json`)

- **What is in**: the 86 seed anchors of these centuries (76 new records, 11 existing ones given the batch's metadata) and 14 older events of the 7th century given topics and regions; 101 ranked events. Non-anchor events (the ranking's other candidates) are not added yet, so every century is below its maximum of 70.
- **Sources**: each record quotes English Wikipedia (the revision in the locator) and, for Islamic-world events, Ibn al-Athīr's _al-Kāmil_, al-Ṭabarī's _Tārīkh_ or Ibn Kathīr's _al-Bidāya_ (OpenITI, CC BY-NC-SA 4.0, printed volume:page). Britannica answered 403 to one automated request and was not asked again; no Oxford, Cambridge or UNESCO page was used in this batch. The "Western source" share in the batch report therefore means English Wikipedia.
- **Dates not as in the seed list, or not in a quote**: Uthmanic codex (the source says late 24 – early 25 AH, about 645, not 650); Borobudur (c. 780 to c. 824, "loosely", low certainty); the Baghdad paper mill of 794 (no source: recorded as paper replacing parchment in Baghdad's administration in the 8th century); Nizamiyya of Baghdad (building began 1065; 1067 is its opening); Norse Greenland (after 986, not 985); Kievan Rus' (882 is Wikidata's inception; the article gives Oleg's reign 879–912); Tale of Genji (early 11th century; 1010 is Wikidata's); Great Zimbabwe (construction began in the 11th century: a span 1001–1100).
- **Balance**: the 7th century has 26 of 32 events in West Asia (the rule is ≤ 40% per region), because most of its events are the seed anchors and the existing early-Islamic records. Adding ranked non-anchor events from other regions is the fix; not done yet.
- **Sensitive**: the Battle of Karbala and the First Fitna group (assassinations of Uthman and Ali, the Camel, Siffin) are marked `sensitive`. Karbala is a draft (hidden until approved); its two sources are Wikipedia and Ibn al-Athīr, both Sunni or secular: a Shia account (e.g. al-Mufīd's _Irshād_ on OpenITI) is not quoted yet.
- **No place yet**: 20 of the new events (dynasties, works, deaths) have no point; Wikidata gives none on the item itself, and places are only taken from the item's own P625 in this batch.
