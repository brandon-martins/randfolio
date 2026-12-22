import { analyseDeal, PROJECTION_YEARS, type DealResult } from '@randfolio/core';
import type { SavedDeal } from './api';
import { formatMonths, formatPercent, formatRand } from './format';

/** The rate rises, in points, that the comparison can apply to both deals. */
export const COMPARE_RISES = [0, 1, 2, 3] as const;

/** Which deal is better on a row; null when neither is, or they are the same. */
export type Better = 'a' | 'b' | null;

/** One row of the comparison: a figure for each deal and which one is better. */
export interface CompareRow {
  /** A stable name for the row. */
  key: string;
  /** What the row measures. */
  label: string;
  /** The first deal's figure, as text. */
  a: string;
  /** The second deal's figure, as text. */
  b: string;
  /** The deal with the better figure. */
  better: Better;
}

/** What a comparison produces. */
export interface Comparison {
  /** The rows, top to bottom. */
  rows: CompareRow[];
  /** How many rows the first deal wins. */
  winsA: number;
  /** How many rows the second deal wins. */
  winsB: number;
}

/** How to read one figure from a result: its number, its text and whether more is better. */
interface Measure {
  key: string;
  label: string;
  /** The figure, or null when there is none (which counts as the worst). */
  value: (result: DealResult) => number | null;
  /** The figure as text. */
  show: (result: DealResult) => string;
  /** True when a higher figure is better. */
  higherIsBetter: boolean;
}

const MEASURES: readonly Measure[] = [
  {
    key: 'cashNeeded',
    label: 'Cash needed',
    value: (r) => r.cashInvested,
    show: (r) => formatRand(r.cashInvested),
    higherIsBetter: false,
  },
  {
    key: 'bondPayment',
    label: 'Monthly bond payment',
    value: (r) => r.monthlyBond,
    show: (r) => formatRand(r.monthlyBond),
    higherIsBetter: false,
  },
  {
    key: 'grossYield',
    label: 'Gross yield',
    value: (r) => r.grossYieldPercent,
    show: (r) => formatPercent(r.grossYieldPercent),
    higherIsBetter: true,
  },
  {
    key: 'netYield',
    label: 'Net yield',
    value: (r) => r.netYieldPercent,
    show: (r) => formatPercent(r.netYieldPercent),
    higherIsBetter: true,
  },
  {
    key: 'cashFlow',
    label: 'Monthly cash flow',
    value: (r) => r.monthlyCashFlow,
    show: (r) => formatRand(r.monthlyCashFlow),
    higherIsBetter: true,
  },
  {
    key: 'cashOnCash',
    label: 'Cash-on-cash return',
    value: (r) => r.cashOnCashPercent,
    show: (r) =>
      r.cashOnCashPercent === null ? 'Not available' : formatPercent(r.cashOnCashPercent),
    higherIsBetter: true,
  },
  {
    key: 'breakEven',
    label: 'Cash needed is earned back in',
    value: (r) => r.breakEvenMonths,
    show: (r) =>
      r.breakEvenMonths === null
        ? `Not within ${PROJECTION_YEARS} years`
        : formatMonths(r.breakEvenMonths),
    higherIsBetter: false,
  },
  {
    key: 'equity',
    label: `Equity after ${PROJECTION_YEARS} years`,
    value: (r) => r.projection[r.projection.length - 1]?.equity ?? null,
    show: (r) => formatRand(r.projection[r.projection.length - 1]?.equity ?? 0),
    higherIsBetter: true,
  },
];

/** Picks the better of two figures; a missing figure loses, and equal figures draw. */
function pickBetter(a: number | null, b: number | null, higherIsBetter: boolean): Better {
  if (a === b) return null;
  if (a === null) return 'b';
  if (b === null) return 'a';
  return a > b === higherIsBetter ? 'a' : 'b';
}

/** Runs a saved deal with its own assumptions, except that the rate rise is the one given. */
export function analyseWithRise(deal: SavedDeal, risePoints: number): DealResult {
  return analyseDeal(deal.inputs, { ...deal.assumptions, rateRisePoints: risePoints });
}

/**
 * Compares two saved deals row by row. Each deal keeps its own growth assumptions; the rate rise
 * is the same for both, so the comparison shows how each one copes with the same rise.
 */
export function compareDeals(a: SavedDeal, b: SavedDeal, risePoints: number): Comparison {
  const resultA = analyseWithRise(a, risePoints);
  const resultB = analyseWithRise(b, risePoints);
  const rows = MEASURES.map((measure): CompareRow => {
    const textA = measure.show(resultA);
    const textB = measure.show(resultB);
    // Figures that look the same are a draw, even if they differ by a fraction of a rand.
    const better =
      textA === textB
        ? null
        : pickBetter(measure.value(resultA), measure.value(resultB), measure.higherIsBetter);
    return { key: measure.key, label: measure.label, a: textA, b: textB, better };
  });
  return {
    rows,
    winsA: rows.filter((row) => row.better === 'a').length,
    winsB: rows.filter((row) => row.better === 'b').length,
  };
}
