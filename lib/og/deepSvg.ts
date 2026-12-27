import { agoToFraction, decadeTicks, FULL_VIEW } from '@/lib/deepTime/scale';

/**
 * The deep-time panel of an Open Graph image (pure): the page's own log scale from the Big
 * Bang to 5000 BCE with the eon and era bands from the data, a dot per sourced event, ticks
 * at the powers of ten and the moment marked in gold. Mirrored in Arabic (time runs right to
 * left). No text: the title beside it names the moment.
 */
export function deepSvg({
  width,
  height,
  eras,
  events,
  yearsAgo,
  rtl,
  colors,
}: {
  width: number;
  height: number;
  eras: { from: number; to: number; color: string }[];
  events: number[];
  yearsAgo: number;
  rtl: boolean;
  colors: { panel: string; line: string; dot: string; moment: string; momentLine: string };
}): string {
  const pad = 48;
  const span = width - pad * 2;
  const x = (ago: number) => {
    const f = Math.min(1, Math.max(0, agoToFraction(ago)));
    return rtl ? width - pad - f * span : pad + f * span;
  };
  const band = { y: height / 2 - 60, h: 90 };
  const axisY = band.y + band.h + 22;
  const parts: string[] = [`<rect width="${width}" height="${height}" fill="${colors.panel}"/>`];
  for (const e of eras) {
    const a = x(e.from);
    const b = x(e.to);
    parts.push(
      `<rect x="${Math.min(a, b).toFixed(1)}" y="${band.y}" width="${Math.abs(b - a).toFixed(1)}" height="${band.h}" fill="${e.color}" fill-opacity="0.55" stroke="${colors.panel}" stroke-width="2"/>`,
    );
  }
  parts.push(
    `<line x1="${pad}" y1="${axisY}" x2="${width - pad}" y2="${axisY}" stroke="${colors.line}" stroke-width="2"/>`,
  );
  for (const [ago] of decadeTicks(FULL_VIEW))
    parts.push(
      `<line x1="${x(ago).toFixed(1)}" y1="${axisY - 8}" x2="${x(ago).toFixed(1)}" y2="${axisY + 8}" stroke="${colors.line}" stroke-width="2"/>`,
    );
  for (const ago of events)
    parts.push(`<circle cx="${x(ago).toFixed(1)}" cy="${axisY + 28}" r="5" fill="${colors.dot}"/>`);
  const mx = x(yearsAgo);
  parts.push(
    `<line x1="${mx.toFixed(1)}" y1="${band.y - 46}" x2="${mx.toFixed(1)}" y2="${axisY + 48}" stroke="${colors.momentLine}" stroke-width="3"/>`,
    `<path d="M${mx.toFixed(1)} ${band.y - 66} l14 14 l-14 14 l-14 -14 z" fill="${colors.moment}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`;
}
