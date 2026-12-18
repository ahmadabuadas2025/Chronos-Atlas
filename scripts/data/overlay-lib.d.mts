/** Types for overlay-lib.mjs (used by its tests). */
export function fromWorldMercator(x: number, y: number): [number, number];
export function simplify(points: number[][], tolerance: number): number[][];
export function quantize(points: number[][], digits: number): number[][];
export function noYearZero(y: number): number;
export function chain<T extends { points: number[][] }>(
  segments: T[],
  keyOf: (s: T) => string,
): T[];
export function parseCsv(text: string): string[][];
export interface UrbanRow {
  city: string;
  country: string;
  lat: number;
  lon: number;
  certainty: string;
  pop: [number, number][];
}
export function parseUrbanCsv(text: string): UrbanRow[] | null;
