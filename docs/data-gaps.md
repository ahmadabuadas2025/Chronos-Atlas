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

## Seed anchors: Wikidata matches for the owner to pick (2027-01-01)

The 326 rows of `data/raw/events_seed_anchors.csv` (344 anchors: a few rows name two events) were
matched to Wikidata by `scripts/data/match-anchors.mjs`: label search, then a full-text search and a
search on the shortened title for anchors the first found nothing for. One request at a time, at
most 1 a second, Retry-After obeyed; every answer cached in `data/cache/wikidata-anchors.json`.

`scripts/data/pick-anchors.mjs` (no network) calls a match **clear** only when exactly one of the top
3 candidates is dated near the anchor's year (±300 years before 1000 BCE, ±100 to 1 BCE, ±30 to
1000 CE, ±15 to 1500, ±5 after), shares at least half of its name words with the title, and is not a
disambiguation or Wikimedia page; of several such, only one named exactly as asked. **122 are clear**
(`data/cache/anchor-matches.json`, every one read on review; three automatic matches were rejected and
are below, with the reason, in `data/cache/anchor-rejects.json`). The other **222 are listed here,
not guessed**.

How to answer: for each anchor, the candidate number or QID, another QID, or "none". Picks go in
`data/cache/anchor-picks.json` (`"<year>|<title>": "Q…"` or `null`) and win over the rule. An anchor
with no Wikidata item is still included if it can be sourced; it only loses the sitelinks vote.

### With candidates (109)

#### 50th century BCE

