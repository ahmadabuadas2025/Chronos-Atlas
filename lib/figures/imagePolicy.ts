/**
 * Prophets are never shown as portraits or faces, and neither are the Prophet's companions.
 * Any image attached to such a record is dropped here, before it can reach a component; the
 * UI renders a calligraphic <Medallion> instead. `npm run validate:data` enforces the same
 * rule on the data.
 */
export interface FigureImageInput<TImage> {
  kind: string;
  is_companion?: boolean;
  image?: TImage | null;
}

export const neverPictured = (f: { kind: string; is_companion?: boolean }) =>
  f.kind === 'prophet' || f.is_companion === true;

export function imageForFigure<TImage>(figure: FigureImageInput<TImage>): TImage | null {
  if (neverPictured(figure)) return null;
  return figure.image ?? null;
}
