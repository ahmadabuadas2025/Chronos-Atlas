/**
 * Whole-dataset validation: the Zod schemas per record, plus the rules that span records
 * (unique ids, references, overlaps, religious rules). Pure: the CLI (`npm run validate:data`)
 * and the unit tests both call `validateDataset`.
 */
import type { z } from 'zod';
import { isReligiousRecord } from '@/lib/agents/evidence';
import { neverPictured } from '@/lib/figures/imagePolicy';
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

/** A localized text; `ar` is null only for imported names awaiting translation. */
export type Text = { en: string; ar: string | null; ar_reviewed: boolean };

/** All localized fields of a record, with their path (for the review sheet and checks). */
export function localizedFields(record: Record<string, unknown>, prefix = ''): [string, Text][] {
  const out: [string, Text][] = [];
  for (const [k, v] of Object.entries(record)) {
    if (!v || typeof v !== 'object') continue;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item && typeof item === 'object')
          out.push(...localizedFields(item as Record<string, unknown>, `${prefix}${k}.${i}.`));
      });
      continue;
    }
    const o = v as Record<string, unknown>;
    if (
      typeof o.en === 'string' &&
      (typeof o.ar === 'string' || o.ar === null) &&
      typeof o.ar_reviewed === 'boolean'
    )
      out.push([prefix + k, o as unknown as Text]);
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
    // A place's own citation and its region's dataset must be known sources too.
    for (const e of data.events) {
      const p = e.place;
      if (!p) continue;
      if ('source_id' in p.source)
        ref('sources', `events/${e.id}`, 'place.source', p.source.source_id);
      if (p.region) ref('sources', `events/${e.id}`, 'place.region', p.region.source_id);
    }
  }
  // Civilizations overview: linked polities and the parent exist (same continent).
  for (const c of data.civilizations_overview) {
    for (const p of c.polity_ids)
      ref('polities', `civilizations_overview/${c.id}`, 'polity_ids', p);
    if (c.parent) {
      ref('civilizations_overview', `civilizations_overview/${c.id}`, 'parent', c.parent);
      const parent = data.civilizations_overview.find((x) => x.id === c.parent);
      if (parent && parent.continent !== c.continent)
        errors.push(`civilizations_overview/${c.id}: parent is on another continent`);
    }
  }
  for (const s of data.border_snapshots)
    ref('polities', `border_snapshots/${s.id}`, 'polity_id', s.polity_id);
  for (const e of data.events) {
    e.polity_ids.forEach((p) => ref('polities', `events/${e.id}`, 'polity_ids', p));
    e.figure_ids.forEach((p) => ref('figures', `events/${e.id}`, 'figure_ids', p));
  }
  for (const f of data.figures) {
    f.polity_ids.forEach((p) => ref('polities', `figures/${f.id}`, 'polity_ids', p));
    f.reigns.forEach((r) => ref('polities', `figures/${f.id}`, 'reigns.polity_id', r.polity_id));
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
  // Deep-time stages: in time order (oldest first), no two starting together.
  {
    const starts = data.deep_time_stages.map((d) => timeValueYearsAgo(d.start));
    const seen = new Set<number>();
    data.deep_time_stages.forEach((d, i) => {
      // Only a moment (first light) shares its start with the stage that follows it.
      const prev = data.deep_time_stages[i - 1];
      if (seen.has(starts[i]!) && !(prev?.moment && starts[i - 1] === starts[i]))
        errors.push(`deep_time_stages/${d.id}: two stages start together`);
      seen.add(starts[i]!);
      if (i > 0 && starts[i]! > starts[i - 1]!)
        errors.push(`deep_time_stages/${d.id}: out of time order (oldest first)`);
    });
  }
  // Deep-time effects: links to events, routes between two sites, spans run forwards.
  {
    const sites = new Set(data.deep_time_effects.filter((e) => e.kind === 'site').map((e) => e.id));
    for (const e of data.deep_time_effects) {
      const from = `deep_time_effects/${e.id}`;
      ref('events', from, 'event_id', e.event_id);
      if (e.route)
        for (const id of [e.route.from, e.route.to])
          if (!sites.has(id)) errors.push(`${from}: route ${id} is not a site effect`);
      if (e.end && timeValueYearsAgo(e.end) > timeValueYearsAgo(e.start))
        errors.push(`${from}: ends before it starts`);
    }
  }
  // Stories: every step refers to a record; a story stays in one zone (world map or deep time).
  for (const st of data.stories) {
    const zones = new Set<string>();
    for (const step of st.steps) {
      const from = `stories/${st.id}`;
      ref(step.ref.table, from, `steps.${step.id}.ref`, step.ref.id);
      ref('polities', from, `steps.${step.id}.polity_id`, step.polity_id);
      const ev = step.ref.table === 'events' ? data.events.find((e) => e.id === step.ref.id) : null;
      const dt =
        step.ref.table === 'deep_time_stages'
          ? data.deep_time_stages.find((d) => d.id === step.ref.id)
          : null;
      const at =
        step.at ??
        (ev ? (ev.when.kind === 'point' ? ev.when.at : ev.when.start) : (dt?.start ?? null));
      zones.add(at && 'ago' in at ? 'deep' : 'world');
      if (step.camera && at && 'ago' in at)
        errors.push(`${from}: steps.${step.id}: a camera needs the world map (not deep time)`);
    }
    if (zones.size > 1) errors.push(`stories/${st.id}: steps mix deep time and recorded history`);
  }
  for (const m of data.muslim_rule)
    ref('polities', `muslim_rule/${m.id}`, 'polity_id', m.polity_id);
  for (const s of data.stats)
    if (s.scope.kind === 'polity') ref('polities', `stats/${s.id}`, 'scope.id', s.scope.id);
  for (const s of data.sacred_sequence)
    if (s.figure_id) ref('figures', `sacred_sequence/${s.id}`, 'figure_id', s.figure_id);
  for (const c of data.historical_capitals)
    c.capital_periods.forEach((p) =>
      p.polity_ids?.forEach((id) =>
        ref('polities', `historical_capitals/${c.id}`, 'capital_periods.polity_ids', id),
      ),
    );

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
  let missingArabic = 0;
  for (const name of Object.keys(tables) as TableName[]) {
    for (const r of data[name] as Record<string, unknown>[]) {
      for (const [path, t] of localizedFields(r)) {
        if (t.ar === null) missingArabic++;
        else if (!ARABIC_LETTER.test(t.ar))
          errors.push(`${name}/${String(r.id)}: ${path}.ar has no Arabic text`);
      }
    }
  }
  if (missingArabic)
    warnings.push(
      `${missingArabic} imported names have no Arabic yet (listed in docs/arabic-review.md)`,
    );

  // Event locations (a warning: many events have none yet; deep-time events have none).
  for (const e of data.events)
    if (e.place === null && !e.tags.includes('deep-time'))
      warnings.push(`events/${e.id}: no location yet (listed in docs/data-gaps.md)`);

  // 6. Religious rules.
  const figById = new Map(data.figures.map((f) => [f.id, f]));
  const noImage = (f: Figure | undefined) => !!f && neverPictured(f);
  for (const f of data.figures) {
    const who = f.kind === 'prophet' ? 'prophets' : 'companions';
    if (noImage(f) && f.image_id !== null)
      errors.push(`figures/${f.id}: ${who} are never shown as images (image_id must be null)`);
    if (noImage(f) && !f.religious) errors.push(`figures/${f.id}: ${who} are religious records`);
    if (/ﷺ|عليه السلام|رضي الله/.test(f.name.ar + f.name.en))
      errors.push(
        `figures/${f.id}: names carry no honorific; the UI derives it (lib/figures/honorific.ts)`,
      );
  }
  // Dating tiers and traditional places (lib/data/schema.ts datingRange, traditionalPlace).
  for (const f of data.figures) {
    const at = `figures/${f.id}`;
    const r = f.dating_range;
    if (f.dating === 'unknown' && (f.born || f.died || r))
      errors.push(`${at}: dating 'unknown' has no dates and no dating_range`);
    if (r && f.dating !== 'traditional')
      errors.push(`${at}: a dating_range is only for dating 'traditional'`);
    if (r && r.start > r.end) errors.push(`${at}: dating_range start is after its end`);
    if (r && !r.views.length && !r.via)
      errors.push(`${at}: a dating_range needs views or a relative (via)`);
    if (r && r.views.length && r.via)
      errors.push(`${at}: a dating_range has either its own views or a relative (via), not both`);
    if (r && r.views.length) {
      const lo = Math.min(...r.views.map((v) => v.start));
      const hi = Math.max(...r.views.map((v) => v.end));
      if (r.start !== lo || r.end !== hi)
        errors.push(`${at}: dating_range ${r.start}..${r.end} must cover its views (${lo}..${hi})`);
    }
    if (r?.via) {
      const rel = figById.get(r.via.figure_id)?.dating_range;
      if (!rel) errors.push(`${at}: dated via ${r.via.figure_id}, who has no dating_range`);
      else if (rel.start !== r.start || rel.end !== r.end)
        errors.push(
          `${at}: dated via ${r.via.figure_id}, so its range is ${rel.start}..${rel.end}`,
        );
    }
    const used = [
      ...(r?.views.map((v) => v.source_id) ?? []),
      ...(r?.via ? [r.via.source_id] : []),
      ...f.traditional_places.map((p) => p.source_id),
    ];
    for (const id of used)
      if (!f.source_ids.includes(id)) errors.push(`${at}: cites ${id}, missing from source_ids`);
    const ids = new Set<string>();
    for (const p of f.traditional_places) {
      if (ids.has(p.id)) errors.push(`${at}: place ${p.id} twice`);
      ids.add(p.id);
      if (p.basis === 'quran' && (!p.quran_refs.length || p.certainty !== 'medium'))
        errors.push(
          `${at}: place ${p.id} named in the Qur'an needs quran_refs and medium certainty`,
        );
      if (p.basis === 'tradition' && p.certainty !== 'low')
        errors.push(`${at}: place ${p.id} from tradition only is low certainty`);
      if (p.coords.wikidata.length === 2 && !p.note)
        errors.push(`${at}: place ${p.id} at a midpoint needs a note saying so`);
    }
  }
  for (const im of data.images)
    if (im.subject.kind === 'figure' && noImage(figById.get(im.subject.id)))
      errors.push(`images/${im.id}: depicts ${im.subject.id}, a prophet or companion`);
  for (const name of ['events', 'figures', 'documents', 'sacred_sequence'] as const) {
    for (const r of data[name] as { id: string; religious: boolean; review_status: string }[]) {
      if (
        isReligiousRecord(name, r as unknown as Record<string, unknown>) &&
        r.review_status === 'agent_verified'
      )
        errors.push(
          `${name}/${r.id}: religious records are never agent-verified (draft until a person approves)`,
        );
      if (r.religious && r.review_status !== 'approved')
        warnings.push(
          `${name}/${r.id}: religious record not approved yet (hidden when publishing)`,
        );
    }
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