- **5000 BCE · Rice farming at Hemudu (Yangtze)** (China) [dev].
  1. [Q130772064](https://www.wikidata.org/wiki/Q130772064) Pollen evidence to interpret the history of rice farming at the Hemudu site on the Ningshao coast, eastern China: scientific article published in 2016 · 0 sitelinks · no dates

#### 31st century BCE

- **3100 BCE · Unification of Egypt (Narmer)** (Egypt).
  1. [Q136913886](https://www.wikidata.org/wiki/Q136913886) Unification of Egypt and Sudan: political idea · 2 sitelinks · no dates

#### 26th century BCE

- **2600 BCE · Royal Cemetery of Ur** (Mesopotamia).
  1. [Q60027747](https://www.wikidata.org/wiki/Q60027747) PG 1237, Royal Cemetery of Ur: Patterns in Death: scientific article published on 20 September 2011 · 0 sitelinks · no dates
  2. [Q60026688](https://www.wikidata.org/wiki/Q60026688) Of Priestesses, Princes and Poor Relations: The Dead in the Royal Cemetery of Ur: scientific article published in October 1991 · 0 sitelinks · no dates
  3. [Q1796355](https://www.wikidata.org/wiki/Q1796355) Royal Cemetery at Ur: archaeological place in the current province of Dhi Qar, in southern Iraq · 16 sitelinks · 3000 BCE, 500 BCE

#### 18th century BCE

- **1792 BCE · Hammurabi becomes king of Babylon** (Mesopotamia).
  1. [Q36359](https://www.wikidata.org/wiki/Q36359) Hammurabi: sixth king of Babylon (r. 1792–1750 BCE) · 127 sitelinks · no dates
  2. [Q371867](https://www.wikidata.org/wiki/Q371867) 7207 Hammurabi: asteroid · 21 sitelinks · no dates
  3. [Q142972217](https://www.wikidata.org/wiki/Q142972217) Hammurabi: episode of Taken · 0 sitelinks · no dates
- **1754 BCE · Code of Hammurabi** (Mesopotamia).
  1. [Q93304](https://www.wikidata.org/wiki/Q93304) Code of Hammurabi: Babylonian code of law or conduct · 100 sitelinks · no dates

#### 16th century BCE

- **1600 BCE · Shang dynasty founded** (China).
  1. [Q118936984](https://www.wikidata.org/wiki/Q118936984) Research on Lives of Two Shang Yu Play Authors in Ming Dynasty Found in Genealogies: — · 0 sitelinks · no dates
  2. [Q118486259](https://www.wikidata.org/wiki/Q118486259) Reconsideration of the Dating of the Founding of China’s Xia and Shang Dynasties: — · 0 sitelinks · no dates
- **1550 BCE · New Kingdom of Egypt begins** (Egypt).
  1. [Q180568](https://www.wikidata.org/wiki/Q180568) Egyptian Empire: period from 1570 to 1069 BC in Egypt · 74 sitelinks · 1550 BCE, 1070 BCE

#### 13th century BCE

- **1250 BCE · Musa (AS) and the Exodus (traditional range)** (Egypt/Sinai) [R].
  1. [Q9190](https://www.wikidata.org/wiki/Q9190) Exodus: second book of the Bible · 153 sitelinks · no dates
  2. [Q1195680](https://www.wikidata.org/wiki/Q1195680) Eliezer: in the Book of Exodus, the second son of Moses · 9 sitelinks · no dates
  3. [Q1233823](https://www.wikidata.org/wiki/Q1233823) Crossing the Red Sea: episode in Exodus in which the Israelites led by Moses successfully evade the pursuing Egyptians · 22 sitelinks · no dates

#### 11th century BCE

- **1046 BCE · Zhou conquer the Shang** (China).
  1. [Q120697744](https://www.wikidata.org/wiki/Q120697744) On the First Enfeoffment of Cai State and Its Enfeoffed Year──While referring to the Year of Shang Dynasty being conquered by the king Wuwang in Zhou dynasty: — · 0 sitelinks · no dates

#### 7th century BCE

- **621 BCE · Draco's law code in Athens** (Europe).
  1. [Q922203](https://www.wikidata.org/wiki/Q922203) code of law: integrated piece of legislation that aims to exhaustively cover an area of law · 49 sitelinks · no dates
  2. [Q2759584](https://www.wikidata.org/wiki/Q2759584) The Law Code of Vinodol: oldest law texts · 18 sitelinks · no dates
  3. [Q1078151](https://www.wikidata.org/wiki/Q1078151) Gortyn code: ancient Greek legal code and inscription in Gortyn · 25 sitelinks · 450 BCE

#### 6th century BCE

- **551 BCE · Confucius born** (China).
  1. [Q840352](https://www.wikidata.org/wiki/Q840352) Ran Qiu: Leading disciple of Confucius (born 522 BC) · 9 sitelinks · no dates
  2. [Q857146](https://www.wikidata.org/wiki/Q857146) Ran Geng: a prominent disciple of Confucius (born 544 BC) · 9 sitelinks · no dates
  3. [Q11091584](https://www.wikidata.org/wiki/Q11091584) Zeng Dian: Disciple of Confucius (born 546 BC) · 3 sitelinks · no dates
- **509 BCE · Roman Republic founded** (Europe).
  1. [Q55899609](https://www.wikidata.org/wiki/Q55899609) Roman Population, Territory, Tribe, City, and Army Size from the Republic's Founding to the Veientane War, 509 B.C.-400 B.C: scholarly article · 0 sitelinks · no dates
- **508 BCE · Cleisthenes' reforms in Athens** (Europe).
  1. [Q207634](https://www.wikidata.org/wiki/Q207634) Cleisthenes: late 6th century Athenian politician and reformer · 61 sitelinks · no dates

#### 5th century BCE

- **500 BCE · Life of the Buddha (dates debated)** (South Asia).
  1. [Q2280431](https://www.wikidata.org/wiki/Q2280431) Buddhacharita: Sanskrit Buddhist epic describing the life of the Buddha · 25 sitelinks · no dates
  2. [Q28808951](https://www.wikidata.org/wiki/Q28808951) Life of the Buddha: Tibetan painting in the Rubin Museum of Art · 0 sitelinks · 1350 CE
  3. [Q65434167](https://www.wikidata.org/wiki/Q65434167) life of Gautama Buddha: — · 1 sitelinks · no dates
- **490 BCE · Battle of Marathon** (Europe).
  1. [Q31900](https://www.wikidata.org/wiki/Q31900) Battle of Marathon: 490 BCE battle in the Greco-Persian wars · 76 sitelinks · 490 BCE
  2. [Q12877559](https://www.wikidata.org/wiki/Q12877559) Battle of Marathon: painting by Polygnotus of Thasos · 1 sitelinks · 450 BCE
  3. [Q111911292](https://www.wikidata.org/wiki/Q111911292) Battle of Marathon 1824 CE: 1824 battle in Greek war of independence · 2 sitelinks · 1824 CE
- **447 BCE · Parthenon built** (Europe).
  1. [Q111632444](https://www.wikidata.org/wiki/Q111632444) Parthenon mosque: Ottoman mosque built inside the Parthenon of Athens · 8 sitelinks · 1454 CE
  2. [Q84254570](https://www.wikidata.org/wiki/Q84254570) Parthenon TS: ship built in 2016 · 0 sitelinks · no dates
  3. [Q122709335](https://www.wikidata.org/wiki/Q122709335) Parthenon: ship built in 1974 · 0 sitelinks · no dates
- **431 BCE · Peloponnesian War begins** (Europe).
  1. [Q58546129](https://www.wikidata.org/wiki/Q58546129) A Review of “Song of Wrath: The Peloponnesian War Begins”: article · 0 sitelinks · no dates
- **430 BCE · Herodotus' Histories** (Europe).
  1. [Q128937906](https://www.wikidata.org/wiki/Q128937906) Herodotus’ Histories as Travel Writing and Geographical Description: scholarly article · 0 sitelinks · no dates

#### 4th century BCE

- **331 BCE · Alexandria founded** (West Asia/Egypt).
  1. [Q2280882](https://www.wikidata.org/wiki/Q2280882) Alexandria Eschate: city founded by Alexander the Great, at the south-western end of the Fergana Valley (modern Tajikistan) in August 329 BCE · 22 sitelinks · no dates
  2. [Q1244206](https://www.wikidata.org/wiki/Q1244206) Ancient Alexandria: ancient coastal city in Egypt founded by Alexander the Great · 6 sitelinks · no dates
  3. [Q11904922](https://www.wikidata.org/wiki/Q11904922) Alexandria in Orietai: one of the seventy-plus cities founded or renamed by Alexander the Great · 6 sitelinks · no dates
- **323 BCE · Alexander dies in Babylon** (Mesopotamia).
  1. [Q47424263](https://www.wikidata.org/wiki/Q47424263) —: theatrical production of Schauspielhaus Zurich during the season 1953-1954 · 0 sitelinks · no dates

#### 3rd century BCE

- **268 BCE · Ashoka becomes emperor** (South Asia).
  1. [Q85060](https://www.wikidata.org/wiki/Q85060) Ashoka: non-profit organization · 16 sitelinks · 1980 CE
  2. [Q8589](https://www.wikidata.org/wiki/Q8589) Ashoka: Mauryan emperor from 268 to 232 BCE · 181 sitelinks · no dates
  3. [Q1196605](https://www.wikidata.org/wiki/Q1196605) Ashoka Chakra: India's highest peacetime military decoration · 20 sitelinks · 1952 CE
- **221 BCE · Qin unifies China** (China).
  1. [Q3110592](https://www.wikidata.org/wiki/Q3110592) written Chinese language: overview of writing varieties of Chinese, unified in Qin dynasty · 21 sitelinks · 221 BCE
  2. [Q7192](https://www.wikidata.org/wiki/Q7192) Qin Shi Huang: first emperor of Qin Dynasty · 201 sitelinks · no dates
  3. [Q34354322](https://www.wikidata.org/wiki/Q34354322) Development of a unified web-based national HIV/AIDS information system in China: scientific article published on December 1, 2010 · 0 sitelinks · no dates
- **218 BCE · Hannibal crosses the Alps** (Europe).
  1. [Q56053290](https://www.wikidata.org/wiki/Q56053290) Hannibal crosses the Alps. By Cecil Torr, M.A. Cambridge: at the University Press, 1924. pp. viii + 40. 2s. 6d. net: — · 0 sitelinks · no dates
  2. [Q56086713](https://www.wikidata.org/wiki/Q56086713) Hannibal Crosses the Alps. By Cecil Torr, M.A. Second edition with a Counter-blast against Critics. Cambridge: at the University Press, 1925. Pp. viii + 64. 3s. 6d. net: — · 0 sitelinks · no dates
- **202 BCE · Han dynasty founded** (China).
  1. [Q7210](https://www.wikidata.org/wiki/Q7210) Emperor Gaozu of Han: founding emperor of the Han dynasty (256–195 BC) · 72 sitelinks · no dates
  2. [Q7250](https://www.wikidata.org/wiki/Q7250) Wang Mang: Han dynasty official and founding Emperor of the Xin Dynasty (c.45 BC-23 AD) · 51 sitelinks · no dates
  3. [Q708360](https://www.wikidata.org/wiki/Q708360) Liu Yin: Chinese general who founded and ruled the Southern Han Kingdom during China's 10th-century Five Dynasties and Ten Kingdoms Period · 7 sitelinks · no dates

#### 2nd century BCE

- **196 BCE · Rosetta Stone decree** (Egypt).
  1. [Q7368696](https://www.wikidata.org/wiki/Q7368696) Rosetta Stone decree: decree passed by a council of priests, inscribed on the Rosetta Stone · 7 sitelinks · no dates
- **133 BCE · Gracchi reforms in Rome** (Europe).
  1. [Q1541018](https://www.wikidata.org/wiki/Q1541018) Gracchian reforms: land reforms in Ancient Rome by, amongst others, the Gracchi in the 2nd century BCE · 6 sitelinks · no dates

#### 1st century BCE

- **73 BCE · Spartacus revolt** (Europe).
  1. [Q135831940](https://www.wikidata.org/wiki/Q135831940) 10 Dollars (Revolt of Spartacus 73-71 BC) [Num35789]: Non-circulating coins - Milled , Coloured - Liberia · 0 sitelinks · no dates
  2. [Q32094203](https://www.wikidata.org/wiki/Q32094203) Category:Victims of the revolt of Spartacus: Wikimedia category · 1 sitelinks · no dates
  3. [Q313329](https://www.wikidata.org/wiki/Q313329) Spartacist uprising: general strike and armed struggle in Berlin in Jan. 1919 in connection with the November Revolution that broke out following Germany's defeat in WW1 · 42 sitelinks · 1919 CE
- **49 BCE · Caesar crosses the Rubicon** (Europe).
  1. [Q57478136](https://www.wikidata.org/wiki/Q57478136) Caesar's Decision to cross the Rubicon: article · 0 sitelinks · no dates
- **30 BCE · Cleopatra dies** (Egypt).
  1. [Q635](https://www.wikidata.org/wiki/Q635) Cleopatra: Queen of Ptolemaic Kingdom of Egypt from 51 to 30 BCE · 175 sitelinks · no dates
  2. [Q1215378](https://www.wikidata.org/wiki/Q1215378) Die Perlen der Cleopatra: operetta by Oscar Straus · 3 sitelinks · no dates
  3. [Q3200538](https://www.wikidata.org/wiki/Q3200538) Cleopatra: 1970 Japanese anime film · 15 sitelinks · no dates
- **27 BCE · Augustus becomes emperor** (Europe).
  1. [Q770041](https://www.wikidata.org/wiki/Q770041) Augustus: male given name · 6 sitelinks · no dates
  2. [Q211804](https://www.wikidata.org/wiki/Q211804) Augustus: imperial rank, honorific and title · 49 sitelinks · no dates
  3. [Q37552744](https://www.wikidata.org/wiki/Q37552744) Augustus: family name · 1 sitelinks · no dates
- **5 BCE · Birth of Isa (AS) (c. 6-4 BCE)** (Levant) [R].
  1. [Q26234660](https://www.wikidata.org/wiki/Q26234660) Category:Births in Mount Isa, Queensland: Wikimedia category · 4 sitelinks · no dates
  2. [Q66363652](https://www.wikidata.org/wiki/Q66363652) biological father: man from whose sperm cell a child is born and whose DNA can be found in the child · 2 sitelinks · no dates
  3. [Q159791](https://www.wikidata.org/wiki/Q159791) Anno Domini: Western calendar era · 99 sitelinks · no dates

#### 1st century CE

- **79 CE · Vesuvius buries Pompeii** (Europe).
  1. [Q47348688](https://www.wikidata.org/wiki/Q47348688) Genetic characterization of Pompeii and Herculaneum Equidae buried by Vesuvius in 79 AD.: scientific article published in May 2004 · 0 sitelinks · no dates
- **100 CE · Kingdom of Aksum rises** (Africa).
  1. [Q139377](https://www.wikidata.org/wiki/Q139377) Kingdom of Aksum: trading nation in the area of Eritrea and Northern Ethiopia · 77 sitelinks · 400 BCE, 960 CE

#### 2nd century CE

- **150 CE · Ptolemy's Almagest** (Egypt).
  1. [Q140832812](https://www.wikidata.org/wiki/Q140832812) Ptolemy's Almagest. Ptolemy, G. J. ToomerPreceptum Canonis Ptolomei. David Pingree: scholarly article published in Isis, vol. 92, no. 1 (2001) (DOI: 10.1086/385069) · 0 sitelinks · no dates
  2. [Q141014063](https://www.wikidata.org/wiki/Q141014063) Ptolemy'S Almagest--Or Re-Creations Of Textual Communities?: scholarly article published in Science as Culture, vol. 11, no. 1 (2002) (DOI: 10.1080/09505430120115798) · 0 sitelinks · no dates

#### 4th century CE

- **313 CE · Edict of Milan** (Europe).
  1. [Q180764](https://www.wikidata.org/wiki/Q180764) Edict of Milan: legalization of Christianity in the Roman Empire, 313 · 70 sitelinks · no dates
- **325 CE · Council of Nicaea** (Anatolia).
  1. [Q232572](https://www.wikidata.org/wiki/Q232572) Council of Nicaea: Wikimedia disambiguation page · 26 sitelinks · 325 CE
- **330 CE · Constantinople founded** (Anatolia).
  1. [Q141830969](https://www.wikidata.org/wiki/Q141830969) Monastery of Dios: former monastery in Constantinople, founded by Dios of Antioch in the late 4th century · 0 sitelinks · 350 CE
  2. [Q141818724](https://www.wikidata.org/wiki/Q141818724) Monastery of Dalmatou: former monastery in Constantinople, founded by Isaac c. 382 and named after his successor Dalmatius · 0 sitelinks · 382 CE
  3. [Q178897](https://www.wikidata.org/wiki/Q178897) Latin Empire: feudal Crusader state founded by the leaders of the Fourth Crusade on lands captured from the Byzantine Empire · 80 sitelinks · 1204 CE, 1261 CE

#### 5th century CE

- **426 CE · Augustine's City of God** (North Africa).
  1. [Q113047772](https://www.wikidata.org/wiki/Q113047772) Concerning the City of God Against the Pagans: Translation of Augustine's 'City of God' published in 2003 · 0 sitelinks · no dates
  2. [Q116728072](https://www.wikidata.org/wiki/Q116728072) Spanish Translation of Saint Augustine's "City of God": manuscript at the Metropolitan Museum of Art (MET, X.430.1) · 0 sitelinks · no dates
  3. [Q139779317](https://www.wikidata.org/wiki/Q139779317) The Cambridge Companion to Augustine's City of God: Fr. David Vincent Meconi, S.J., Saint Louis University, Missouri · 0 sitelinks · no dates
- **451 CE · Battle of the Catalaunian Plains** (Europe/Anatolia).
  1. [Q2481450](https://www.wikidata.org/wiki/Q2481450) Battle of the Catalaunian Plains: Wikimedia disambiguation page · 4 sitelinks · no dates
- **499 CE · Aryabhata's astronomy** (South Asia).
  1. [Q60304118](https://www.wikidata.org/wiki/Q60304118) The Āryabhaṭīya of Āryabhaṭa, An Ancient Indian Work on Mathematics and Astronomy: scholarly article by M. J. Babb & Walter Eugene Clark published March 1931 in Journal of the American Oriental Society · 0 sitelinks · no dates

#### 6th century CE

- **527 CE · Justinian becomes emperor** (Anatolia).
  1. [Q20743259](https://www.wikidata.org/wiki/Q20743259) Justinian: male given name · 2 sitelinks · no dates
  2. [Q22097453](https://www.wikidata.org/wiki/Q22097453) Justinian: American executive (born 1978) · 1 sitelinks · no dates
  3. [Q41866](https://www.wikidata.org/wiki/Q41866) Justinian I: Eastern Roman Emperor who ruled from 527 to 565 (482-565) · 120 sitelinks · no dates
- **590 CE · Gregory the Great becomes pope** (Europe).
  1. [Q42827](https://www.wikidata.org/wiki/Q42827) Gregory I: 6th-century Roman Pope, theologian and Church Father, Catholic and Orthodox saint, 64th Bishop of Rome and Doctor of the Church · 113 sitelinks · no dates
  2. [Q19063910](https://www.wikidata.org/wiki/Q19063910) Gregory the Great (DNB00): entry in Dictionary of National Biography · 1 sitelinks · no dates
  3. [Q65207957](https://www.wikidata.org/wiki/Q65207957) Gregory the Great: — · 1 sitelinks · no dates

#### 7th century CE

- **618 CE · Tang dynasty founded** (China).
  1. [Q9700](https://www.wikidata.org/wiki/Q9700) Emperor Gaozu of Tang: Founding emperor of the Tang Dynasty (566-635) (r. 618–626) · 53 sitelinks · no dates
  2. [Q1188046](https://www.wikidata.org/wiki/Q1188046) Yan: Chinese state (756-763), founded as a rebellion against the Tang Dynasty · 16 sitelinks · 756 CE, 763 CE
  3. [Q9738](https://www.wikidata.org/wiki/Q9738) Wu Zetian: founding empress of Zhou dynasty (r. 690–705); de facto ruler of Tang dynasty from 665 to 690 · 77 sitelinks · no dates
- **622 CE · Hijra to Medina** (Arabia) [R].
  1. [Q131482](https://www.wikidata.org/wiki/Q131482) Hijra: journey of Muhammad from Mecca to Yathrib (Medina) · 93 sitelinks · 622 CE
  2. [Q234300](https://www.wikidata.org/wiki/Q234300) Medinan surah: surahs of the Quran supposed to have been revealed or composed in Medina (as opposed to Mecca), after the Hijra · 42 sitelinks · no dates
  3. [Q4086877](https://www.wikidata.org/wiki/Q4086877) Muhammad in Medina: life of the founder of Islam from the Hijra until his death · 11 sitelinks · 700 CE, 622 CE, 632 CE
- **629 CE · Xuanzang's journey to India** (Asia).
  1. [Q106865622](https://www.wikidata.org/wiki/Q106865622) Journey to India: painting by He Huaishuo [Ho Huai-shuo] · 0 sitelinks · no dates
- **632 CE · Farewell Pilgrimage** (Arabia) [R].
  1. [Q3352027](https://www.wikidata.org/wiki/Q3352027) The Farewell Pilgrimage: final and only pilgrimage in which Muhammad participated · 30 sitelinks · no dates
- **632 CE · death of the Prophet (PBUH)** (Arabia) [R].
  1. [Q130326054](https://www.wikidata.org/wiki/Q130326054) Death of Muhammad and Hasan ibn Ali: public holiday in Iran commemorating the death of the Prophet Muhammad and his grandson Ali · 0 sitelinks · no dates
  2. [Q123135152](https://www.wikidata.org/wiki/Q123135152) Italianata lanscape with the death of the prophet of Judah (1 Kings 13:24): painting attributed to Jacob de Heusch · 0 sitelinks · 1686 CE
  3. [Q122724592](https://www.wikidata.org/wiki/Q122724592) Landscape with the death of the prophet of Judah, next to his donkey and the lion (1 Kings 13:25): painting by Claes Moeyaert · 0 sitelinks · 1627 CE

#### 8th century CE

- **756 CE · Umayyad emirate of Cordoba** (Europe).
  1. [Q131299614](https://www.wikidata.org/wiki/Q131299614) Umayyad Emirate of Córdoba: — · 1 sitelinks · no dates
- **762 CE · Baghdad founded** (Mesopotamia).
  1. [Q141893371](https://www.wikidata.org/wiki/Q141893371) Al-Arabiya Library in Baghdad: Historical library and publishing house in Baghdad, founded by Nu'man al-Adhami in 1905 · 0 sitelinks · 1905 CE
  2. [Q643309](https://www.wikidata.org/wiki/Q643309) Baghdad Battery: set of three artifacts which were found together: a ceramic pot, a tube of one metal, and a rod of another · 44 sitelinks · no dates
  3. [Q108535748](https://www.wikidata.org/wiki/Q108535748) Riyad Al Kadi: author · 1 sitelinks · no dates
- **794 CE · Paper mill in Baghdad** (Mesopotamia).
  1. [Q918088](https://www.wikidata.org/wiki/Q918088) paper mill: a mill (factory) that produces paper · 26 sitelinks · no dates
  2. [Q2283886](https://www.wikidata.org/wiki/Q2283886) pulp and paper industry: industry that belongs to the secondary sector and is involved in the manufacture of paper and paperboard · 35 sitelinks · no dates
  3. [Q106506191](https://www.wikidata.org/wiki/Q106506191) research paper mill: organisation that produces and sells fraudulent research manuscripts · 7 sitelinks · no dates
- **800 CE · Charlemagne crowned emperor** (Europe).
  1. [Q142197909](https://www.wikidata.org/wiki/Q142197909) Serenissimus Augustus a Deo coronatus, magnus pacificus Imperator Romanorum gubernans Imperium: style, signature, and title of Charlemagne · 0 sitelinks · no dates

#### 9th century CE

- **820 CE · Al-Khwarizmi's algebra** (Mesopotamia).
  1. [Q141810734](https://www.wikidata.org/wiki/Q141810734) Al-Khwarizmi: Father of Algebra & the Algorithm: 2026 AI-animated historical docudrama series created and directed by Spencer Striker · 0 sitelinks · no dates
  2. [Q8369](https://www.wikidata.org/wiki/Q8369) Al-Jabr: Arabic mathematical treatise of algebra · 28 sitelinks · no dates
  3. [Q58444091](https://www.wikidata.org/wiki/Q58444091) A medieval Arabic report on algebra before al‐khwārizmi: scholarly article by David A. King published January 1988 in Al-Masaq · 0 sitelinks · no dates
- **859 CE · Al-Qarawiyyin founded in Fez** (North Africa).
  1. [Q12204282](https://www.wikidata.org/wiki/Q12204282) Al-Qarawiyyin Mosque: Mosque in Fez, Morocco · 10 sitelinks · 857 CE, 859 CE
  2. [Q25293247](https://www.wikidata.org/wiki/Q25293247) al-Qarawiyyin library: library · 0 sitelinks · 859 CE
  3. [Q378014](https://www.wikidata.org/wiki/Q378014) University of al-Qarawiyyin: university in Fez, Morocco · 68 sitelinks · 859 CE
- **868 CE · Diamond Sutra printed** (China).
  1. [Q140365546](https://www.wikidata.org/wiki/Q140365546) The Diamond Sutra: The Story of the World's Earliest Dated Printed Book. By Frances Wood and Mark Barnard. London: British Library, 2010. 112 pp. $32.50 (cloth).: scholarly article published in August 2011 · 0 sitelinks · no dates
- **871 CE · Alfred the Great** (Europe).
  1. [Q83476](https://www.wikidata.org/wiki/Q83476) Alfred the Great: king of Wessex (r. 872–901) · 102 sitelinks · no dates
  2. [Q1759282](https://www.wikidata.org/wiki/Q1759282) Alfred the Great: 1969 film by Clive Donner · 12 sitelinks · no dates
  3. [Q92731207](https://www.wikidata.org/wiki/Q92731207) Alfred the Great: fictional character from the video game Assassin's Creed Valhalla · 0 sitelinks · no dates
- **882 CE · Kievan Rus' founded** (Europe).
  1. [Q680472](https://www.wikidata.org/wiki/Q680472) Principality of Volhynia: western Kievan Rus' principality founded by the Rurik dynasty in 987 centered in the region of Volhynia in modern-day Ukraine · 24 sitelinks · 987 CE, 1452 CE

#### 10th century CE

- **960 CE · Song dynasty founded** (China).
  1. [Q7471](https://www.wikidata.org/wiki/Q7471) Emperor Taizu of Song: founding emperor of the Song Dynasty (reigned 960–976) · 43 sitelinks · no dates
  2. [Q112961307](https://www.wikidata.org/wiki/Q112961307) Fengdongyan Kiln Site: Kiln site founded in the early Northern Song Dynasty in use until the middle of the Qing Dynasty after 700-800 years. · 0 sitelinks · no dates
  3. [Q979578](https://www.wikidata.org/wiki/Q979578) Quanzhen School: school of Taoism founded by Wang Chongyang in 12th century Shandong during the Jin dynasty · 21 sitelinks · 1167 CE
- **972 CE · Al-Azhar opens** (Egypt).
  1. [Q112680272](https://www.wikidata.org/wiki/Q112680272) An open-source non-contact thermometer using low-cost electronic components: scientific article published on 06 March 2021 · 0 sitelinks · no dates
  2. [Q90658429](https://www.wikidata.org/wiki/Q90658429) Zoonotic tuberculosis—a call for an open One Health debate: scientific article published on 23 March 2020 · 0 sitelinks · no dates
- **988 CE · Baptism of Kievan Rus'** (Europe).
  1. [Q122501147](https://www.wikidata.org/wiki/Q122501147) —: — · 1 sitelinks · no dates

#### 11th century CE

- **1025 CE · Ibn Sina's Canon of Medicine** (Persia).
  1. [Q50661644](https://www.wikidata.org/wiki/Q50661644) Ibn Sina's Canon of Medicine: 11th century rules for assessing the effects of drugs: scientific article published in February 2009 · 0 sitelinks · no dates
- **1099 CE · Crusaders take Jerusalem** (Levant).
  1. [Q1053313](https://www.wikidata.org/wiki/Q1053313) Jerusalem Delivered: epic poem by the Italian poet Torquato Tasso first published in 1581; tells a mythified account of the First Crusade in which Christian knights led by Godfrey of Bouillon battle to take Jerusalem · 38 sitelinks · 1575 CE

#### 12th century CE

- **1111 CE · Al-Ghazali dies** (Persia).
  1. [Q2736005](https://www.wikidata.org/wiki/Q2736005) The Incoherence of the Philosophers: 1095 CE book by Al-Ghazali · 19 sitelinks · no dates
  2. [Q4165276](https://www.wikidata.org/wiki/Q4165276) The Revival of the Religious Sciences: Islamic theological work written by Al-Ghazali between 1095 and 1105 in four parts of ten chapters each · 21 sitelinks · no dates
  3. [Q142665632](https://www.wikidata.org/wiki/Q142665632) —: — · 0 sitelinks · no dates
- **1154 CE · Al-Idrisi's world map** (Europe).
  1. [Q653848](https://www.wikidata.org/wiki/Q653848) world map: single map of the entire surface of the Earth · 55 sitelinks · no dates
  2. [Q87581495](https://www.wikidata.org/wiki/Q87581495) 🗺: Unicode character · 2 sitelinks · no dates
  3. [Q64015461](https://www.wikidata.org/wiki/Q64015461) Tianxia Quanyu Zongtu: Chinese map(s) · 1 sitelinks · no dates
- **1192 CE · Battle of Tarain** (South Asia).
  1. [Q64624277](https://www.wikidata.org/wiki/Q64624277) Battle of Tarain: Wikimedia disambiguation page · 3 sitelinks · no dates

#### 13th century CE

- **1204 CE · Fourth Crusade sacks Constantinople** (Anatolia).
  1. [Q58349029](https://www.wikidata.org/wiki/Q58349029) The Fourth Crusade and the Sack of Constantinople: — · 0 sitelinks · no dates
- **1271 CE · Kublai Khan's Yuan dynasty** (China).
  1. [Q471765](https://www.wikidata.org/wiki/Q471765) Shangdu: former summer capital of Kublai Khan's Yuan Dynasty · 49 sitelinks · no dates
  2. [Q7523](https://www.wikidata.org/wiki/Q7523) Kublai Khan: founding emperor of the Yuan dynasty, grandson of Genghis Khan (1215–1294) · 114 sitelinks · no dates
  3. [Q28413065](https://www.wikidata.org/wiki/Q28413065) Stele of Kublai Khan occupied Yunnan: — · 3 sitelinks · no dates
- **1271 CE · Marco Polo travels** (China).
  1. [Q654562](https://www.wikidata.org/wiki/Q654562) The Travels of Marco Polo: 13th-century travelogue written down by Rustichello da Pisa from stories told by Marco Polo · 39 sitelinks · 1298 CE
  2. [Q3828512](https://www.wikidata.org/wiki/Q3828512) Animation Kikō: Marco Polo no Bōken: Japanese anime television series · 5 sitelinks · 1979 CE, 1980 CE
  3. [Q134435166](https://www.wikidata.org/wiki/Q134435166) Marco Polo's Travels (Latin version A): medieval Latin version of Marco Polo's travels · 0 sitelinks · no dates
- **1273 CE · Rumi dies** (Anatolia).
  1. [Q659567](https://www.wikidata.org/wiki/Q659567) Mevlevi Order: Sufi order founded by the followers of Rumi · 44 sitelinks · 1273 CE
  2. [Q23757](https://www.wikidata.org/wiki/Q23757) limestone: sedimentary rocks made of the chemical substance calcium carbonate · 102 sitelinks · no dates
  3. [Q8229](https://www.wikidata.org/wiki/Q8229) Latin script: writing system used to write most Western, Northern and Central European languages · 149 sitelinks · 700 BCE
- **1291 CE · Fall of Acre** (Levant).
  1. [Q57477736](https://www.wikidata.org/wiki/Q57477736) The Fall of Acre as a Spiritual Crisis: The Letters of Riccoldo of Monte Croce: — · 0 sitelinks · no dates
  2. [Q57481272](https://www.wikidata.org/wiki/Q57481272) The Rise and Fall of Acre : population and economy between 1700 and 1850: — · 0 sitelinks · no dates
  3. [Q117446403](https://www.wikidata.org/wiki/Q117446403) Crusades after Acre of 1291–1399: latter period of the Crusades · 1 sitelinks · 1291 CE, 1399 CE
- **1299 CE · Ottoman state founded** (Anatolia).
  1. [Q58507484](https://www.wikidata.org/wiki/Q58507484) A History of Palestine: From the Ottoman Conquest to the Founding of the State of Israel: scholarly article by Colin Shindler published March 2009 in Journal of Israeli History · 0 sitelinks · no dates

#### 14th century CE

- **1320 CE · Dante's Divine Comedy** (Europe).
  1. [Q18689330](https://www.wikidata.org/wiki/Q18689330) Dante´s Divine Comedy: drawing by Sandro Botticelli · 0 sitelinks · 1480 CE
  2. [Q136161902](https://www.wikidata.org/wiki/Q136161902) Dante's Divine Comedy: A Biography: book 2024 · 0 sitelinks · no dates
  3. [Q30329164](https://www.wikidata.org/wiki/Q30329164) Dante'sDivine ComedyRevisited: What Can Modern Psychoanalysts Learn from a Medieval “Psychoanalysis”?: scientific article published on January 1, 2001 · 0 sitelinks · no dates
- **1325 CE · Tenochtitlan founded** (Americas/World).
  1. [Q60754911](https://www.wikidata.org/wiki/Q60754911) Monumento de la Fundación de México-Tenochtitlan: sculpture in Mexico City, Mexico · 2 sitelinks · no dates
- **1368 CE · Ming dynasty founded** (China).
  1. [Q1087564](https://www.wikidata.org/wiki/Q1087564) Founding Emperor of Ming Dynasty: television series · 4 sitelinks · 2006 CE, 2007 CE
  2. [Q9957](https://www.wikidata.org/wiki/Q9957) Hongwu Emperor: founding emperor of China's Ming dynasty; ruled 1368–1398 · 70 sitelinks · no dates
  3. [Q139778529](https://www.wikidata.org/wiki/Q139778529) The Poyang Campaign, 1363: Inland Naval Warfare in the Founding of the Ming Dynasty: — · 0 sitelinks · no dates
- **1377 CE · Ibn Khaldun's Muqaddimah** (North Africa).
  1. [Q1259616](https://www.wikidata.org/wiki/Q1259616) Muqaddimah: book by Ibn Khaldun · 41 sitelinks · no dates
  2. [Q126189778](https://www.wikidata.org/wiki/Q126189778) THE RELATIONSHIP BETWEEN MAN AND NATURE IN IBN KHALDUN’S MUQADDIMAH: scientific article published in 2023 · 0 sitelinks · no dates
  3. [Q136031508](https://www.wikidata.org/wiki/Q136031508) Muqaddimah al-ʻallāmah Ibn Khaldūn (al-Maṭbaʻah al-adabīyah, and): Edition of a book by Ibn Khaldūn released in 1900 · 0 sitelinks · no dates

#### 15th century CE

- **1450 CE · Gutenberg's printing press** (Europe).
  1. [Q124274986](https://www.wikidata.org/wiki/Q124274986) Gutenberg's press: A printing press developed by Johannes Gutenberg · 2 sitelinks · no dates
- **1492 CE · Columbus reaches the Americas** (Europe/Americas).
  1. [Q95561522](https://www.wikidata.org/wiki/Q95561522) Who was responsible for reaching the Americas—Columbus or his ships?: Focusing on the side of liquid‐based cytology: The importance and role of the cytopathologist as opposed to the cytological method used: scientific article published on March 3, 2014 · 0 sitelinks · no dates

#### 16th century CE

- **1533 CE · Fall of the Inca Empire** (Americas).
  1. [Q125530969](https://www.wikidata.org/wiki/Q125530969) Fall of the Inca Empire and the Spanish Rule in Peru: 1530-1780.: journal article from 'The Hispanic American Historical Review' published in 1933 · 0 sitelinks · no dates
- **1543 CE · Copernicus' On the Revolutions** (Europe).
  1. [Q140924619](https://www.wikidata.org/wiki/Q140924619) Book Review: Copernicus Facsimile: The Manuscript of Nicholas Copernicus' “On the Revolutions”: Facsimile: scholarly article published in History of Science, vol. 11, no. 4 (1973) (DOI: 10.1177/007327537301100407) · 0 sitelinks · no dates
  2. [Q140833117](https://www.wikidata.org/wiki/Q140833117) Science et astrologie au XVIe siècle. Oronce Fine et son horloge planétaire, 22 Novembre-22 Décembre. Catalogue. Madeleine BoyComplete Works. Volume I: The Manuscript of Nicholas Copernicus' "On the Revolutions" Facsimile. Nicholas Copernicus , Pawel: scholarly article published in Isis, vol. 66, no. 1 (1975) (DOI: 10.1086/351406) · 0 sitelinks · no dates
  3. [Q140846062](https://www.wikidata.org/wiki/Q140846062) Sixteenth and Seventeenth Centuries - Polish Academy of Science. Nicolas Copernicus Complete Works. Volume I. The Manuscript of Nicolas Copernicus' ‘On the revolutions’. London, Warsaw, and Cracow: Macmillan and Polish Scientific Publishers, 1972. Pp: scholarly article published in The British Journal for the History of Science, vol. 7, no. 3 (1974) (DOI: 10.1017/S0007087400013522) · 0 sitelinks · no dates
- **1556 CE · Akbar becomes Mughal emperor** (South Asia).
  1. [Q28790469](https://www.wikidata.org/wiki/Q28790469) Akbar: male given name · 2 sitelinks · no dates
  2. [Q42589](https://www.wikidata.org/wiki/Q42589) Akbar: municipality of the Philippines in the province of Basilan · 24 sitelinks · no dates
  3. [Q8597](https://www.wikidata.org/wiki/Q8597) Akbar: the third and greatest Mughal emperor from 1556 to 1605 · 170 sitelinks · no dates
- **1557 CE · Suleymaniye Mosque (Sinan)** (Anatolia).
  1. [Q178643](https://www.wikidata.org/wiki/Q178643) Süleymaniye Mosque: mosque in İstanbul, Turkey · 69 sitelinks · 1550 CE
  2. [Q104427807](https://www.wikidata.org/wiki/Q104427807) Suleymaniye Mosque: mosque in Rozenburg, Rotterdam, the Netherlands · 0 sitelinks · no dates
  3. [Q2381974](https://www.wikidata.org/wiki/Q2381974) Suleymaniye Mosque: mosque in the London Borough of Hackney · 12 sitelinks · 1999 CE

#### 17th century CE

- **1607 CE · Jamestown founded** (Americas).
  1. [Q3378898](https://www.wikidata.org/wiki/Q3378898) Jamestown Exposition: fair commemorating the 300th anniversary of the founding of Jamestown in the Virginia Colony · 7 sitelinks · no dates
  2. [Q66282318](https://www.wikidata.org/wiki/Q66282318) Posters Commemorating the 400th Anniversary of the Founding of Jamestown (NAID 16378387): series in the National Archives and Records Administration's holdings · 0 sitelinks · no dates
  3. [Q851412](https://www.wikidata.org/wiki/Q851412) He who does not work, neither shall he eat: aphorism found in 2 Thess 3:10 · 17 sitelinks · no dates
- **1683 CE · Siege of Vienna** (Europe).
  1. [Q207576](https://www.wikidata.org/wiki/Q207576) First Turkish Siege of Vienna: first attempt by the Ottoman Empire to capture the city of Vienna, Austria · 48 sitelinks · 1529 CE
  2. [Q7510505](https://www.wikidata.org/wiki/Q7510505) Siege of Vienna: 1485 siege of the Austrian–Hungarian War · 8 sitelinks · 1485 CE
  3. [Q130803598](https://www.wikidata.org/wiki/Q130803598) Siege of Vienna: 1619 siege · 0 sitelinks · 1619 CE
- **1687 CE · Newton's Principia** (Europe).
  1. [Q140835247](https://www.wikidata.org/wiki/Q140835247) Newton's Principia and Its Legacy. D. G. King-Hele , A. R. Hall: scholarly article published in Isis, vol. 80, no. 2 (1989) (DOI: 10.1086/355034) · 0 sitelinks · no dates

#### 18th century CE

- **1751 CE · Diderot's Encyclopedie** (Europe).
  1. [Q140407088](https://www.wikidata.org/wiki/Q140407088) Making money: artisans and entrepreneurs in Diderot's Encyclopédie: chapter published in Using the Encyclopédie: Ways of knowing, ways of reading · 0 sitelinks · no dates
  2. [Q132753560](https://www.wikidata.org/wiki/Q132753560) Daring Knowledge: Diderot's Encyclopedie: online exhibition from Lehigh University · 0 sitelinks · no dates
  3. [Q77196607](https://www.wikidata.org/wiki/Q77196607) The history of medicine in Diderot's Encyclopédie: scientific article published on 01 May 1958 · 0 sitelinks · no dates
- **1769 CE · Watt's steam engine** (Europe).
  1. [Q57690851](https://www.wikidata.org/wiki/Q57690851) The Earliest News of Watt’s Steam Engine to reach Russia: journal article; published in 1935 · 0 sitelinks · no dates
  2. [Q58174935](https://www.wikidata.org/wiki/Q58174935) Seeing the Chemical Steam through the Historical Fog: Watt's Steam Engine as Chemistry: scholarly article by David Philip Miller published January 2008 in Annals of Science · 0 sitelinks · no dates
  3. [Q121012972](https://www.wikidata.org/wiki/Q121012972) A Social Perspective Analysis on Watt’s Steam Engine Technology Innovation: — · 0 sitelinks · no dates
- **1776 CE · Smith's Wealth of Nations** (Americas/Europe).
  1. [Q142983631](https://www.wikidata.org/wiki/Q142983631) Wealth of Nations: episode of Joan of Arcadia · 0 sitelinks · no dates
  2. [Q138746530](https://www.wikidata.org/wiki/Q138746530) the wealth of nations: 2025 oratorio by David Lang · 0 sitelinks · 2025 CE
  3. [Q21957829](https://www.wikidata.org/wiki/Q21957829) Wealth Of Nations Mine: mine in Australia · 1 sitelinks · no dates

#### 19th century CE

- **1834 CE · Slavery abolished in the British Empire** (World).
  1. [Q487420](https://www.wikidata.org/wiki/Q487420) Slavery Abolition Act 1833: an act of the Parliament of the United Kingdom, which abolished slavery in the British Empire by way of compensated emancipation. · 29 sitelinks · no dates
- **1839 CE · Opium War** (China/Anatolia). Automatic match rejected: both Opium Wars together, not the 1839 war.
  1. [Q1071212](https://www.wikidata.org/wiki/Q1071212) Opium War: 2008 film by Siddiq Barmak · 9 sitelinks · no dates
  2. [Q386236](https://www.wikidata.org/wiki/Q386236) The Opium War: 1997 film directed by Xie Jin · 14 sitelinks · no dates
  3. [Q220984](https://www.wikidata.org/wiki/Q220984) Opium Wars: two 19th century conflicts · 58 sitelinks · 1839 CE, 1860 CE
- **1848 CE · Revolutions of 1848** (Europe).
  1. [Q3588](https://www.wikidata.org/wiki/Q3588) European Revolutions of 1848: series of political upheavals throughout Europe in 1848–49 · 73 sitelinks · 1848 CE, 1849 CE
  2. [Q3699](https://www.wikidata.org/wiki/Q3699) Revolutions of 1848 in the German states: German part of the Revolutions of 1848 · 50 sitelinks · 1848 CE
  3. [Q690959](https://www.wikidata.org/wiki/Q690959) Revolutions of 1848 in the Habsburg empire: bourgeois-democratic motivated revolutions · 29 sitelinks · 1848 CE, 1849 CE
- **1857 CE · Indian Rebellion** (South Asia).
  1. [Q129864](https://www.wikidata.org/wiki/Q129864) Indian Mutiny of 1857: 1857–58 uprising against British Company rule · 82 sitelinks · 1857 CE, 1858 CE
  2. [Q26910860](https://www.wikidata.org/wiki/Q26910860) Siege of Arrah: This was the eight-day defence of a fortified outbuilding during the Indian Rebellion of 1857. · 4 sitelinks · 1857 CE
  3. [Q126342435](https://www.wikidata.org/wiki/Q126342435) Indian Rebellion and Bourbon Reform in New Granada: Riots in Pasto, 1780–1800: scholarly article · 0 sitelinks · no dates
- **1859 CE · Darwin's On the Origin of Species** (Europe).
  1. [Q136209131](https://www.wikidata.org/wiki/Q136209131) Darwin's On the Origin of Species: A Modern Rendition: book 2014 · 0 sitelinks · no dates
- **1861 CE · Italian unification** (Americas/Europe).
  1. [Q3618109](https://www.wikidata.org/wiki/Q3618109) Anniversary of the Unification of Italy: Italian national day · 7 sitelinks · no dates
  2. [Q51122](https://www.wikidata.org/wiki/Q51122) Unification of Italy: creation of the politically and administratively integrated nation of Italy (1815–1871) · 85 sitelinks · 1815 CE, 1871 CE
  3. [Q2966983](https://www.wikidata.org/wiki/Q2966983) timeline of Italian unification: timeline · 3 sitelinks · no dates
- **1869 CE · Suez Canal opens** (Egypt).
  1. [Q899](https://www.wikidata.org/wiki/Q899) Suez Canal: artificial sea-level waterway in Egypt · 177 sitelinks · no dates
  2. [Q128519606](https://www.wikidata.org/wiki/Q128519606) Evaluation of Adherence to The Neurocritical Care Society Guidelines in Management of Generalized Convulsive Status Epilepticus at The Emergency Department of Suez Canal University Hospital: scholarly article · 0 sitelinks · no dates
- **1876 CE · Telephone invented** (Americas).
  1. [Q59623158](https://www.wikidata.org/wiki/Q59623158) Inventing telephone usage : debating ownership, entitlement and purpose in early British telephony: doctoral thesis by Michael Alfred Kay · 0 sitelinks · no dates
  2. [Q143207055](https://www.wikidata.org/wiki/Q143207055) Buried Alive, Who Really Invented the Telephone and Hoover Saves Belgium: episode of Mysteries at the Museum · 0 sitelinks · no dates
  3. [Q143070924](https://www.wikidata.org/wiki/Q143070924) Alexander Graham Bell Invented the Telephone! What Super Surprising Struggle Led to Its Creation?!: episode of Time Bokan 24 · 0 sitelinks · no dates

#### 20th century CE

- **1901 CE · Federation of Australia** (Oceania).
  1. [Q3310872](https://www.wikidata.org/wiki/Q3310872) Federation of Australia: process by which six separate British self-governing colonies became the country of Australia · 21 sitelinks · no dates
  2. [Q5440761](https://www.wikidata.org/wiki/Q5440761) Federation of Australian Historical Societies: organization · 1 sitelinks · 1977 CE
  3. [Q5440765](https://www.wikidata.org/wiki/Q5440765) Federation of Australian Scientific and Technological Societies: Australian science organisation · 1 sitelinks · 1985 CE
- **1903 CE · First powered flight** (Americas).
  1. [Q67458349](https://www.wikidata.org/wiki/Q67458349) First Powered Flight of X24A Lifting Body, Edwards Air Force Base, California (NAID 102044528): item in the National Archives and Records Administration's holdings · 0 sitelinks · no dates
- **1914 CE · World War I begins** (World).
  1. [Q110999040](https://www.wikidata.org/wiki/Q110999040) full-scale Russo-Ukrainian war: full-scale invasion of Ukraine by Russia starting on 24 February 2022, part of Russo-Ukrainian War · 178 sitelinks · 2022 CE
  2. [Q126239452](https://www.wikidata.org/wiki/Q126239452) <i>Batman</i>(and World War III)<i>Begins</i>: scholarly article · 0 sitelinks · no dates
  3. [Q393299](https://www.wikidata.org/wiki/Q393299) Battle of Vimy Ridge: 1917 World War I battle · 31 sitelinks · 1917 CE
- **1939 CE · World War II begins** (World).
  1. [Q207165](https://www.wikidata.org/wiki/Q207165) Battle of the Coral Sea: 1942 major naval battle in the Pacific Theater of World War II · 49 sitelinks · 1942 CE
  2. [Q716750](https://www.wikidata.org/wiki/Q716750) Battle of Maastricht: 1940 battle in the German Campaign on the Western Front of World War II · 13 sitelinks · 1940 CE
  3. [Q2649762](https://www.wikidata.org/wiki/Q2649762) Jan Zwartendijk: Dutch businessman and diplomat who helped Jews escape Lithuania during World War II (1896–1976) · 12 sitelinks · no dates
- **1945 CE · United Nations founded** (World).
  1. [Q1504861](https://www.wikidata.org/wiki/Q1504861) United Nations Conference on International Organization: Founding conference of the United Nations · 34 sitelinks · 1945 CE
  2. [Q846656](https://www.wikidata.org/wiki/Q846656) United Nations Relief and Works Agency for Palestine Refugees in the Near East: United Nations agency founded in 1949, whose stated purpose is to help and protect Palestinian refugees · 52 sitelinks · 1949 CE
  3. [Q7888333](https://www.wikidata.org/wiki/Q7888333) United Nations Association in Canada: Canadian charitable organization, founded 1946 · 2 sitelinks · no dates
- **1948 CE · Creation of Israel and the Nakba** (Middle East) [S].
  1. [Q276172](https://www.wikidata.org/wiki/Q276172) Jewish exodus from the Muslim world: departure of Jews from Arab countries from 1948 to the 1970s · 34 sitelinks · 2000 CE, 1930 CE, 1970 CE
- **1957 CE · Sputnik launched** (World).
  1. [Q40610](https://www.wikidata.org/wiki/Q40610) Tyazhely Sputnik: Soviet unmanned spacecraft launched in 1961 towards Venus, lost in a launch vehicle failure · 27 sitelinks · no dates
  2. [Q333352](https://www.wikidata.org/wiki/Q333352) Sputnik crisis: United States response to the launch of Sputnik · 29 sitelinks · no dates
  3. [Q1579517](https://www.wikidata.org/wiki/Q1579517) Venera 2MV-1 No.2: Soviet spacecraft launched 1962 · 16 sitelinks · no dates
- **1969 CE · Moon landing** (World).
  1. [Q17175022](https://www.wikidata.org/wiki/Q17175022) Moon Landing: album by James Blunt · 14 sitelinks · no dates
  2. [Q495307](https://www.wikidata.org/wiki/Q495307) Moon landing: arrival of a spacecraft on the surface of the Moon · 61 sitelinks · no dates
  3. [Q11989918](https://www.wikidata.org/wiki/Q11989918) Moon Landing: album by Sivert Høyem · 1 sitelinks · no dates
- **1973 CE · Oil crisis** (World).
  1. [Q141099858](https://www.wikidata.org/wiki/Q141099858) Oil Crisis: public-domain typeface designed by Ray Larabie · 0 sitelinks · 2000 CE
  2. [Q4574284](https://www.wikidata.org/wiki/Q4574284) 1970s energy crisis: subclass of energy crisis · 22 sitelinks · 1970 CE, 1973 CE, 1980 CE
  3. [Q123193388](https://www.wikidata.org/wiki/Q123193388) oil crisis: sudden rise of oil prices · 0 sitelinks · no dates
- **1991 CE · Soviet Union dissolves** (World).
  1. [Q141042229](https://www.wikidata.org/wiki/Q141042229) Ministry of Power Stations and Electrical Industry of the USSR: all-Union ministry of the Soviet Union formed in 1953 by merging the ministries responsible for power stations, electrical industry and communications equipment, and dissolved in 1954 · 0 sitelinks · 1953 CE, 1954 CE
- **1991 CE · World Wide Web** (World). Automatic match rejected: the W3C (an organization), not the Web.
  1. [Q466](https://www.wikidata.org/wiki/Q466) World Wide Web: global system of interlinked hypertext documents accessed via the Internet · 159 sitelinks · no dates
  2. [Q35127](https://www.wikidata.org/wiki/Q35127) website: set of related web pages served from a single web domain · 164 sitelinks · 1990 CE
  3. [Q37033](https://www.wikidata.org/wiki/Q37033) World Wide Web Consortium: main international standards organization for the World Wide Web · 70 sitelinks · 1994 CE
- **1994 CE · End of apartheid in South Africa** (Africa).
  1. [Q7565818](https://www.wikidata.org/wiki/Q7565818) South African apartheid referendum, 1992: 1992 referendum in South Africa to endorse the moves to end apartheid · 11 sitelinks · 1992 CE
  2. [Q3346991](https://www.wikidata.org/wiki/Q3346991) negotiations to end apartheid in South Africa: CODESA · 9 sitelinks · 1990 CE, 1994 CE
  3. [Q123521930](https://www.wikidata.org/wiki/Q123521930) F.W. de Klerk, South Africa President Who Ended Apartheid, Dies at 85: The New York Times article (November 11, 2021) · 0 sitelinks · no dates

#### 21st century CE

- **2003 CE · Human Genome Project completed** (Middle East/World) [S].
  1. [Q46079452](https://www.wikidata.org/wiki/Q46079452) Human genome project completed: scientific article published in April 2003 · 0 sitelinks · no dates
- **2008 CE · Global financial crisis** (World).
  1. [Q896666](https://www.wikidata.org/wiki/Q896666) 2007–2008 financial crisis: global financial crisis triggered by bursting of the United States housing bubble and the devaluation of housing-related securities · 81 sitelinks · 2007 CE
  2. [Q143182062](https://www.wikidata.org/wiki/Q143182062) Global Financial Crisis: episode of Stewart Lee's Comedy Vehicle · 0 sitelinks · no dates
  3. [Q5570842](https://www.wikidata.org/wiki/Q5570842) Global financial crisis in November 2008: — · 1 sitelinks · 2008 CE
- **2022 CE · Russian invasion of Ukraine** (Europe/World) [S]. Automatic match rejected: a Wikimedia timeline page.
  1. [Q110999040](https://www.wikidata.org/wiki/Q110999040) full-scale Russo-Ukrainian war: full-scale invasion of Ukraine by Russia starting on 24 February 2022, part of Russo-Ukrainian War · 178 sitelinks · 2022 CE
  2. [Q111012213](https://www.wikidata.org/wiki/Q111012213) timeline of the Russian invasion of Ukraine: Wikimedia timeline · 30 sitelinks · 2020 CE, 2022 CE
  3. [Q111524303](https://www.wikidata.org/wiki/Q111524303) Template:Campaignbox Russian invasion of Ukraine: Wikimedia template · 14 sitelinks · no dates

### No Wikidata candidate found (113)

#### 50th century BCE

- 5000 BCE · Ubaid temple building at Eridu (Mesopotamia) [dev]

#### 45th century BCE

- 4500 BCE · Megalithic monuments of Carnac (Brittany) (Europe) [dev]

#### 40th century BCE

- 4000 BCE · Uruk period begins: first cities in Sumer (Mesopotamia) [dev]

#### 35th century BCE

- 3500 BCE · Earliest wheeled vehicles appear (Near East/Europe) [dev]

#### 33rd century BCE

- 3300 BCE · Otzi the Iceman dies in the Alps (Europe)
- 3300 BCE · Early Harappan towns in the Indus valley (South Asia) [dev]

#### 30th century BCE

- 3000 BCE · Stonehenge first phase (Europe)
- 3000 BCE · Caral-Supe cities in Peru (Americas) [dev]

#### 29th century BCE

- 2900 BCE · Early Dynastic Sumerian city-states (Mesopotamia) [dev]

#### 26th century BCE

- 2600 BCE · Mohenjo-daro and Harappa flourish (South Asia) [dev]

#### 24th century BCE

- 2334 BCE · Sargon of Akkad founds the first empire (Mesopotamia)

#### 21st century BCE

- 2100 BCE · Ziggurat of Ur (Ur-Nammu) and Ur III state (Mesopotamia)
- 2100 BCE · Earliest Gilgamesh poems written (Mesopotamia)

#### 19th century BCE

- 1900 BCE · Minoan palaces at Knossos (Europe)

#### 17th century BCE

- 1650 BCE · Hyksos rule in Lower Egypt (Egypt)

#### 15th century BCE

- 1500 BCE · Ibrahim (AS) and his family (traditional range) (West Asia) [R]

#### 14th century BCE

- 1323 BCE · Tutankhamun dies (Egypt)

#### 12th century BCE

- 1200 BCE · Olmec centre at San Lorenzo (Americas)

#### 10th century BCE

- 1000 BCE · Dawud (AS) rules in Jerusalem (traditional) (Levant) [R]
- 970 BCE · Sulayman (AS) and the Temple (traditional) (Levant) [R]

#### 9th century BCE

- 879 BCE · Ashurnasirpal II builds Nimrud (Mesopotamia)

#### 8th century BCE

- 776 BCE · First Olympic Games (Europe)
- 771 BCE · Zhou move east: Spring and Autumn period (China)
- 750 BCE · Homeric epics composed (Europe)
- 722 BCE · Assyria conquers Samaria (Levant)

#### 7th century BCE

- 650 BCE · Library of Ashurbanipal at Nineveh (Mesopotamia)

#### 6th century BCE

- 600 BCE · First coins minted in Lydia (Anatolia)
- 587 BCE · Nebuchadnezzar destroys Jerusalem (Levant)
- 550 BCE · Cyrus founds the Achaemenid Empire (Persia)
- 539 BCE · Cyrus takes Babylon (Mesopotamia)
- 522 BCE · Darius I becomes king (Persia)
- 518 BCE · Persepolis begun (Persia)

#### 5th century BCE

- 480 BCE · Thermopylae and Salamis (Europe)
- 475 BCE · Warring States period begins (China)

#### 4th century BCE

- 399 BCE · Socrates executed (Europe)
- 387 BCE · Plato founds the Academy (Europe)
- 321 BCE · Chandragupta founds the Maurya Empire (South Asia)

#### 3rd century BCE

- 240 BCE · Eratosthenes measures the Earth (Egypt)
- 210 BCE · Qin Shi Huang dies: Terracotta Army (China)

#### 2nd century BCE

- 146 BCE · Rome destroys Carthage and Corinth (Mediterranean)
- 138 BCE · Zhang Qian's mission opens the Silk Road (Central Asia)

#### 1st century BCE

- 63 BCE · Pompey takes Jerusalem (Levant)
- 30 BCE · Rome annexes Egypt (Egypt)

#### 1st century CE

- 70 CE · Romans destroy the Temple in Jerusalem (Levant)

#### 2nd century CE

- 105 CE · Cai Lun improves papermaking (China)
- 117 CE · Roman Empire at its greatest extent (Mediterranean)
- 122 CE · Hadrian's Wall begun (Europe)
- 127 CE · Kanishka rules the Kushan Empire (Central/South Asia)

#### 3rd century CE

- 250 CE · Classic Maya period begins (Americas)
- 260 CE · Shapur I captures Emperor Valerian (Persia)
- 272 CE · Aurelian defeats Zenobia of Palmyra (Levant)

#### 4th century CE

- 330 CE · Aksum adopts Christianity (Africa)
- 380 CE · Christianity made Rome's state religion (Europe)
- 395 CE · Roman Empire divided (Europe)

#### 5th century CE

- 410 CE · Visigoths sack Rome (Europe)
- 476 CE · End of the Western Roman Empire (Europe)

#### 6th century CE

- 508 CE · Clovis and the Frankish kingdom (Europe)
- 531 CE · Khosrow I becomes shah (Persia)
- 552 CE · Buddhism reaches Japan (East Asia)
- 570 CE · Birth of the Prophet Muhammad (PBUH) / Year of the Elephant (Arabia) [R]
- 589 CE · Sui reunify China (China)

#### 7th century CE

- 610 CE · First revelation to the Prophet (PBUH) (Arabia) [R]
- 636 CE · Battle of Yarmouk (Levant)
- 638 CE · Jerusalem enters Muslim rule (Levant)
- 650 CE · Qur'an compiled in one codex under Uthman (Arabia) [R]
- 651 CE · End of the Sasanian Empire (Persia)

#### 8th century CE

- 711 CE · Muslim conquest of al-Andalus begins (Europe)
- 780 CE · Borobudur begun (Southeast Asia)
- 793 CE · Viking raid on Lindisfarne (Europe)

#### 9th century CE

- 846 CE · Al-Bukhari completes his Sahih (Central Asia) [R]

#### 10th century CE

- 945 CE · Buyids take Baghdad (Mesopotamia)
- 950 CE · Tu'i Tonga dynasty (Oceania)
- 962 CE · Otto I crowned Holy Roman Emperor (Europe)
- 985 CE · Norse settle Greenland (North Atlantic)
- 1000 CE · Norse reach Vinland (Americas)

#### 11th century CE

- 1010 CE · Ferdowsi completes the Shahnameh (Persia)
- 1025 CE · Chola expedition to Srivijaya (South/Southeast Asia)
- 1055 CE · Seljuks enter Baghdad (Mesopotamia)
- 1086 CE · Almoravids win at Sagrajas (Europe)
- 1100 CE · Great Zimbabwe and Cahokia rise (Africa/Americas)

#### 12th century CE

- 1113 CE · Angkor Wat begun (Southeast Asia)
- 1144 CE · Zengi takes Edessa (Levant)
- 1171 CE · Saladin ends the Fatimid Caliphate (Egypt)
- 1187 CE · Saladin retakes Jerusalem (Levant)
- 1198 CE · Ibn Rushd dies (Europe/North Africa)

#### 13th century CE

- 1206 CE · Genghis Khan (Central/South Asia)
- 1235 CE · Sundiata founds the Mali Empire (Africa)
- 1258 CE · Mongols sack Baghdad (Mesopotamia)
- 1265 CE · Aquinas' Summa Theologica (Europe)

#### 14th century CE

- 1324 CE · Mansa Musa's pilgrimage (Africa)
- 1325 CE · Ibn Battuta's travels begin (Americas/World)

#### 15th century CE

- 1438 CE · Pachacuti builds the Inca Empire (Americas)
- 1464 CE · Sunni Ali builds the Songhai Empire (Africa)
- 1492 CE · Fall of Granada (Europe/Americas)
- 1498 CE · Vasco da Gama reaches India (South Asia)

#### 16th century CE

- 1517 CE · Ottomans take Egypt (Egypt/Europe)
- 1519 CE · Magellan-Elcano circumnavigation begins (World)
- 1526 CE · Battles of Panipat and Mohacs (South Asia/Europe)

#### 17th century CE

- 1610 CE · Galileo's telescope discoveries (Europe)
- 1632 CE · Taj Mahal begun (South Asia)
- 1644 CE · Qing dynasty takes Beijing (China)
- 1697 CE · Last Maya kingdom (Nojpeten) falls (Americas)

#### 18th century CE

- 1739 CE · Nader Shah sacks Delhi (South Asia)
- 1744 CE · Diriyah alliance (first Saudi state) (Arabia) [S]
- 1756 CE · Seven Years' War (World)
- 1770 CE · Cook reaches eastern Australia (Oceania)
- 1788 CE · First Fleet: British colony at Sydney (Oceania)
- 1798 CE · Napoleon invades Egypt (Egypt)

#### 19th century CE

- 1805 CE · Muhammad Ali rules Egypt (Egypt)

#### 20th century CE

- 1932 CE · Kingdom of Saudi Arabia proclaimed (Arabia)
- 1960 CE · Year of Africa: 17 countries independent (Africa)

#### 21st century CE

- 2007 CE · Smartphone era begins (World)
- 2022 CE · generative AI goes mainstream (Europe/World) [S]
