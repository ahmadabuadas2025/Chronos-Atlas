import type { ButtonHTMLAttributes, ReactNode } from 'react';

const shape =
  'inline-flex min-h-11 items-center whitespace-nowrap rounded-full border font-(family-name:--font-body)';
const sizes = {
  md: 'px-3.5 text-base',
  sm: 'px-2.5 text-[0.9375rem]',
} as const;

interface ToggleChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  pressed: boolean;
  size?: keyof typeof sizes;
  children: ReactNode;
}

/** A toggle chip (aria-pressed), e.g. the focus modes. */
export function Chip({
  pressed,
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ToggleChipProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={`${shape} ${sizes[size]} border-(--control-line) text-(--fg) transition-colors duration-200 hover:border-(--accent) aria-pressed:border-(--accent) aria-pressed:bg-(--accent) aria-pressed:text-(--on-accent) ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** A non-interactive tag. */
export function Tag({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`t-caption inline-flex items-center rounded-full border border-(--line) px-3 py-0.5 text-(--fg-muted) ${className}`}
    >
      {children}
    </span>
  );
}
