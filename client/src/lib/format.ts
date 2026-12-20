/** A no-break space, so a rand amount never splits across two lines. */
const NBSP = '\u00a0';

/** Formats whole rands the South African way: R1 500 000, with a true minus sign for losses. */
export function formatRand(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  const digits = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  const sign = amount < 0 && rounded > 0 ? '\u2212' : '';
  return `${sign}R${digits}`;
}

/** Formats a percentage with two decimals, for example 8.25%, with a true minus sign. */
export function formatPercent(value: number): string {
  const text = Math.abs(value).toFixed(2);
  return `${value < 0 && Number(text) > 0 ? '\u2212' : ''}${text}%`;
}

/** Describes a number of months as years and months, for example "3 years 4 months". */
export function formatMonths(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (rest > 0 || years === 0) parts.push(`${rest} ${rest === 1 ? 'month' : 'months'}`);
  return parts.join(' ');
}

/** Formats a YYYY-MM-DD date as, for example, 14 December 2026. */
export function formatDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Formats an ISO 8601 timestamp in the reader's time zone, such as 21 December 2026, 14:05. */
export function formatMoment(isoTimestamp: string): string {
  const moment = new Date(isoTimestamp);
  if (Number.isNaN(moment.getTime())) return isoTimestamp;
  return moment.toLocaleString('en-ZA', { dateStyle: 'long', timeStyle: 'short' });
}
