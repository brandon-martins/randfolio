import { ChevronDown, type LucideIcon } from 'lucide-react';

/** The properties of the label inside a details summary. */
export interface SummaryLabelProps {
  /** The icon before the words. It is decoration only. */
  icon: LucideIcon;
  /** The words. */
  children: string;
}

/**
 * The content of a `summary` element: an icon, the words and a chevron that turns when the
 * panel opens. The parent `details` needs the `group` class and the `summary` needs the
 * classes in `SUMMARY_CLASSES`.
 */
export function SummaryLabel({ icon: Icon, children }: SummaryLabelProps) {
  return (
    <>
      <span className="flex items-center gap-3">
        <Icon size={20} className="text-brand-link" />
        {children}
      </span>
      <ChevronDown size={20} className="shrink-0 transition-transform group-open:rotate-180" />
    </>
  );
}

/** The classes for a `summary` that holds a `SummaryLabel`. */
export const SUMMARY_CLASSES =
  'flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden';
