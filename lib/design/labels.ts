import { countForms, ui } from '@/lib/i18n/catalog';
import type { CountForms, LocalizedText } from '@/lib/i18n/text';

/** Built-in component strings. The text lives in messages/{en,ar}.json. */
export const certaintyLevels = ['high', 'medium', 'low', 'traditional'] as const;
export type Certainty = (typeof certaintyLevels)[number];

const byLevel = (field: 'label' | 'hint') =>
  Object.fromEntries(certaintyLevels.map((l) => [l, ui(`certainty.${l}.${field}`)])) as Record<
    Certainty,
    LocalizedText
  >;

export const certaintyLabel = byLevel('label');
export const certaintyHint = byLevel('hint');

export const sourceCountForms: CountForms = countForms('count.sources');

export const uiLabels = {
  noData: ui('noData'),
  range: ui('ui.range'),
  credit: ui('ui.credit'),
  license: ui('ui.license'),
  source: ui('ui.source'),
} satisfies Record<string, LocalizedText>;
