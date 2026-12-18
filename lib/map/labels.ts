/**
 * Label placement: greedy, largest polity first; a label is dropped if its box would overlap
 * one already placed, or leave the viewport. Boxes are in screen pixels.
 */

export interface LabelCandidate {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Higher places first (we use area). */
  priority: number;
}

export interface PlacedLabel extends LabelCandidate {
  left: number;
  top: number;
}

const PAD = 4;

export function placeLabels(
  candidates: readonly LabelCandidate[],
  viewport: { width: number; height: number },
  max = 80,
): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  for (const c of [...candidates].sort((a, b) => b.priority - a.priority)) {
    if (placed.length >= max) break;
    const left = c.x - c.width / 2;
    const top = c.y - c.height / 2;
    if (
      left < PAD ||
      top < PAD ||
      left + c.width > viewport.width - PAD ||
      top + c.height > viewport.height - PAD
    )
      continue;
    const hit = placed.some(
      (p) =>
        left < p.left + p.width + PAD &&
        p.left < left + c.width + PAD &&
        top < p.top + p.height + PAD &&
        p.top < top + c.height + PAD,
    );
    if (!hit) placed.push({ ...c, left, top });
  }
  return placed;
}
