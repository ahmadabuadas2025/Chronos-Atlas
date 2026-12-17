/**
 * Whole-dataset validation: the Zod schemas per record, plus the rules that span records
 * (unique ids, references, overlaps, religious rules). Pure: the CLI (`npm run validate:data`)
 * and the unit tests both call `validateDataset`.
 */
import type { z } from 'zod';
import { MAX_YEARS_AGO } from '@/lib/time/types';
import {
  tables,
  timeValueYearsAgo,
  type Dataset,
  type Figure,
  type TableName,
  type When,
} from './schema';

export interface ValidationReport {
  errors: string[];
  warnings: string[];
}

export interface ValidateOptions {
  /** Feature ids present in each LOD file (borders-lod0/1/2); every snapshot must be in all. */
  geoFeatureIds?: Record<string, Set<string>>;
}

const ARABIC_LETTER = /[؀-ۿ]/;

/** Honorific rules: ﷺ for Muhammad only, عليه السلام other prophets, رضي الله عنه/عنها companions. */
export function honorificProblem(
  f: Pick<Figure, 'id' | 'kind' | 'gender' | 'honorific'>,
): string | null {
  if (f.honorific === 'pbuh' && !(f.kind === 'prophet' && f.id === 'muhammad'))
    return 'ﷺ (pbuh) is used for the Prophet Muhammad only';
  if (f.kind === 'prophet') {
    if (f.id === 'muhammad' && f.honorific !== 'pbuh') return 'the Prophet Muhammad takes ﷺ (pbuh)';
    if (f.id !== 'muhammad' && f.honorific !== 'as') return 'prophets take عليه السلام (as)';
    return null;
  }
  if (f.kind === 'companion') {
    const want = f.gender === 'female' ? 'ra_f' : 'ra';
    return f.honorific === want
      ? null
      : `companions take ${want === 'ra' ? 'رضي الله عنه (ra)' : 'رضي الله عنها (ra_f)'}`;
  }
  return f.honorific === null ? null : 'only prophets and companions carry an honorific';
}

/** All localized fields of a record, with their path (for the review sheet and checks). */
export function localizedFields(
  record: Record<string, unknown>,
  prefix = '',
): [string, { en: string; ar: string; ar_reviewed: boolean }][] {
  const out: [string, { en: string; ar: string; ar_reviewed: boolean }][] = [];
  for (const [k, v] of Object.entries(record)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const o = v as Record<string, unknown>;
    if (typeof o.en === 'string' && typeof o.ar === 'string' && typeof o.ar_reviewed === 'boolean')
      out.push([prefix + k, o as { en: string; ar: string; ar_reviewed: boolean }]);
    else out.push(...localizedFields(o, `${prefix}${k}.`));
  }
  return out;
}

const whenBounds = (w: When): [number, number] =>
  w.kind === 'point'
    ? [timeValueYearsAgo(w.at, 'earliest'), timeValueYearsAgo(w.at, 'latest')]
    : [timeValueYearsAgo(w.start, 'earliest'), timeValueYearsAgo(w.end, 'latest')];

