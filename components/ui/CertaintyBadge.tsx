import type { Locale } from '@/i18n/routing';
import { certaintyHint, certaintyLabel, type Certainty } from '@/lib/design/labels';

/** Line sample matching the map's border style for each level. */
function CertaintyGlyph({ level }: { level: Certainty }) {
  const common = { stroke: 'currentColor', strokeWidth: 2, fill: 'none' } as const;
  return (
    <svg viewBox="0 0 28 12" className="h-3 w-7 shrink-0" aria-hidden="true" focusable="false">
      {level === 'high' && <line x1="1" y1="6" x2="27" y2="6" {...common} />}
      {level === 'medium' && (
        <line x1="1" y1="6" x2="27" y2="6" strokeDasharray="5 3" {...common} />
      )}
      {level === 'low' && (
        <>
          <line
            x1="1"
            y1="6"
            x2="27"
            y2="6"
            strokeDasharray="1.5 3"
            strokeLinecap="round"
            {...common}
          />
          <path
            d="M4 11 L9 1 M12 11 L17 1 M20 11 L25 1"
            strokeWidth="0.8"
            stroke="currentColor"
            opacity="0.6"
          />
        </>
      )}
      {level === 'traditional' && <circle cx="14" cy="6" r="4.2" {...common} />}
    </svg>
  );
}

export interface CertaintyBadgeProps {
  level: Certainty;
  locale: Locale;
  /** Show the one-line explanation next to the label. */
  detailed?: boolean;
}

export function CertaintyBadge({ level, locale, detailed = false }: CertaintyBadgeProps) {
  const label = certaintyLabel[level][locale];
  const hint = certaintyHint[level][locale];
  return (
    <span
      className="t-caption inline-flex items-center gap-2 border border-(--control-line) px-2 py-0.5 text-(--fg)"
      title={hint}
    >
      <CertaintyGlyph level={level} />
      <span>{label}</span>
      {detailed ? <span className="text-(--fg-muted)">· {hint}</span> : null}
    </span>
  );
}
