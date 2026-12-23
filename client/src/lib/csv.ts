import { analyseDeal, analyseProperty } from '@randfolio/core';
import type { SavedDeal, SavedProperty } from './api';
import { toXlsx } from './xlsx';

/** One value in a CSV row. A number is written as it is; null is an empty cell. */
export type CsvCell = string | number | null;

/**
 * How a file is written for the reader's spreadsheet. Excel on a computer set to a comma decimal
 * mark (South Africa's usual Windows setting) splits columns at semicolons and reads 9,6 as a
 * number, so a file with commas lands in one column and 9.6 is read as text.
 */
export interface CsvFormat {
  /** What separates one cell from the next. */
  delimiter: ',' | ';';
  /** What separates the whole part of a number from its decimals. */
  decimalMark: '.' | ',';
}

/** The format for a point decimal mark, which is what most of the world's spreadsheets expect. */
export const POINT_FORMAT: CsvFormat = { delimiter: ',', decimalMark: '.' };

/** The format for a comma decimal mark. */
export const COMMA_FORMAT: CsvFormat = { delimiter: ';', decimalMark: ',' };

/** Picks the format from the decimal mark of the reader's own language setting. */
export function csvFormatFor(locale?: string): CsvFormat {
  const mark = new Intl.NumberFormat(locale)
    .formatToParts(1.1)
    .find((part) => part.type === 'decimal')?.value;
  return mark === ',' ? COMMA_FORMAT : POINT_FORMAT;
}

/** Written first so Excel reads the file as UTF-8 instead of guessing. */
const BYTE_ORDER_MARK = '\uFEFF';

/** Characters that make a spreadsheet read a text cell as a formula. */
const FORMULA_STARTS = new Set(['=', '+', '-', '@', '\t', '\r']);

/**
 * Writes one value as a CSV field. Text that would be read as a formula (starting with `=`, `+`,
 * `-`, `@`, a tab or a return) gets a leading apostrophe, so a property called `=1+1` stays text;
 * numbers are never touched, so a loss keeps its minus sign. Text with the delimiter, a quote or
 * a line break is wrapped in quotes, with each quote doubled.
 */
export function csvField(cell: CsvCell, format: CsvFormat = POINT_FORMAT): string {
  if (cell === null) return '';
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? String(cell).replace('.', format.decimalMark) : '';
  }
  const first = cell.charAt(0);
  const text = FORMULA_STARTS.has(first) ? `'${cell}` : cell;
  return text.includes(format.delimiter) || /["\r\n]/.test(text)
    ? `"${text.replaceAll('"', '""')}"`
    : text;
}

/** Builds a whole CSV file: a heading row, then one row per record, with Windows line endings. */
export function toCsv(
  headings: readonly string[],
  rows: readonly (readonly CsvCell[])[],
  format: CsvFormat = POINT_FORMAT,
): string {
  const lines = [headings, ...rows].map((row) =>
    row.map((cell) => csvField(cell, format)).join(format.delimiter),
  );
  return `${BYTE_ORDER_MARK}${lines.join('\r\n')}\r\n`;
}

/** The headings of the deals file: plain words with the unit in brackets. */
export const DEAL_HEADINGS = [
  'Name',
  'Purchase price (R)',
  'Deposit (R)',
  'Other buying costs (R)',
  'Bond interest rate (% a year)',
  'Bond term (years)',
  'Monthly rent (R)',
  'Monthly costs (R)',
  'Rent growth (% a year)',
  'Cost increase (% a year)',
  'Property value growth (% a year)',
  'Interest rate rise tested (percentage points)',
  'Monthly bond payment (R)',
  'Cash invested (R)',
  'Monthly cash flow (R)',
  'Gross yield (%)',
  'Net yield (%)',
  'Cash on cash return (%)',
  'Months to break even',
  'Saved on',
  'Changed on',
] as const;

/** The headings of the properties file. */
export const PROPERTY_HEADINGS = [
  'Name',
  'Value (R)',
  'Bond balance (R)',
  'Monthly bond payment (R)',
  'Monthly rent (R)',
  'Monthly costs (R)',
  'Equity (R)',
  'Loan to value (%)',
  'Monthly cash flow (R)',
  'Gross yield (%)',
  'Saved on',
  'Changed on',
] as const;

/** The date part of an ISO 8601 timestamp, such as 2026-12-22. */
function dateOf(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10);
}

/** The rows of the deals file: what was entered, then the analysis from core, then the dates. */
export function dealRows(deals: readonly SavedDeal[]): CsvCell[][] {
  return deals.map((deal) => {
    const { inputs, assumptions } = deal;
    const result = analyseDeal(inputs, assumptions);
    return [
      deal.name,
      inputs.purchasePrice,
      inputs.deposit,
      inputs.otherBuyingCosts,
      inputs.interestRate,
      inputs.termYears,
      inputs.monthlyRent,
      inputs.monthlyCosts,
      assumptions.rentGrowth,
      assumptions.costInflation,
      assumptions.appreciation,
      assumptions.rateRisePoints,
      result.monthlyBond,
      result.cashInvested,
      result.monthlyCashFlow,
      result.grossYieldPercent,
      result.netYieldPercent,
      result.cashOnCashPercent,
      result.breakEvenMonths,
      dateOf(deal.createdAt),
      dateOf(deal.updatedAt),
    ];
  });
}

/** The rows of the properties file: what was recorded, then equity, cash flow and yield. */
export function propertyRows(properties: readonly SavedProperty[]): CsvCell[][] {
  return properties.map((property) => {
    const figures = analyseProperty(property);
    return [
      property.name,
      property.value,
      property.bondBalance,
      property.monthlyBondPayment,
      property.monthlyRent,
      property.monthlyCosts,
      figures.equity,
      figures.loanToValuePercent,
      figures.monthlyCashFlow,
      figures.grossYieldPercent,
      dateOf(property.createdAt),
      dateOf(property.updatedAt),
    ];
  });
}

/** The saved deals as a CSV file. */
export function dealsCsv(deals: readonly SavedDeal[], format: CsvFormat = csvFormatFor()): string {
  return toCsv(DEAL_HEADINGS, dealRows(deals), format);
}

/** The recorded properties as a CSV file. */
export function propertiesCsv(
  properties: readonly SavedProperty[],
  format: CsvFormat = csvFormatFor(),
): string {
  return toCsv(PROPERTY_HEADINGS, propertyRows(properties), format);
}

/** Names a download, for example randfolio-deals-2026-12-22.xlsx, from the reader's local date. */
export function exportFilename(
  kind: 'deals' | 'properties',
  extension: 'csv' | 'xlsx',
  today: Date = new Date(),
): string {
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `randfolio-${kind}-${today.getFullYear()}-${month}-${day}.${extension}`;
}

/** Hands the browser a file to save. */
export function downloadFile(filename: string, data: string | Uint8Array, type: string): void {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** The saved deals as an Excel workbook. */
export function dealsXlsx(deals: readonly SavedDeal[]): Uint8Array {
  return toXlsx('Deals', DEAL_HEADINGS, dealRows(deals));
}

/** The recorded properties as an Excel workbook. */
export function propertiesXlsx(properties: readonly SavedProperty[]): Uint8Array {
  return toXlsx('Properties', PROPERTY_HEADINGS, propertyRows(properties));
}
