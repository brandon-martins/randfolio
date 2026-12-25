import type { ReactNode } from 'react';

/** The properties of a page's title row. */
export interface PageHeaderProps {
  /** The page's title. It is the page's one level-one heading. */
  title: string;
  /** What sits beside the title, such as a button. It wraps below the title on a narrow screen. */
  children?: ReactNode;
}

/**
 * The title of a page with its action beside it. The title is left off paper, where the report's
 * own heading stands in for it.
 */
export function PageHeader({ title, children }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-4xl font-semibold print:hidden">{title}</h1>
      {children}
    </div>
  );
}
