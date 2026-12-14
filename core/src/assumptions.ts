import type { Assumptions } from './types.js';

/** A published figure with where it came from and when. */
export interface SourcedFigure {
  /** The figure, in percent. */
  value: number;
  /** What the figure measures. */
  label: string;
  /** Who published it. */
  source: string;
  /** Address of the page used. */
  url: string;
  /** The date of the publication or decision, as YYYY-MM-DD. */
  asAt: string;
}

/** The published figures the defaults are anchored to, each with its source and date. */
export const REFERENCE_FIGURES = {
  prime: {
    value: 10.75,
    label: 'Prime lending rate (repo rate 7.25% plus 3.5 points)',
    source: 'SAnews, SARB Monetary Policy Committee decision',
    url: 'https://www.sanews.gov.za/node/85767',
    asAt: '2026-11-19',
  },
  inflation: {
    value: 5.2,
    label: 'Consumer price inflation, October 2026, year on year',
    source: 'SAnews, reporting Stats SA',
    url: 'https://www.sanews.gov.za/node/85723',
    asAt: '2026-11-18',
  },
  rentGrowth: {
    value: 4.7,
    label: 'National average rental growth, Q1 2026, year on year',
    source: 'PayProp Rental Index',
    url: 'https://www.payprop.com/blog/rental-growth-rebounds-in-q1-2026-but-not-everywhere',
    asAt: '2026-07-30',
  },
  housePrices: {
    value: 5.1,
    label: 'House price growth, July 2026, year on year',
    source: 'FNB House Price Index, as reported by MyProperty',
    url: 'https://www.myproperty.co.za/en-za/news/market-and-opinion/south-african-house-price-growth-slows-as-the-property-market-begins-to-stabilise-28-08-26',
    asAt: '2026-08-28',
  },
} as const satisfies Record<string, SourcedFigure>;

/**
 * Cautious defaults: income assumptions rounded down and cost assumptions rounded up from the
 * reference figures, to the nearest half a point. Appreciation equals rent growth, and cost
 * inflation is never below rent growth, so assumptions alone cannot improve the margin.
 */
export const DEFAULT_ASSUMPTIONS: Readonly<Assumptions> = {
  rentGrowth: 4.5,
  costInflation: 5.5,
  appreciation: 4.5,
  rateRisePoints: 0,
};

/** The date the defaults were last reviewed against their sources, as YYYY-MM-DD. */
export const DEFAULTS_REVIEWED_ON = '2026-12-14';

/** Months after which the defaults are shown with a "review these assumptions" notice. */
export const STALE_AFTER_MONTHS = 6;

/** Says whether a YYYY-MM-DD date is older than the given number of months at `today`. */
export function isStale(asAt: string, today: Date, months = STALE_AFTER_MONTHS): boolean {
  const date = new Date(`${asAt}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return true;
  date.setUTCMonth(date.getUTCMonth() + months);
  return today.getTime() > date.getTime();
}
