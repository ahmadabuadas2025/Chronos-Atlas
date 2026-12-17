/** Engraved compass rose. Decorative; the accessible name lives on the surrounding link. */
export function CompassLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
    >
      <circle cx="24" cy="24" r="21" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="17.5" strokeWidth="0.6" strokeDasharray="1 2" />
      <path
        d="M24 4 L27.5 24 L24 44 L20.5 24 Z"
        strokeWidth="1"
        fill="currentColor"
        fillOpacity="0.25"
      />
      <path d="M4 24 L24 20.5 L44 24 L24 27.5 Z" strokeWidth="1" />
      <path d="M24 4 L27.5 24 L20.5 24 Z" fill="currentColor" stroke="none" />
      <circle cx="24" cy="24" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}
