import { z } from 'zod';
import raw from '@/data/deep-time.json';
import { certaintyLevels } from '@/lib/design/labels';
import { colors, type ColorToken } from '@/lib/design/tokens';
import { MAX_YEARS_AGO, ZONE_BOUNDARY_YEARS_AGO } from '@/lib/time/types';

const localized = z.object({ en: z.string().min(1), ar: z.string().min(1) });

const source = z.object({
  title: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  accessed: z.number().int().min(2000).max(2100),
});

const yearsAgo = z.number().gt(ZONE_BOUNDARY_YEARS_AGO).lte(MAX_YEARS_AGO);

export const deepTimeMarkerSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    yearsAgo,
    // A published range may reach past the track (13.787 ± 0.020 Ga); only the central value is placed.
    range: z.object({ min: z.number().positive(), max: z.number().positive() }).nullable(),
    label: localized,
    certainty: z.enum(certaintyLevels),
    sources: z.array(source).min(1),
    note: z.string().optional(),
    ar_reviewed: z.boolean(),
  })
  .refine((m) => !m.range || (m.range.min <= m.yearsAgo && m.yearsAgo <= m.range.max), {
    message: 'central value must lie inside its range',
  });

export const deepTimeEraSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    /** Older bound, years ago. */
    from: z.number().lte(MAX_YEARS_AGO),
    /** Younger bound, years ago (the last era ends at the 5000 BCE seam). */
    to: z.number().gte(ZONE_BOUNDARY_YEARS_AGO),
    label: localized,
    color: z.enum(Object.keys(colors) as [ColorToken, ...ColorToken[]]),
    sources: z.array(source).min(1),
    note: z.string().optional(),
    ar_reviewed: z.boolean(),
  })
  .refine((e) => e.from > e.to, { message: 'from must be older than to' });

export const deepTimeSchema = z.object({
  $comment: z.string().optional(),
  eras: z.array(deepTimeEraSchema).min(1),
  markers: z.array(deepTimeMarkerSchema),
});

export type DeepTimeMarker = z.infer<typeof deepTimeMarkerSchema>;
export type DeepTimeEra = z.infer<typeof deepTimeEraSchema>;

/** Validated at import: a bad data file fails the build, not the page. */
export const deepTime = deepTimeSchema.parse(raw);
