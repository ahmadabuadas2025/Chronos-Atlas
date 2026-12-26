export const MAX_PARTS: number;
export function outerRings(encoded: number[][][]): number[][][];
export function matchParts(a: number[][][], b: number[][][]): number[] | null;
export function consecutivePairs(
  feats: { id: string; polity: string; s: number; e: number }[],
  next: (y: number) => number,
): [string, string][];
