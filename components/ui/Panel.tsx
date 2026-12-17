import type { ReactNode } from 'react';
import { surfaces, type Surface } from '@/lib/design/tokens';

export interface PanelProps {
  title?: ReactNode;
  surface?: Surface;
  as?: 'section' | 'aside' | 'div';
  className?: string;
  children: ReactNode;
  /** Accessible name when there is no visible title. */
  label?: string;
}

/** A framed archive panel with an engraved title over a double rule. */
export function Panel({
  title,
  surface = 'dark',
  as: Tag = 'section',
  className = '',
  children,
  label,
}: PanelProps) {
  return (
    <Tag
      aria-label={label}
      className={`${surfaces[surface].className} border border-(--line) p-5 ${className}`}
    >
      {title ? (
        <>
          <h2 className="t-display-md text-(--fg)">{title}</h2>
          <hr className="rule-double my-3" />
        </>
      ) : null}
      {children}
    </Tag>
  );
}
