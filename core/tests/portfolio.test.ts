import { describe, expect, it } from 'vitest';
import { analyseProperty, type OwnedProperty } from '../src/portfolio.js';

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
