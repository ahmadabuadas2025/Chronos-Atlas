import type { ButtonHTMLAttributes, Ref } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

const base =
  't-label inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-4 transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-(--accent) text-(--on-accent) hover:bg-(--accent-strong) disabled:hover:bg-(--accent)',
  secondary:
    'border border-(--control-line) text-(--fg) hover:border-(--accent) hover:text-(--accent)',
  ghost: 'text-(--accent) underline-offset-4 hover:underline',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return <button type={type} className={`${base} ${variants[variant]} ${className}`} {...props} />;
}
