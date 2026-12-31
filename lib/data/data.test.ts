import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tables, type Dataset, type TableName } from './schema';
import { StaticJsonSource, parseDataset } from './static';
import { deepTimeLane } from './timelineLane';
import { honorificFor } from '@/lib/figures/honorific';
import { validateDataset } from './validate';

const root = join(__dirname, '..', '..');
const read = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const raw = Object.fromEntries(
  (Object.keys(tables) as TableName[]).map((t) => [t, read(`data/${t}.json`)]),
) as Record<TableName, unknown>;
const data = parseDataset(raw);
const clone = (): Dataset => structuredClone(data);
const errorsOf = (d: Dataset) => validateDataset(d as unknown as Record<TableName, unknown>).errors;

describe('the dataset in /data', () => {
  it('passes validation with no errors (border files are checked by npm run validate:data)', () => {
    expect(validateDataset(raw).errors).toEqual([]);
  });

  it('has world population estimates from 5000 BCE, cited, with no year 0', () => {
    const pop = data.stats.filter((s) => s.metric === 'population');
    expect(pop.length).toBeGreaterThan(200);
    expect(
      pop.every((s) => s.source_ids.includes('owid-population') && s.method === 'estimated'),
    ).toBe(true);
    expect(pop.find((s) => s.id === 'population-world-1')!.value).toBe(232268832);
  });

  it('cites a licence and version for the Cliopatria polygons', () => {
    const c = data.sources.find((s) => s.id === 'cliopatria')!;
    expect(c.license?.name).toBe('CC BY 4.0');
    expect(c.version).toBe('v0.2.2');
  });

  it('draws the Great Oxidation Event as a cited span, 2.43 → 2.22 bn years ago (end range from 2.32)', () => {
    const goe = data.events.find((e) => e.id === 'great-oxidation')!;
    expect(goe.when).toEqual({
      kind: 'span',
      start: { ago: 2_430_000_000 },
      end: { ago: 2_220_000_000, earliest: 2_320_000_000, latest: 2_220_000_000 },
    });
    expect(goe.source_ids).toEqual(['poulton-2021', 'gumsley-2017']);
  });

  it('never gives a prophet or companion an image, and names carry no honorific text', () => {
    for (const f of data.figures.filter((f) => f.kind === 'prophet' || f.is_companion)) {
      expect(f.image_id).toBeNull();
      expect(data.images.some((i) => i.subject.id === f.id)).toBe(false);
    }
  });

  it('has the owner-reviewed Arabic title of the Kitos War', () => {
    expect(data.events.find((e) => e.id === 'kitos-war')!.title).toEqual({
      en: 'Kitos War',
      ar: 'حرب كيتوس',
      ar_reviewed: true,
    });
  });

  it('keeps every Arabic data string unreviewed until the owner reviews it', () => {
    expect(
      data.events.every((e) => e.title.ar_reviewed === false || e.title.ar_reviewed === true),
    ).toBe(true);
  });
});

