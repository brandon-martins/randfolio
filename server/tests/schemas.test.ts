import {
  checkAssumptions,
  checkDealInputs,
  DEFAULT_ASSUMPTIONS,
  LIMITS,
  type Assumptions,
  type DealInputs,
} from '@randfolio/core';
import { describe, expect, it } from 'vitest';
import { assumptionsSchema, dealInputsSchema, idSchema } from '../src/schemas.js';

const deal: DealInputs = {
  purchasePrice: 1_500_000,
  deposit: 150_000,
  interestRate: 10.75,
  termYears: 20,
  monthlyRent: 12_000,
  monthlyCosts: 2_500,
  otherBuyingCosts: 0,
};

const dealCases: [string, Partial<DealInputs>][] = [
  ['a valid deal', {}],
  ['a zero deposit', { deposit: 0 }],
  ['a cash purchase', { deposit: 1_500_000 }],
  ['a deposit above the price', { deposit: 1_500_001 }],
  ['a price of zero', { purchasePrice: 0, deposit: 0 }],
  ['the largest price', { purchasePrice: LIMITS.maxMoney, deposit: 0 }],
  ['a price over the limit', { purchasePrice: LIMITS.maxMoney + 1, deposit: 0 }],
  ['a fractional price', { purchasePrice: 1_500_000.5 }],
  ['negative rent', { monthlyRent: -1 }],
  ['zero rent', { monthlyRent: 0 }],
  ['negative costs', { monthlyCosts: -5 }],
  ['negative other costs', { otherBuyingCosts: -1 }],
  ['a rate of zero', { interestRate: 0 }],
  ['the highest rate', { interestRate: LIMITS.maxInterestRate }],
  ['a rate over the limit', { interestRate: LIMITS.maxInterestRate + 0.01 }],
  ['a negative rate', { interestRate: -0.5 }],
  ['a term of one year', { termYears: 1 }],
  ['the longest term', { termYears: LIMITS.maxTermYears }],
  ['a term over the limit', { termYears: LIMITS.maxTermYears + 1 }],
  ['a term of zero', { termYears: 0 }],
  ['a fractional term', { termYears: 1.5 }],
];

describe('dealInputsSchema', () => {
  it.each(dealCases)('agrees with checkDealInputs on %s', (_name, change) => {
    const input = { ...deal, ...change };
    expect(dealInputsSchema.safeParse(input).success).toBe(checkDealInputs(input).length === 0);
  });

  it('rejects a value of the wrong type', () => {
    expect(dealInputsSchema.safeParse({ ...deal, deposit: '150000' }).success).toBe(false);
    expect(dealInputsSchema.safeParse({ ...deal, deposit: null }).success).toBe(false);
  });

  it('rejects a missing field', () => {
    const incomplete: Record<string, unknown> = { ...deal };
    delete incomplete.monthlyRent;
    expect(dealInputsSchema.safeParse(incomplete).success).toBe(false);
  });

  it('rejects unknown fields', () => {
    expect(dealInputsSchema.safeParse({ ...deal, ownerId: 'x' }).success).toBe(false);
  });
});

const assumptionCases: [string, Partial<Assumptions>][] = [
  ['the defaults', {}],
  ['the lowest growth', { rentGrowth: LIMITS.minGrowth }],
  ['growth below the lowest', { rentGrowth: LIMITS.minGrowth - 0.1 }],
  ['the highest growth', { costInflation: LIMITS.maxGrowth }],
  ['growth above the highest', { appreciation: LIMITS.maxGrowth + 0.1 }],
  ['no rate rise', { rateRisePoints: 0 }],
  ['the largest rate rise', { rateRisePoints: LIMITS.maxRateRise }],
  ['a rate rise over the limit', { rateRisePoints: LIMITS.maxRateRise + 1 }],
  ['a negative rate rise', { rateRisePoints: -1 }],
];

describe('assumptionsSchema', () => {
  it.each(assumptionCases)('agrees with checkAssumptions on %s', (_name, change) => {
    const input = { ...DEFAULT_ASSUMPTIONS, ...change };
    expect(assumptionsSchema.safeParse(input).success).toBe(checkAssumptions(input).length === 0);
  });

  it('rejects unknown fields', () => {
    expect(assumptionsSchema.safeParse({ ...DEFAULT_ASSUMPTIONS, extra: 1 }).success).toBe(false);
  });
});

describe('idSchema', () => {
  it.each(['0a1b2c3d4e5f60718293a4b5', '3f2504e0-4f89-11d3-9a0c-0305e82c3301', 'abc_DEF-123'])(
    'accepts %s',
    (id) => {
      expect(idSchema.safeParse(id).success).toBe(true);
    },
  );

  it.each(['', '../etc/passwd', 'a b', '$ne', 'x'.repeat(65), { $gt: '' }, 42, null])(
    'rejects %j',
    (id) => {
      expect(idSchema.safeParse(id).success).toBe(false);
    },
  );
});
