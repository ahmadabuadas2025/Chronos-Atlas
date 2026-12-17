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
