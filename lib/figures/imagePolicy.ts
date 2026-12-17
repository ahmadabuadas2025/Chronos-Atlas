/**
 * Prophets are never shown as portraits or faces. Any image attached to a
 * prophet record is dropped here, before it can reach a component; the UI
 * renders a calligraphic <Medallion> instead.
 */
export interface FigureImageInput<TImage> {
  kind: string;
  image?: TImage | null;
}

export function imageForFigure<TImage>(figure: FigureImageInput<TImage>): TImage | null {
  if (figure.kind === 'prophet') return null;
  return figure.image ?? null;
}
