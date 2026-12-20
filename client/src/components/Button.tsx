import type { ButtonHTMLAttributes } from 'react';

/** The properties of a button. */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` is the one main action on a card; `secondary` is any other; `danger` deletes. */
  variant?: 'primary' | 'secondary' | 'danger';
}

const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'bg-surface text-ink ring-1 ring-line-strong hover:bg-surface-muted',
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
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}
