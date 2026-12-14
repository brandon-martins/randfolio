import { describe, expect, it } from 'vitest';
import { monthlyRepayment } from '../src/repayment.js';

describe('monthlyRepayment', () => {
  it('matches a hand-checked bond', () => {
    expect(Math.round(monthlyRepayment(1_000_000, 11.75, 20))).toBe(10_837);
    expect(Math.round(monthlyRepayment(1_200_000, 10.75, 20))).toBe(12_183);
  });

  it('divides the loan evenly when the rate is zero', () => {
    expect(monthlyRepayment(120_000, 0, 10)).toBe(1_000);
  });

  it('is zero when nothing is borrowed', () => {
    expect(monthlyRepayment(0, 10.75, 20)).toBe(0);
  });

  it('pays the loan off exactly over the term', () => {
    const principal = 900_000;
    const rate = 10.75;
    const payment = monthlyRepayment(principal, rate, 15);
    let balance = principal;
    for (let month = 0; month < 180; month += 1) {
      balance = balance * (1 + rate / 1200) - payment;
    }
    expect(Math.abs(balance)).toBeLessThan(0.01);
  });
});
