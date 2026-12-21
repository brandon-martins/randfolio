import { Info } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';

/** The small round "i" used for every informational note, so they all look the same. */
export function InfoBadge({ className = '' }: { className?: string }) {
  return <Info className={`size-4.5 shrink-0 rounded-full bg-brand text-white ${className}`} />;
}

/** The properties of an info note. */
export interface InfoNoteProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** What the note says. */
  children: ReactNode;
  /**
   * `inline` is a small line of explanation under something; `box` is a tinted panel for a
   * message the person should not miss, such as a setting that was changed.
   */
  variant?: 'inline' | 'box';
}

/** A note with the info badge. A box is announced as a note; an inline line is just text. */
export function InfoNote({ children, variant = 'inline', className = '', ...rest }: InfoNoteProps) {
  if (variant === 'box') {
    return (
      <div
        role="note"
        className={`flex items-start gap-3 rounded-xl border border-brand-line bg-brand-soft p-3 text-sm text-ink ${className}`}
        {...rest}
      >
        <InfoBadge className="mt-0.5" />
        <div className="min-w-0">{children}</div>
      </div>
    );
  }
  return (
    <div className={`flex items-start gap-2 text-xs text-ink-soft ${className}`} {...rest}>
      <InfoBadge />
      <p>{children}</p>
    </div>
  );
}
