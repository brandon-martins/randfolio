import type { ReactNode } from 'react';

/** The properties of a card. */
export interface CardProps {
  /** What goes inside the card. */
  children: ReactNode;
  /** Extra classes for spacing or layout. */
  className?: string;
}

/** A white rounded panel on the tinted page background. */
export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-line print:break-inside-avoid print:shadow-none ${className}`}
    >
      {children}
    </div>
  );
}
