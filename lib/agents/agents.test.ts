import { describe, expect, it } from 'vitest';
import tiers from '../../agents/config/source-tiers.json';
import { runAgentChecks } from './checks';
import {
  checkCoverage,
  checkReligious,
  checkSourceRule,
  registrableDomain,
  tierOf,
  type Evidence,
  type TierConfig,
} from './evidence';
import { excerptAround, findQuote, normalizeForQuote, quoteIn } from './quote';

const cfg = tiers as TierConfig;

describe('quote matching', () => {
  it('folds case, diacritics, typographic quotes, dashes and whitespace', () => {
    expect(normalizeForQuote('Hārūn  al-Rashīd’s\n reign — 786')).toBe(
      "harun al-rashid's reign - 786",
    );
    expect(
      quoteIn(
        'The ʿAbbāsid caliph Hārūn al-Rashīd (r. 786–809)',
        "'Abbasid caliph Harun al-Rashid (r. 786-809)",
      ),
    ).toBe(true);
    // Arabic: tashkil and tatweel do not matter.
    const ar = 'هَارُون الرَّـشِيد خليفة';
    expect(quoteIn(ar, 'هارون الرشيد خليفة')).toBe(true);
  });
  it('rejects quotes that are not there, or too short to mean anything', () => {
    expect(quoteIn('He reigned from 786 to 809.', 'He reigned from 785 to 809.')).toBe(false);
    expect(quoteIn('He reigned from 786 to 809.', '786')).toBe(false);
  });
  it('cuts an excerpt from the original text that still contains the quote', () => {
    const text = `${'x '.repeat(500)}Al-Manṣūr founded Baghdad in 762. ${'y '.repeat(500)}`;
    const m = findQuote(text, 'Al-Mansur founded Baghdad in 762');
    expect(m).not.toBeNull();
    expect(text.slice(m!.start, m!.end)).toBe('Al-Manṣūr founded Baghdad in 762');
    const ex = excerptAround(text, m!, 50);
    expect(ex.length).toBeLessThan(200);
    expect(quoteIn(ex, 'Al-Mansur founded Baghdad in 762')).toBe(true);
    expect(text.includes(ex)).toBe(true);
  });
});

const src = (url: string, quote: string, excerpt = quote) => ({
  source_id: 'src-x',
  url,
  quote,
  excerpt,
  snapshot_sha256: 'a'.repeat(64),
  archive_url: null,
  retrieved_at: '2026-12-28T00:00:00.000Z',
  found_by: 'researcher' as const,
});
const ev = (over: Partial<Evidence> = {}): Evidence => ({
  id: 'ev-harun-reign-start',
  record: 'figures/harun-al-rashid',
  field: 'reign.start',
  value: '786',
  sources: [
    src(
      'https://www.iranicaonline.org/articles/harun-al-rashid',
      'became caliph in 786 on the death',
    ),
  ],
  source_ids: ['src-x'],
  verdict: 'confirmed',
  certainty: 'high',
  conflict: null,
  verifier_note: null,
  run_id: 'r1',
  agent_model: 'claude-opus-5-5',
  updated_at: '2026-12-28',
  ...over,
});

describe('source tiers', () => {
  it('knows sites, universities and independence', () => {
    expect(registrableDomain('https://en.wikipedia.org/wiki/X', cfg)).toBe('wikipedia.org');
    expect(registrableDomain('https://www.history.ox.ac.uk/x', cfg)).toBe('ox.ac.uk');
    expect(tierOf(src('https://www.iranicaonline.org/a', 'q'), cfg)).toBe(1);
    expect(tierOf(src('https://history.stanford.edu/a', 'q'), cfg)).toBe(1);
    expect(tierOf(src('https://www.britannica.com/biography/x', 'q'), cfg)).toBe(2);
    expect(tierOf(src('https://en.wikipedia.org/wiki/X', 'q'), cfg)).toBe(3);
    expect(tierOf(src('https://github.com/OpenITI/0750AH/blob/x', 'q'), cfg)).toBe(1);
  });
  it('counts Wikidata only for a referenced statement', () => {
    const refd =
      'Q1 | P39 position held = Q2 (caliph) | start time = 786 | refs: stated in = Q3 (Encyclopaedia Iranica)';
    const unrefd = 'Q1 | P569 date of birth = 763 | refs: none';
    const url = 'https://www.wikidata.org/wiki/Special:EntityData/Q1.json';
    expect(tierOf(src(url, 'start time = 786', `${unrefd}\n${refd}`), cfg)).toBe(1);
    expect(tierOf(src(url, 'date of birth = 763', `${unrefd}\n${refd}`), cfg)).toBe(3);
  });
  it('source rule: one tier-1, or two independent tier-2; Wikipedia never counts', () => {
    expect(checkSourceRule(ev(), cfg)).toEqual([]);
    const wiki = src('https://en.wikipedia.org/wiki/Harun', 'became caliph in 786 on the death');
    const brit = src(
      'https://www.britannica.com/biography/Harun',
      'became caliph in 786 on the death',
    );
    const met = src('https://www.metmuseum.org/x', 'became caliph in 786 on the death');
    expect(checkSourceRule(ev({ sources: [wiki] }), cfg)).toHaveLength(1);
    expect(checkSourceRule(ev({ sources: [wiki, brit] }), cfg)).toHaveLength(1);
    expect(
      checkSourceRule(
        ev({ sources: [brit, { ...brit, url: 'https://britannica.com/other' }] }),
        cfg,
      ),
    ).toHaveLength(1);
    expect(checkSourceRule(ev({ sources: [brit, met] }), cfg)).toEqual([]);
  });
});

