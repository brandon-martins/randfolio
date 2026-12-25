import { Printer } from 'lucide-react';
import { formatDate } from '../lib/format';
import { Button } from './Button';

/** Today's date as YYYY-MM-DD in the reader's own time zone. */
function isoToday(today: Date): string {
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

/** The properties of the heading that appears only on paper. */
export interface PrintHeadingProps {
  /** What the report is, such as "Portfolio report". */
  title: string;
  /** What it is about, such as the name of a deal. */
  subject?: string;
  /** The date to print; defaults to today. Tests pass a fixed one. */
  today?: Date;
}

/** A heading for the printed page: the product, what the report is, and the day it was made. */
export function PrintHeading({ title, subject, today = new Date() }: PrintHeadingProps) {
  return (
    <div className="mb-4 hidden border-b border-line pb-3 print:block">
      <p className="text-sm font-semibold tracking-wide text-ink-soft">RandFolio</p>
      <p className="text-3xl font-semibold">{title}</p>
      {subject ? <p className="text-xl">{subject}</p> : null}
      <p className="text-sm text-ink-soft">Prepared on {formatDate(isoToday(today))}</p>
    </div>
  );
}

/** The properties of the print button. */
export interface PrintButtonProps {
  /** The page title while printing, which most browsers offer as the name of the saved PDF. */
  documentTitle: string;
}

/** Opens the browser's print dialog, where "Save as PDF" is one of the destinations. */
export function PrintButton({ documentTitle }: PrintButtonProps) {
  const print = () => {
    const previous = document.title;
    document.title = documentTitle;
    window.addEventListener(
      'afterprint',
      () => {
        document.title = previous;
      },
      { once: true },
    );
    window.print();
  };
  return (
    <Button variant="secondary" onClick={print} className="print:hidden">
      <Printer size={16} />
      Print or save as PDF
    </Button>
  );
}
