import { describe, expect, it } from 'vitest';
import { PROJECTION_YEARS, analyseDeal, stressTest } from '../src/analysis.js';
import { DEFAULT_ASSUMPTIONS } from '../src/assumptions.js';
import { monthlyRepayment } from '../src/repayment.js';
import type { DealInputs } from '../src/types.js';

const deal: DealInputs = {
  purchasePrice: 1_500_000,
  deposit: 300_000,
  interestRate: 10.75,
  termYears: 20,
  monthlyRent: 12_000,
  monthlyCosts: 2_500,
  otherBuyingCosts: 0,
};

describe('analyseDeal on a hand-checked deal', () => {
  const result = analyseDeal(deal);

  it('works out the loan, bond payment and cash invested', () => {
    expect(result.loanAmount).toBe(1_200_000);
    expect(result.monthlyBond).toBe(12_183);
    expect(result.buyingCosts.total).toBe(82_464);
    expect(result.cashInvested).toBe(382_464);
  });

  it('works out yields and first-year cash flow', () => {
    expect(result.grossYieldPercent).toBe(9.6);
    expect(result.netYieldPercent).toBe(7.6);
    expect(result.monthlyCashFlow).toBe(-2_683);
    expect(result.annualCashFlow).toBe(-32_193);
    expect(result.cashOnCashPercent).toBe(-8.42);
  });

  it('finds when cumulative cash flow covers the cash invested', () => {
    expect(result.breakEvenMonths).toBe(221);
  });

  it('projects twenty years with the default assumptions', () => {
    expect(result.projection).toHaveLength(PROJECTION_YEARS);
    expect(result.projection[0]).toMatchObject({
      year: 1,
      monthlyRent: 12_000,
      monthlyCosts: 2_500,
      annualCashFlow: -32_193,
      propertyValue: 1_567_500,
      loanBalance: 1_181_934,
    });
    expect(result.projection[19]).toMatchObject({
      year: 20,
      monthlyRent: 27_694,
      monthlyCosts: 6_914,
      cumulativeCashFlow: 547_576,
      propertyValue: 3_617_571,
      loanBalance: 0,
    });
  });

  it('keeps equity and total return consistent in every row', () => {
    for (const row of result.projection) {
      expect(row.equity).toBe(row.propertyValue - row.loanBalance);
      expect(row.totalReturn).toBe(row.equity + row.cumulativeCashFlow - result.cashInvested);
    }
  });
});

describe('analyseDeal edge cases', () => {
  it('handles a zero deposit without dividing by zero', () => {
    const result = analyseDeal({ ...deal, deposit: 0 });
    expect(result.loanAmount).toBe(1_500_000);
    expect(result.cashInvested).toBe(result.buyingCosts.total);
    expect(Number.isFinite(result.cashOnCashPercent)).toBe(true);
  });

  it('handles a cash purchase with no bond', () => {
    const result = analyseDeal({ ...deal, deposit: deal.purchasePrice });
    expect(result.monthlyBond).toBe(0);
    expect(result.buyingCosts.bondAttorneyFee).toBe(0);
    expect(result.monthlyCashFlow).toBe(9_500);
    expect(result.projection.every((row) => row.loanBalance === 0)).toBe(true);
  });

  it('stops bond payments when the bond is paid off inside the projection', () => {
    const result = analyseDeal({ ...deal, termYears: 10 });
    expect(result.projection[9]?.loanBalance).toBe(0);
    const tenth = result.projection[9]?.annualCashFlow ?? 0;
    const eleventh = result.projection[10]?.annualCashFlow ?? 0;
    expect(eleventh).toBeGreaterThan(tenth + 100_000);
  });

  it('keeps a balance when the bond runs longer than the projection', () => {
    const result = analyseDeal({ ...deal, termYears: 30 });
    expect(result.projection[19]?.loanBalance).toBeGreaterThan(0);
  });

  it('reports no break-even when cash flow never covers the cash invested', () => {
    const result = analyseDeal({ ...deal, monthlyRent: 1_000 });
    expect(result.breakEvenMonths).toBeNull();
  });

  it('handles a zero interest rate', () => {
    const result = analyseDeal({ ...deal, interestRate: 0 });
    expect(result.monthlyBond).toBe(5_000);
  });

  it("uses the user's own assumptions", () => {
    const flat = { ...DEFAULT_ASSUMPTIONS, rentGrowth: 0, costInflation: 0, appreciation: 0 };
    const result = analyseDeal(deal, flat);
    expect(result.projection[19]?.monthlyRent).toBe(12_000);
    expect(result.projection[19]?.propertyValue).toBe(1_500_000);
  });
});

describe('analyseDeal validation', () => {
  it('rejects a deposit larger than the price', () => {
    expect(() => analyseDeal({ ...deal, deposit: 1_600_000 })).toThrow(RangeError);
  });

  it('rejects fractional rands, negative values and a bad term', () => {
    expect(() => analyseDeal({ ...deal, monthlyRent: 100.5 })).toThrow(RangeError);
    expect(() => analyseDeal({ ...deal, monthlyCosts: -1 })).toThrow(RangeError);
    expect(() => analyseDeal({ ...deal, termYears: 0 })).toThrow(RangeError);
    expect(() => analyseDeal({ ...deal, termYears: 31 })).toThrow(RangeError);
  });

  it('rejects values that are not numbers', () => {
    expect(() => analyseDeal({ ...deal, interestRate: Number.NaN })).toThrow(RangeError);
    expect(() => analyseDeal({ ...deal, purchasePrice: Number.POSITIVE_INFINITY })).toThrow(
      RangeError,
    );
  });

  it('rejects out-of-range assumptions', () => {
    expect(() => analyseDeal(deal, { ...DEFAULT_ASSUMPTIONS, rentGrowth: 99 })).toThrow(RangeError);
    expect(() => analyseDeal(deal, { ...DEFAULT_ASSUMPTIONS, rateRisePoints: -1 })).toThrow(
      RangeError,
    );
  });
});

describe('stressTest', () => {
  const rows = stressTest(deal);

  it('returns the base case and three rises by default', () => {
    expect(rows.map((row) => row.risePoints)).toEqual([0, 1, 2, 3]);
  });

  it('matches the bond payment at each higher rate', () => {
    for (const row of rows) {
      const expected = Math.round(monthlyRepayment(1_200_000, 10.75 + row.risePoints, 20));
      expect(row.monthlyBond).toBe(expected);
    }
  });

  it('lowers cash flow as the rate rises', () => {
    for (let i = 1; i < rows.length; i += 1) {
      expect(rows[i]?.monthlyCashFlow).toBeLessThan(rows[i - 1]?.monthlyCashFlow ?? 0);
    }
  });
});