const figure = {
  id: 'harun-al-rashid',
  name: { en: 'Harun al-Rashid' },
  born: { year: 763 },
  died: { year: 809 },
  reigns: [{ polity_id: 'abbasid-caliphate', valid: { start: 786, end: 809 } }],
  summary: { en: 'Abbasid caliph from 786 to 809.' },
  review_status: 'agent_verified',
  created_by: 'agent',
};

describe('coverage and religious rules', () => {
  const all = (['name', 'born', 'died', 'reign.start', 'reign.end'] as const).map((f) =>
    ev({
      id: `ev-${f.replace('.', '-')}`,
      field: f,
      value: {
        name: 'Harun al-Rashid',
        born: '763',
        died: '809',
        'reign.start': '786',
        'reign.end': '809',
      }[f],
    }),
  );
  it('every fact of an agent-verified figure is evidenced with the same value', () => {
    expect(checkCoverage('figures', figure, all)).toEqual([]);
    expect(checkCoverage('figures', figure, all.slice(1))).toHaveLength(1);
    expect(
      checkCoverage('figures', { ...figure, died: { year: 808 } }, all)
        .map((f) => f.message)
        .join(),
    ).toMatch(/died/);
    expect(checkCoverage('figures', figure, [])).toHaveLength(1);
  });
  it('a religious record is never agent-verified, and on an agent PR stays a draft', () => {
    const companion = {
      id: 'x',
      kind: 'ruler',
      is_companion: true,
      religious: true,
      review_status: 'draft',
      created_by: 'agent',
    };
    expect(checkReligious({ figures: [companion] }, new Map(), true)).toEqual([]);
    expect(
      checkReligious(
        { figures: [{ ...companion, review_status: 'agent_verified' }] },
        new Map(),
        false,
      ),
    ).toHaveLength(1);
    const approved = { ...companion, review_status: 'approved', verified_by: 'owner' };
    expect(checkReligious({ figures: [approved] }, new Map(), true)).toHaveLength(1);
    // A person approving it in their own change is not blocked.
    expect(checkReligious({ figures: [approved] }, new Map(), false)).toEqual([]);
    // Unchanged from the base branch: not this PR's doing.
    expect(
      checkReligious(
        { figures: [approved] },
        new Map([['figures/x', JSON.stringify(approved)]]),
        true,
      ),
    ).toEqual([]);
  });
  it('runs every rule over a dataset, and reports conflicts and bad quotes', () => {
    const bad = ev({
      id: 'ev-bad',
      sources: [
        src(
          'https://www.iranicaonline.org/a',
          'reigned from 785 onwards',
          'he reigned from 786 onwards',
        ),
      ],
    });
    const conflict = ev({
      id: 'ev-c',
      verdict: 'conflict',
      conflict: { note: 'Iranica 786, Britannica 785', resolved_by: null },
    });
    const r = runAgentChecks({
      tables: { sources: [{ id: 'src-x' }], figures: [figure], events: [] },
      evidence: [...all, bad, conflict],
      tiers: cfg,
    });
    expect(r.schema).toEqual([]);
    expect(r.findings.map((f) => f.rule).sort()).toEqual(['conflicts', 'quote-check']);
    expect(
      runAgentChecks({
        tables: { sources: [], figures: [], events: [] },
        evidence: all,
        tiers: cfg,
      }).schema.length,
    ).toBeGreaterThan(0);
  });
});

import { readFileSync } from 'node:fs';
import { queue, sampleOf, type Tables } from '@/lib/data/review';
import { figure as figureSchema } from '@/lib/data/schema';

describe('review sample', () => {
  const items = Array.from({ length: 100 }, (_, i) => ({ id: `r${i}` }));
  it('takes 5%, at least one, the same for one seed', () => {
    expect(sampleOf(items, 'd1')).toHaveLength(5);
    expect(sampleOf(items, 'd1')).toEqual(sampleOf(items, 'd1'));
    expect(sampleOf(items, 'd1')).not.toEqual(sampleOf(items, 'd2'));
    expect(sampleOf(items.slice(0, 3), 'x')).toHaveLength(1);
    expect(sampleOf([], 'x')).toEqual([]);
  });
  const figures = JSON.parse(readFileSync('data/figures.json', 'utf8')) as Record<
    string,
    unknown
  >[];
  const base = figures.find((f) => f.religious === false && f.kind === 'ruler')!;
  const agentRec = (id: string) => ({
    ...base,
    id,
    created_by: 'agent',
    agent_model: 'claude-opus-5-5',
    verified_by: null,
    review_status: 'agent_verified',
  });
  it('samples only AI-verified records', () => {
    const data = {
      // Only the 40 made here are AI-verified (the real data may hold some too).
      figures: [
        ...figures.filter((f) => f.review_status !== 'agent_verified'),
        ...Array.from({ length: 40 }, (_, i) => agentRec(`agent-${i}`)),
      ],
    } as unknown as Tables;
    const s = queue(data, 'figures', 'sample', 'seed');
    expect(s).toHaveLength(2);
    expect(s.every((q) => q.status === 'agent_verified')).toBe(true);
  });
  it('agent_verified needs created_by agent', () => {
    expect(figureSchema.safeParse(agentRec('ok')).success).toBe(true);
    const human = { ...agentRec('x'), created_by: 'human', agent_model: null };
    expect(figureSchema.safeParse(human).success).toBe(false);
  });
});

import { isAgentBranch } from '@/lib/agents/evidence';

describe('agent branches', () => {
  it('covers the Historian pipeline and chronos-research-crew', () => {
    expect(isAgentBranch('agents/abbasid-caliphs-2026-12-28')).toBe(true);
    expect(isAgentBranch('research-crew/umayyad-caliphs-2026-12-29')).toBe(true);
    expect(isAgentBranch('feature/research-crew')).toBe(false);
    expect(isAgentBranch('main')).toBe(false);
  });
});