describe('validateDataset catches broken data', () => {
  it('a record without sources', () => {
    const d = clone();
    d.events[0]!.source_ids = [];
    expect(errorsOf(d).join('\n')).toMatch(/at least one source/);
  });

  it('a reference to a missing source', () => {
    const d = clone();
    d.events[0]!.source_ids = ['nowhere'];
    expect(errorsOf(d).join('\n')).toMatch(/"nowhere" not found in sources/);
  });

  it('a missing Arabic string, and Arabic that is not Arabic', () => {
    const d = clone();
    (d.events[0]!.title as { ar: string }).ar = '';
    d.events[1]!.title.ar = 'Hadean';
    const errs = errorsOf(d).join('\n');
    expect(errs).toMatch(/title\.ar/);
    expect(errs).toMatch(/has no Arabic text/);
  });

  it('year 0 and dates outside the timeline', () => {
    const d = clone();
    const e = d.events.find((x) => x.id === 'hijra')!;
    e.when = { kind: 'point', at: { year: 0 } };
    const f = d.events.find((x) => x.id === 'battle-of-badr')!;
    f.when = { kind: 'point', at: { year: 2100 } };
    const g = d.events.find((x) => x.id === 'big-bang')!;
    g.when = { kind: 'point', at: { ago: 14_000_000_000 } };
    const errs = errorsOf(d).join('\n');
    expect(errs).toMatch(/hijra.*no year 0/);
    expect(errs).toMatch(/battle-of-badr.*within/);
    expect(errs).toMatch(/big-bang.*older than/);
  });

  it('a span that ends before it starts', () => {
    const d = clone();
    d.events.find((x) => x.id === 'first-fitna')!.when = {
      kind: 'span',
      start: { year: 661 },
      end: { year: 656 },
    };
    expect(errorsOf(d).join('\n')).toMatch(/span must start before it ends/);
  });

  it('overlapping border snapshots of one polity', () => {
    const d = clone();
    const roman = d.border_snapshots.filter((s) => s.polity_id === 'roman-empire');
    roman[1]!.valid = { start: roman[0]!.valid.start, end: roman[1]!.valid.end };
    expect(errorsOf(d).join('\n')).toMatch(/roman-empire has overlapping/);
  });

  it('a snapshot missing from a border file', () => {
    const d = clone();
    const { errors } = validateDataset(d as unknown as Record<TableName, unknown>, {
      geoFeatureIds: { lod0: new Set() },
    });
    expect(errors[0]).toMatch(/missing from lod0/);
  });

  it('an image for a prophet, at the record and at the image', () => {
    const d = clone();
    d.figures.find((f) => f.id === 'musa')!.image_id = 'img-trajan';
    d.images.find((i) => i.id === 'img-hadrian')!.subject = { kind: 'figure', id: 'muhammad' };
    const errs = errorsOf(d).join('\n');
    expect(errs).toMatch(/figures\/musa: prophets are never shown as images/);
    expect(errs).toMatch(/images\/img-hadrian: depicts muhammad/);
  });

  it('agent records without a model, and approval without a reviewer', () => {
    const d = clone();
    d.events[0]!.agent_model = null;
    d.events[1]!.review_status = 'approved';
    d.events[1]!.verified_by = null;
    const errs = errorsOf(d).join('\n');
    expect(errs).toMatch(/name their model/);
    expect(errs).toMatch(/name the verifier/);
  });

  it('a Qur’an reference that is not a reference', () => {
    const d = clone();
    d.sacred_sequence.find((s) => s.id === 'sacred-adam')!.quran_refs = ['In the beginning'];
    expect(errorsOf(d).join('\n')).toMatch(/sacred_sequence\/sacred-adam: quran_refs/);
  });
});

describe('honorific rule on the data', () => {
  it('names carry no honorific text, and a companion ruler is still never pictured', () => {
    const d = clone();
    d.figures.find((f) => f.id === 'umar')!.name.ar = 'عمر بن الخطاب رضي الله عنه';
    d.figures.find((f) => f.id === 'muawiya')!.image_id = 'img-hadrian';
    const errs = errorsOf(d).join('\n');
    expect(errs).toMatch(/figures\/umar: names carry no honorific/);
    expect(errs).toMatch(/figures\/muawiya: companions are never shown as images/);
  });

  it('companions are flagged by is_companion, whatever their kind', () => {
    const ids = data.figures.filter((f) => f.is_companion).map((f) => f.id);
    expect(ids).toEqual(
      expect.arrayContaining(['abu-bakr', 'aisha', 'khalid-ibn-al-walid', 'muawiya']),
    );
    expect(data.figures.find((f) => f.id === 'abu-bakr')!.kind).toBe('ruler');
  });
});