export function validateDataset(
  raw: Record<TableName, unknown>,
  opts: ValidateOptions = {},
): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Schemas, record by record (so one bad record names itself).
  const data = {} as Dataset;
  for (const name of Object.keys(tables) as TableName[]) {
    const rows = raw[name];
    if (!Array.isArray(rows)) {
      errors.push(`${name}: not an array`);
      (data as unknown as Record<string, unknown[]>)[name] = [];
      continue;
    }
    const item = (tables[name] as unknown as z.ZodArray<z.ZodType>).element;
    const ok: unknown[] = [];
    rows.forEach((row, i) => {
      const r = item.safeParse(row);
      const id = (row as { id?: string })?.id ?? `#${i}`;
      if (r.success) ok.push(r.data);
      else
        for (const issue of r.error.issues)
          errors.push(`${name}/${id}: ${issue.path.join('.') || '(record)'}: ${issue.message}`);
    });
    (data as unknown as Record<string, unknown[]>)[name] = ok;
  }

  // 2. Unique ids per table.
  const ids = {} as Record<TableName, Set<string>>;
  for (const name of Object.keys(tables) as TableName[]) {
    ids[name] = new Set();
    for (const r of data[name] as { id: string }[]) {
      if (ids[name].has(r.id)) errors.push(`${name}/${r.id}: duplicate id`);
      ids[name].add(r.id);
    }
  }

  // 3. References.
  const ref = (table: TableName, from: string, field: string, id: string | null | undefined) => {
    if (id != null && !ids[table].has(id))
      errors.push(`${from}: ${field} "${id}" not found in ${table}`);
  };
  for (const name of Object.keys(tables) as TableName[]) {
    if (name === 'sources') continue;
    for (const r of data[name] as { id: string; source_ids: string[] }[])
      for (const s of r.source_ids) ref('sources', `${name}/${r.id}`, 'source_ids', s);
  }
  for (const s of data.border_snapshots)
    ref('polities', `border_snapshots/${s.id}`, 'polity_id', s.polity_id);
  for (const e of data.events) {
    e.polity_ids.forEach((p) => ref('polities', `events/${e.id}`, 'polity_ids', p));
    e.figure_ids.forEach((p) => ref('figures', `events/${e.id}`, 'figure_ids', p));
  }
  for (const f of data.figures) {
    f.polity_ids.forEach((p) => ref('polities', `figures/${f.id}`, 'polity_ids', p));
    ref('images', `figures/${f.id}`, 'image_id', f.image_id);
  }
  for (const d of data.documents)
    ref('figures', `documents/${d.id}`, 'author_figure_id', d.author_figure_id);
  const subjectTable = {
    figure: 'figures',
    event: 'events',
    polity: 'polities',
    document: 'documents',
  } as const;
  for (const im of data.images)
    ref(subjectTable[im.subject.kind], `images/${im.id}`, 'subject', im.subject.id);
  for (const c of data.country_periods)
    ref('polities', `country_periods/${c.id}`, 'polity_id', c.polity_id);
  for (const s of data.stats)
    if (s.scope.kind === 'polity') ref('polities', `stats/${s.id}`, 'scope.id', s.scope.id);
  for (const s of data.sacred_sequence)
    ref('figures', `sacred_sequence/${s.id}`, 'figure_id', s.figure_id);

  // 4. Border snapshots: inside their polity's validity, never overlapping per polity.
  const polityById = new Map(data.polities.map((p) => [p.id, p]));
  const byPolity = new Map<string, typeof data.border_snapshots>();
  for (const s of data.border_snapshots) {
    const p = polityById.get(s.polity_id);
    if (p && (s.valid.start < p.valid.start || s.valid.end > p.valid.end))
      errors.push(
        `border_snapshots/${s.id}: ${s.valid.start}…${s.valid.end} is outside ${p.id} (${p.valid.start}…${p.valid.end})`,
      );
    byPolity.set(s.polity_id, [...(byPolity.get(s.polity_id) ?? []), s]);
  }
  for (const [pid, snaps] of byPolity) {
    const sorted = [...snaps].sort((a, b) => a.valid.start - b.valid.start);
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i - 1]!;
      const b = sorted[i]!;
      if (b.valid.start <= a.valid.end)
        errors.push(`border_snapshots: ${pid} has overlapping ${a.id} and ${b.id}`);
    }
  }
  if (opts.geoFeatureIds) {
    for (const [file, set] of Object.entries(opts.geoFeatureIds))
      for (const s of data.border_snapshots)
        if (!set.has(s.feature_id))
          errors.push(`border_snapshots/${s.id}: feature "${s.feature_id}" missing from ${file}`);
  }

  // 5. Text: every localized field has real Arabic (the schema already requires both languages).
  for (const name of Object.keys(tables) as TableName[]) {
    for (const r of data[name] as Record<string, unknown>[]) {
      for (const [path, t] of localizedFields(r))
        if (!ARABIC_LETTER.test(t.ar))
          errors.push(`${name}/${String(r.id)}: ${path}.ar has no Arabic text`);
    }
  }

  // 6. Religious rules.
  const figById = new Map(data.figures.map((f) => [f.id, f]));
  const noImage = (f: Figure | undefined) =>
    !!f && (f.kind === 'prophet' || f.kind === 'companion');
  for (const f of data.figures) {
    const h = honorificProblem(f);
    if (h) errors.push(`figures/${f.id}: ${h}`);
    if (noImage(f) && f.image_id !== null)
      errors.push(`figures/${f.id}: ${f.kind}s are never shown as images (image_id must be null)`);
    if ((f.kind === 'prophet' || f.kind === 'companion') && !f.religious)
      errors.push(`figures/${f.id}: ${f.kind} records are religious`);
    if (/ﷺ|عليه السلام|رضي الله/.test(f.name.ar + f.name.en))
      errors.push(`figures/${f.id}: names carry no honorific; the UI adds it from "honorific"`);
  }
  for (const im of data.images)
    if (im.subject.kind === 'figure' && noImage(figById.get(im.subject.id)))
      errors.push(`images/${im.id}: depicts ${im.subject.id}, a prophet or companion`);
  for (const name of ['events', 'figures', 'documents', 'sacred_sequence'] as const) {
    for (const r of data[name] as { id: string; religious: boolean; review_status: string }[])
      if (r.religious && r.review_status !== 'approved')
        warnings.push(
          `${name}/${r.id}: religious record not approved yet (hidden when publishing)`,
        );
  }
  for (const s of data.sacred_sequence)
    if (!s.reviewed_by) warnings.push(`sacred_sequence/${s.id}: no reviewed_by yet`);
  const orders = data.sacred_sequence.map((s) => s.order);
  if (new Set(orders).size !== orders.length) errors.push('sacred_sequence: duplicate order');

  // 7. Dates: inside the timeline (schemas check each value; here the ranges of spans).
  for (const e of data.events) {
    const [older, younger] = whenBounds(e.when);
    if (older < younger) errors.push(`events/${e.id}: range runs backwards`);
    if (older > MAX_YEARS_AGO)
      errors.push(`events/${e.id}: range reaches before the start of the timeline`);
  }

  return { errors, warnings };
}
