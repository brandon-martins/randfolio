import { describe, expect, it } from 'vitest';
import { analyseProperty, analysePortfolio, type OwnedProperty } from '../src/portfolio.js';

const flat: OwnedProperty = {
  value: 2_000_000,
  bondBalance: 1_200_000,
  monthlyBondPayment: 11_000,
  monthlyRent: 16_000,
  monthlyCosts: 3_500,
};

describe('analyseProperty', () => {
  it('works out equity, loan-to-value, cash flow and yield by hand', () => {
    // 2 000 000 - 1 200 000; 1 200 000 / 2 000 000; 16 000 - 3 500 - 11 000; 192 000 / 2 000 000.
    expect(analyseProperty(flat)).toEqual({
      equity: 800_000,
      loanToValuePercent: 60,
      monthlyCashFlow: 1_500,
      grossYieldPercent: 9.6,
    });
  });

  it('shows what the owner pays in as a negative cash flow', () => {
    expect(analyseProperty({ ...flat, monthlyRent: 10_000 }).monthlyCashFlow).toBe(-4_500);
  });

  it('reports negative equity when more is owed than the property is worth', () => {
    const result = analyseProperty({ ...flat, bondBalance: 2_300_000 });
    expect(result.equity).toBe(-300_000);
    expect(result.loanToValuePercent).toBe(115);
  });

  it('handles a property with no bond', () => {
    const result = analyseProperty({ ...flat, bondBalance: 0, monthlyBondPayment: 0 });
    expect(result).toMatchObject({
      equity: 2_000_000,
      loanToValuePercent: 0,
      monthlyCashFlow: 12_500,
    });
  });

  it('rounds the percentages to two decimals', () => {
    const result = analyseProperty({ ...flat, value: 3_000_000, bondBalance: 1_000_000 });
    expect(result.loanToValuePercent).toBe(33.33);
  });

  it('refuses a value of zero, because the ratios would be meaningless', () => {
    expect(() => analyseProperty({ ...flat, value: 0 })).toThrow(RangeError);
  });
});

const second: OwnedProperty = {
  value: 3_000_000,
  bondBalance: 2_500_000,
  monthlyBondPayment: 25_000,
  monthlyRent: 19_000,
  monthlyCosts: 4_000,
};

describe('analysePortfolio', () => {
  it('adds up two properties by hand', () => {
    // Value 2m + 3m; debt 1.2m + 2.5m; rent 16k + 19k; costs 3.5k + 4k; bond 11k + 25k.
    expect(analysePortfolio([flat, second])).toEqual({
      count: 2,
      totalValue: 5_000_000,
      totalDebt: 3_700_000,
      totalEquity: 1_300_000,
      monthlyIncome: 35_000,
      monthlyCosts: 7_500,
      monthlyBondPayments: 36_000,
      netMonthlyCashFlow: -8_500,
      loanToValuePercent: 74,
      valueSharesPercent: [40, 60],
    });
  });

  it('equals the sum of each property worked out alone', () => {
    const total = analysePortfolio([flat, second]);
    const alone = [flat, second].map(analyseProperty);
    expect(total.totalEquity).toBe(alone[0]!.equity + alone[1]!.equity);
    expect(total.netMonthlyCashFlow).toBe(alone[0]!.monthlyCashFlow + alone[1]!.monthlyCashFlow);
  });

  it('adds up to zeros for no properties, without dividing by zero', () => {
    expect(analysePortfolio([])).toEqual({
      count: 0,
      totalValue: 0,
      totalDebt: 0,
      totalEquity: 0,
      monthlyIncome: 0,
      monthlyCosts: 0,
      monthlyBondPayments: 0,
      netMonthlyCashFlow: 0,
      loanToValuePercent: 0,
      valueSharesPercent: [],
    });
  });

  it('gives one property all of the value', () => {
    expect(analysePortfolio([flat]).valueSharesPercent).toEqual([100]);
  });

  it('keeps the shares in the order the properties were given', () => {
    expect(analysePortfolio([second, flat]).valueSharesPercent).toEqual([60, 40]);
  });
});