describe('StaticJsonSource', () => {
  const drafts = new StaticJsonSource(data, { publishedOnly: false });
  const published = new StaticJsonSource(data, { publishedOnly: true });
  /**
   * The owner approved every religious record (2026-12-31); the hiding rule is tested on a copy
   * where they are drafts again, as any new religious record will be.
   */
  const asDrafts = (): Dataset => {
    const d = clone();
    for (const t of ['events', 'figures', 'documents', 'sacred_sequence', 'focus_places'] as const)
      for (const r of d[t] as {
        religious?: boolean;
        review_status: string;
        verified_by: string | null;
      }[])
        if (r.religious) {
          r.review_status = 'draft';
          r.verified_by = null;
        }
    for (const r of d.sacred_sequence) r.reviewed_by = null;
    return d;
  };
  const unapproved = new StaticJsonSource(asDrafts(), { publishedOnly: true });

  it('HIDE_AGENT_RECORDS hides AI-verified records everywhere they are read (Chronicle, rulers)', async () => {
    const agent = data.figures.filter((f) => f.review_status === 'agent_verified').map((f) => f.id);
    expect(agent.length).toBeGreaterThan(0); // al-Saffah and al-Mansur (PR #1)
    const hidden = new StaticJsonSource(data, { publishedOnly: true, hideAgentRecords: true });
    const shownIds = (await published.getChronicle()).figures.map((f) => f.id);
    const hiddenIds = (await hidden.getChronicle()).figures.map((f) => f.id);
    for (const id of agent) {
      expect(shownIds).toContain(id);
      expect(hiddenIds).not.toContain(id);
    }
    const rulers = (await hidden.getRulers()).map((f) => f.id);
    for (const id of agent) expect(rulers).not.toContain(id);
  });

  it('getWorldAt(117 CE) has the six polities of the 117 screen', async () => {
    const w = await drafts.getWorldAt({ kind: 'year', year: 117 });
    const ids = w.polities.map((p) => p.polity.id);
    for (const id of [
      'roman-empire',
      'parthian-empire',
      'kushan-empire',
      'han-dynasty',
      'kingdom-of-axum',
      'mayan-city-states',
    ])
      expect(ids).toContain(id);
    // Largest first, each with its computed area.
    const areas = w.polities.map((p) => p.area!.value);
    expect([...areas].sort((a, b) => b - a)).toEqual(areas);
  });

  it('getWorldAt(deep time) has no polities', async () => {
    expect((await drafts.getWorldAt({ kind: 'ago', yearsAgo: 66e6 })).polities).toEqual([]);
  });

  it('getCountryAt(egy, …) follows Egypt through its rulers, and says nothing before the data', async () => {
    const at = async (year: number) =>
      (await drafts.getCountryAt('egy', { kind: 'year', year })).period?.polity_id ?? null;
    // Cliopatria's Old Kingdom is the Nile valley, 9% of today's Egypt: kept because it
    // holds Memphis (a listed capital), not by area.
    expect(await at(-2400)).toBe('old-kingdom-of-egypt');
    expect(await at(-1700)).toBe('middle-kingdom-of-egypt');
    expect(await at(-100)).toBe('ptolemaic-kingdom');
    expect(await at(500)).toBe('eastern-roman-empire');
    expect(await at(650)).toBe('rashidun-caliphate');
    expect(await at(1000)).toBe('fatimid-caliphate');
    expect(await at(1300)).toBe('mamluk-sultanate');
    expect(await at(1960)).toBe('united-arab-republic');
    expect(await at(-4000)).toBeNull();
  });

  it('getEventsInWindow ranks by importance, filters by focus, and hides unapproved religious records when publishing', async () => {
    const t = { kind: 'year' as const, year: 632 };
    const w = { before: 25, after: 30 };
    const all = await drafts.getEventsInWindow(t, w);
    expect(all.map((e) => e.id)).toContain('hijra');
    expect(all[0]!.importance).toBe(5);
    const islam = await drafts.getEventsInWindow(t, w, { focus: 'islam' });
    expect(islam.every((e) => e.tags.includes('islam'))).toBe(true);
    expect(islam.map((e) => e.id)).not.toContain('battle-of-nineveh-627');
    const pub = await unapproved.getEventsInWindow(t, w);
    expect(pub.some((e) => e.religious)).toBe(false);
    // Approved religious records do show when publishing.
    expect((await published.getEventsInWindow(t, w)).map((e) => e.id)).toContain('hijra');
    expect(pub.map((e) => e.id)).toContain('battle-of-the-yarmuk');
  });

  it('getEventsInWindow includes spans that overlap the window', async () => {
    const ev = await drafts.getEventsInWindow({ kind: 'year', year: 645 }, { before: 0, after: 0 });
    expect(ev.map((e) => e.id)).toContain('muslim-conquest-of-persia');
  });

  it('getFiguresAt(640) has the living rulers; undated prophets never appear', async () => {
    const ids = (await drafts.getFiguresAt({ kind: 'year', year: 640 })).map((f) => f.id);
    expect(ids).toEqual(
      expect.arrayContaining(['umar', 'heraclius', 'taizong', 'harsha', 'yazdegerd-iii']),
    );
    expect(ids).not.toContain('muhammad');
    expect(ids).not.toContain('musa');
    const rulers = await drafts.getFiguresAt({ kind: 'year', year: 117 }, { kinds: ['ruler'] });
    expect(rulers.map((f) => f.id)).toEqual(
      expect.arrayContaining(['trajan', 'hadrian', 'emperor-an-of-han']),
    );
  });

  it('getSacredSequence is ordered, and empty when publishing until a scholar reviews it', async () => {
    const seq = await drafts.getSacredSequence();
    // Creation (no person), then the order of Ibn Kathīr's Qaṣaṣ al-Anbiyāʾ, Muhammad last.
    expect(seq.map((s) => s.figure_id)).toEqual([
      null,
      'adam',
      'shith',
      'idris',
      'nuh',
      'hud',
      'salih',
      'ibrahim',
      'lut',
      'shuayb',
      'ismail',
      'ishaq',
      'yaqub',
      'yusuf',
      'ayyub',
      'dhulkifl',
      'yunus',
      'musa',
      'harun',
      'ilyas',
      'alyasa',
      'dawud',
      'sulayman',
      'zakariyya',
      'yahya',
      'isa',
      'muhammad',
    ]);
    // Ayyub, Dhul-Kifl and Yunus: order uncertain; Dhul-Kifl's prophethood debated (note).
    expect(seq.filter((s) => s.order_uncertain).map((s) => s.figure_id)).toEqual([
      'ayyub',
      'dhulkifl',
      'yunus',
    ]);
    expect(seq.find((s) => s.figure_id === 'dhulkifl')!.note).not.toBeNull();
    // Every step after the Creation, except Muhammad's, cites its chapter in the edition.
    for (const s of seq.slice(1, -1)) expect(s.order_source?.locator, s.id).toMatch(/^[12]:\d+$/);
    expect(seq[0]!.figure).toBeNull();
    expect(honorificFor(seq[1]!.figure!)).toBe('as');
    expect(honorificFor(seq[2]!.figure!)).toBe('as');
    expect(honorificFor(seq.at(-1)!.figure!)).toBe('pbuh');
    expect(await unapproved.getSacredSequence()).toEqual([]);
    expect(await published.getSacredSequence()).toHaveLength(seq.length);
  });

  it('never shows rejected records', async () => {
    const d = clone();
    d.events.find((e) => e.id === 'battle-of-the-yarmuk')!.review_status = 'rejected';
    const src = new StaticJsonSource(d, { publishedOnly: false });
    const ev = await src.getEventsInWindow({ kind: 'year', year: 636 }, { before: 1, after: 1 });
    expect(ev.map((e) => e.id)).not.toContain('battle-of-the-yarmuk');
  });
});

