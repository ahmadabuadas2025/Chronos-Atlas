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
