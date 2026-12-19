import {
  analyseDeal,
  checkAssumptions,
  checkDealInputs,
  DEFAULT_ASSUMPTIONS,
} from '@randfolio/core';
import { describe, expect, it } from 'vitest';
import { formatDate, formatMonths, formatPercent, formatRand } from '../src/lib/format';
import {
  DEFAULT_ASSUMPTION_TEXT,
  EXAMPLE_DEAL,
  changedAssumptions,
  readForm,
} from '../src/lib/form';
import { parsePercent, parseRands, parseWhole } from '../src/lib/parse';

describe('parseRands', () => {
  it('reads common ways of typing rands', () => {
    expect(parseRands('1500000')).toBe(1_500_000);
    expect(parseRands('1 500 000')).toBe(1_500_000);
    expect(parseRands('R1,500,000')).toBe(1_500_000);
    expect(parseRands('1\u00a0500\u00a0000')).toBe(1_500_000);
    expect(parseRands('0')).toBe(0);
  });
  it('rejects anything that is not a whole number of rands', () => {
    for (const text of ['', ' ', 'abc', '1.5', '-5', '12e3', 'R', '1 5 x']) {
      expect(parseRands(text), text).toBeNull();
    }
  });
});

describe('parseWhole', () => {
  it('reads whole numbers only', () => {
    expect(parseWhole('20')).toBe(20);
    expect(parseWhole(' 7 ')).toBe(7);
    for (const text of ['', '2.5', '-1', 'x']) expect(parseWhole(text), text).toBeNull();
  });
});

describe('parsePercent', () => {
  it('accepts a decimal point or a decimal comma, and a percent sign', () => {
    expect(parsePercent('10.75')).toBe(10.75);
    expect(parsePercent('10,75')).toBe(10.75);
    expect(parsePercent('-1.5')).toBe(-1.5);
    expect(parsePercent('4%')).toBe(4);
  });
  it('rejects text that is not a percentage', () => {
    for (const text of ['', 'ten', '1.2.3', '--1', '1e2'])
      expect(parsePercent(text), text).toBeNull();
  });
});

describe('formatting', () => {
  it('groups rands with no-break spaces and uses a real minus', () => {
    expect(formatRand(1_500_000)).toBe('R1\u00a0500\u00a0000');
    expect(formatRand(0)).toBe('R0');
    expect(formatRand(-2_500)).toBe('\u2212R2\u00a0500');
    expect(formatRand(-0.2)).toBe('R0');
  });
  it('formats percentages, months and dates', () => {
    expect(formatPercent(8.256)).toBe('8.26%');
    expect(formatPercent(-16.384)).toBe('\u221216.38%');
    expect(formatPercent(-0.001)).toBe('0.00%');
    expect(formatMonths(1)).toBe('1 month');
    expect(formatMonths(12)).toBe('1 year');
    expect(formatMonths(40)).toBe('3 years 4 months');
    expect(formatMonths(0)).toBe('0 months');
    expect(formatDate('2026-12-14')).toMatch(/14 December 2026/);
    expect(formatDate('nonsense')).toBe('nonsense');
  });
});

describe('readForm', () => {
  it('turns the example deal into valid inputs that the core accepts', () => {
    const form = readForm(EXAMPLE_DEAL, DEFAULT_ASSUMPTION_TEXT);
    expect(form.errors).toEqual({});
    expect(form.inputs).toMatchObject({
      purchasePrice: 1_500_000,
      deposit: 150_000,
      termYears: 20,
    });
    expect(form.assumptions).toEqual(DEFAULT_ASSUMPTIONS);
    expect(checkDealInputs(form.inputs!)).toEqual([]);
    expect(checkAssumptions(form.assumptions!)).toEqual([]);
  });

  it('reports a typo on the field that has it and nothing else', () => {
    const form = readForm({ ...EXAMPLE_DEAL, deposit: 'lots' }, DEFAULT_ASSUMPTION_TEXT);
    expect(Object.keys(form.errors)).toEqual(['deposit']);
    expect(form.inputs).toBeNull();
  });

  it('puts the shared checks next to the field they are about', () => {
    const cases: [Partial<typeof EXAMPLE_DEAL>, string][] = [
      [{ deposit: '2 000 000' }, 'deposit'],
      [{ purchasePrice: '0', deposit: '0' }, 'purchasePrice'],
      [{ interestRate: '60' }, 'interestRate'],
      [{ termYears: '31' }, 'termYears'],
      [{ termYears: '0' }, 'termYears'],
      [{ monthlyRent: '2000000000' }, 'monthlyRent'],
      [{ monthlyCosts: '2000000000' }, 'monthlyCosts'],
      [{ otherBuyingCosts: '2000000000' }, 'otherBuyingCosts'],
    ];
    for (const [change, field] of cases) {
      const form = readForm({ ...EXAMPLE_DEAL, ...change }, DEFAULT_ASSUMPTION_TEXT);
      expect(Object.keys(form.errors), JSON.stringify(change)).toEqual([field]);
    }
  });

  it('checks each assumption against the core limits', () => {
    const cases: [Partial<typeof DEFAULT_ASSUMPTION_TEXT>, string][] = [
      [{ rentGrowth: '99' }, 'rentGrowth'],
      [{ costInflation: '-20' }, 'costInflation'],
      [{ appreciation: '31' }, 'appreciation'],
      [{ rateRisePoints: '11' }, 'rateRisePoints'],
      [{ rateRisePoints: '-1' }, 'rateRisePoints'],
      [{ rentGrowth: 'x' }, 'rentGrowth'],
    ];
    for (const [change, field] of cases) {
      const form = readForm(EXAMPLE_DEAL, { ...DEFAULT_ASSUMPTION_TEXT, ...change });
      expect(Object.keys(form.errors), JSON.stringify(change)).toEqual([field]);
    }
  });

  it('gives the same answer as the core for the values it reads', () => {
    const form = readForm(EXAMPLE_DEAL, { ...DEFAULT_ASSUMPTION_TEXT, rateRisePoints: '2' });
    const result = analyseDeal(form.inputs!, form.assumptions!);
    expect(result.analysedRate).toBeCloseTo(12.75);
  });
});

describe('changedAssumptions', () => {
  it('lists only the values that differ from the defaults', () => {
    expect(changedAssumptions(DEFAULT_ASSUMPTIONS)).toEqual([]);
    expect(
      changedAssumptions({ ...DEFAULT_ASSUMPTIONS, appreciation: 1, rateRisePoints: 2 }),
    ).toEqual(['appreciation', 'rateRisePoints']);
  });
});
