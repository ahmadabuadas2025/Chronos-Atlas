import type { ColorToken } from '@/lib/design/tokens';
import { colors } from '@/lib/design/tokens';

export interface EraBandItem {
  id: string;
  label: string;
  /** Optional range text, e.g. "252–66 million years ago". */
  rangeLabel?: string;
  color: ColorToken;
  /** Share of the track (any positive number; bands are normalized). */
  weight: number;
}

/**
 * A row of era bands. Hovering or focusing a band widens it (flex-grow, GPU-friendly
 * enough for a handful of bands; reduced motion makes it instant).
 */
export function EraBandTrack({ bands, label }: { bands: EraBandItem[]; label: string }) {
  return (
    <ul aria-label={label} className="flex w-full gap-px">
      {bands.map((b) => (
        <li
          key={b.id}
          tabIndex={0}
          style={{ flexGrow: b.weight, borderTopColor: colors[b.color] }}
          className="group min-w-0 basis-0 border-t-4 bg-(--bg) px-2 py-1.5 outline-offset-[-2px] transition-[flex-grow] duration-300 ease-(--ease-archive) hover:grow-[3] focus-visible:grow-[3]"
        >
          <span className="t-label block truncate text-(--fg)">{b.label}</span>
          {b.rangeLabel ? (
            <span className="t-caption block truncate text-(--fg-muted)">{b.rangeLabel}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
