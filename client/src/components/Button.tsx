import type { ButtonHTMLAttributes } from 'react';

/** The properties of a button. */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * `primary` is the one main action on a card; `secondary` is any other. `danger-quiet` starts a
   * delete and turns red when pointed at; `danger` confirms it.
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'danger-quiet';
}

const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'bg-surface text-ink ring-1 ring-line-strong hover:bg-surface-hover',
  'danger-quiet':
    'bg-surface text-ink ring-1 ring-line-strong hover:bg-danger-soft hover:text-danger-strong hover:ring-danger-line',
  danger: 'bg-red-800 text-white hover:bg-red-900',
} as const;

/** A rounded button with a comfortable touch target and a dimmed disabled state. */
export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}
