/**
 * Honorifics are derived from a figure's data by one rule, never stored per person.
 *
 * Owner's decision (2026-12-18): honorifics for prophets only. The Prophet Muhammad takes ﷺ,
 * every other prophet عليه السلام. Companions (`is_companion`) and everyone else take none.
 */
export type Honorific = 'pbuh' | 'as';

export function honorificFor(f: { id: string; kind: string }): Honorific | null {
  if (f.kind !== 'prophet') return null;
  return f.id === 'muhammad' ? 'pbuh' : 'as';
}
