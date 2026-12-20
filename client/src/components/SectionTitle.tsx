import type { LucideIcon } from 'lucide-react';

/** The properties of a section title. */
export interface SectionTitleProps {
  /** The icon shown in a soft circle before the words. It is decoration only. */
  icon: LucideIcon;
  /** The heading text; this is what screen readers announce. */
  children: string;
  /** An id, so a region can be labelled by the heading. */
  id?: string;
}

/** A section heading with a small icon, so the cards are easy to tell apart at a glance. */
export function SectionTitle({ icon: Icon, children, id }: SectionTitleProps) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-xl font-semibold">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
        <Icon size={20} />
      </span>
      {children}
    </h2>
  );
}
