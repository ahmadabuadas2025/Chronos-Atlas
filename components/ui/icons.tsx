const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const;

export function SearchIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 L21 21" />
    </svg>
  );
}

export function MenuIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}

export function CloseIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M5 5l14 14M19 5L5 19" />
    </svg>
  );
}

export function PlusIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M12 5 V19 M5 12 H19" />
    </svg>
  );
}

export function MinusIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M5 12 H19" />
    </svg>
  );
}

/** Motion setting: three arcs of a ripple. */
export function MotionIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <circle cx="6" cy="12" r="1.6" />
      <path d="M10 8.5a5 5 0 0 1 0 7M13.5 6a8.5 8.5 0 0 1 0 12M17 3.5a12 12 0 0 1 0 17" />
    </svg>
  );
}

/** Stories: an open book. */
export function BookIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" />
      <path d="M12 6.5v13" />
    </svg>
  );
}

/**
 * A chevron pointing to the reading direction's end (`to="end"`: next, forward, into) or start
 * (`to="start"`: previous, back). Mirrored in RTL, like every directional icon (data-directional).
 */
export function ChevronIcon({
  to = 'end',
  className = 'size-4',
}: {
  to?: 'start' | 'end';
  className?: string;
}) {
  return (
    <svg {...svgProps} className={`${className} rtl:-scale-x-100`} data-directional={to}>
      <path d={to === 'end' ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
    </svg>
  );
}