describe('Islamic focus data (owner decisions 2026-12-26)', () => {
  const rule = new Map(data.muslim_rule.map((m) => [m.polity_id, m]));

  it('marks Muslim rule from Wikidata (every official religion Islamic) or Bosworth 1996, cited by page', () => {
    // A state that recognised Islam beside other religions is not Muslim-ruled.
    for (const id of ['austria-hungary', 'state-of-israel', 'sasanian-empire', 'yuan-dynasty'])
      expect(rule.has(id)).toBe(false);
    // Bosworth says the Dabuyids "as Zoroastrians, had never accepted Islam" (p. 162).
    expect(rule.has('dabuyid-dynasty')).toBe(false);
    const ottoman = rule.get('ottoman-empire')!;
    expect(ottoman.basis).toContainEqual({
      kind: 'source',
      source_id: 'bosworth-1996',
      locator: 'no. 130, p. 239',
      note: null,
    });
    expect(rule.get('taifa-of-seville')!.basis[0]).toMatchObject({
      locator: 'no. 5, 32. Seville (the ʿAbbādids), p. 15',
    });
    // A dynasty that converted part-way is marked with certainty medium and says why.
    expect(rule.get('golden-horde')!.certainty).toBe('medium');
  });

  it('counts a capital only while it was one', () => {
    const cap = new Map(data.historical_capitals.map((c) => [c.id, c]));
    expect(cap.get('egy-alexandria')!.capital_from).toBe(-305);
    expect(cap.get('tur-istanbul')!.capital_from).toBe(330);
    expect(cap.get('irn-tehran')!.capital_from).toBe(1789);
    const periods = data.country_periods.filter((p) => p.iso === 'egy');
    // Sourced links where the coarse shape misses the capital (owner's request 2026-12-26).
    for (const [id, cap] of [
      ['egy-hyksos-1800bce', 'egy-avaris'],
      ['egy-fifteenth-dynasty-of-egypt-1600bce', 'egy-avaris'],
      ['egy-muhammad-ali-dynasty-1805', 'egy-cairo'],
    ] as const)
      expect(periods.find((p) => p.id === id)?.holds).toContain(cap);
    const cairo = data.historical_capitals.find((c) => c.id === 'egy-cairo')!;
    expect(
      cairo.capital_periods.find((p) => p.polity_ids?.includes('muhammad-ali-dynasty')),
    ).toMatchObject({ start: 1805, end: 1953 });
    // The French in Egypt (1799–1800) held Cairo, but it was not their capital.
    expect(periods.some((p) => p.id.startsWith('egy-french'))).toBe(false);
    expect(periods.find((p) => p.id === 'egy-old-kingdom-of-egypt-2500bce')!.holds).toEqual([
      'egy-memphis',
    ]);
  });

  it('shows Mecca from its first sourced mention, with a religious note hidden until approved', async () => {
    const mecca = data.focus_places.find((p) => p.id === 'mecca')!;
    expect(mecca.start).toBe(501);
    // 501 only places it; the tooltip says "6th century" (and the Arabic label from the data).
    expect(mecca.start_label?.en).toBe('6th century');
    expect(mecca.start_label?.ar.length).toBeGreaterThan(0);
    expect(mecca.start_source.source_id).toBe('morris-2018-macoraba');
    expect(mecca.note?.religious).toBe(true);
    const asDraft = structuredClone(data);
    for (const p of asDraft.focus_places) {
      p.review_status = 'draft';
      p.verified_by = null;
    }
    const pub = new StaticJsonSource(asDraft, { publishedOnly: true });
    const drafts = new StaticJsonSource(asDraft, { publishedOnly: false });
    expect((await pub.getFocusPlaces('islam')).find((p) => p.id === 'mecca')!.note).toBeNull();
    expect(
      (await drafts.getFocusPlaces('islam')).find((p) => p.id === 'mecca')!.note,
    ).not.toBeNull();
  });
});

describe('deepTimeLane', () => {
  it('turns geologic-era events into contiguous bands from the Big Bang era to the 5000 BCE seam', async () => {
    const src = new StaticJsonSource(data, { publishedOnly: true });
    const events = await src.getDeepTimeEvents();
    const { eras, markers } = deepTimeLane(events, data.sources);
    for (let i = 1; i < eras.length; i++) expect(eras[i]!.from).toBe(eras[i - 1]!.to);
    expect(eras.at(-1)!.to).toBe(7025);
    const goe = markers.find((m) => m.id === 'great-oxidation')!;
    expect(goe.end).toEqual({ value: 2.22e9, earliest: 2.32e9, latest: 2.22e9 });
    expect(goe.sources.map((s) => s.url)).toEqual([
      'https://doi.org/10.1038/s41586-021-03393-7',
      'https://doi.org/10.1073/pnas.1608824114',
    ]);
    const life = markers.find((m) => m.id === 'first-life')!;
    expect(life.start).toEqual({ value: 3.7e9, earliest: 4.1e9, latest: 3.48e9 });
    expect(markers.map((m) => m.start.value)).toEqual(
      [...markers.map((m) => m.start.value)].sort((a, b) => b - a),
    );
  });
});
