import type { Assumptions, DealInputs } from './types.js';

/** Limits shared by the calculator, the API and the forms. */
export const LIMITS = {
  /** Largest money amount accepted, in rands. */
  maxMoney: 1_000_000_000,
  /** Longest bond term accepted, in years. */
  maxTermYears: 30,
  /** Highest bond rate accepted, in percent, before any stress. */
  maxInterestRate: 50,
  /** Widest range for a growth assumption, in percent. */
  maxGrowth: 30,
  /** Lowest growth assumption accepted, in percent. */
  minGrowth: -10,
  /** Largest interest-rate stress accepted, in points. */
  maxRateRise: 10,
} as const;

/** Checks that a value is a whole number of rands between zero and the limit. */
function checkRands(name: string, value: number, problems: string[]): void {
  if (!Number.isInteger(value) || value < 0 || value > LIMITS.maxMoney) {
    problems.push(`${name} must be a whole number of rands from 0 to ${LIMITS.maxMoney}.`);
  }
}

/** Lists what is wrong with the deal inputs; an empty list means they are acceptable. */
export function checkDealInputs(inputs: DealInputs): string[] {
  const problems: string[] = [];
  checkRands('Purchase price', inputs.purchasePrice, problems);
  if (inputs.purchasePrice < 1) problems.push('Purchase price must be at least R1.');
  checkRands('Deposit', inputs.deposit, problems);
  if (inputs.deposit > inputs.purchasePrice) problems.push('Deposit cannot exceed the price.');
  checkRands('Monthly rent', inputs.monthlyRent, problems);
  checkRands('Monthly costs', inputs.monthlyCosts, problems);
  checkRands('Other buying costs', inputs.otherBuyingCosts, problems);
  if (
    !Number.isFinite(inputs.interestRate) ||
    inputs.interestRate < 0 ||
    inputs.interestRate > LIMITS.maxInterestRate
  ) {
    problems.push(`Interest rate must be from 0 to ${LIMITS.maxInterestRate} percent.`);
  }
  if (
    !Number.isInteger(inputs.termYears) ||
    inputs.termYears < 1 ||
    inputs.termYears > LIMITS.maxTermYears
  ) {
    problems.push(`Term must be a whole number of years from 1 to ${LIMITS.maxTermYears}.`);
  }
  return problems;
}

/** Lists what is wrong with the assumptions; an empty list means they are acceptable. */
export function checkAssumptions(assumptions: Assumptions): string[] {
  const problems: string[] = [];
  const growth: [string, number][] = [
    ['Rent growth', assumptions.rentGrowth],
    ['Cost inflation', assumptions.costInflation],
    ['Appreciation', assumptions.appreciation],
  ];
  for (const [name, value] of growth) {
    if (!Number.isFinite(value) || value < LIMITS.minGrowth || value > LIMITS.maxGrowth) {
      problems.push(`${name} must be from ${LIMITS.minGrowth} to ${LIMITS.maxGrowth} percent.`);
    }
  }
  if (
    !Number.isFinite(assumptions.rateRisePoints) ||
    assumptions.rateRisePoints < 0 ||
    assumptions.rateRisePoints > LIMITS.maxRateRise
  ) {
    problems.push(`Rate rise must be from 0 to ${LIMITS.maxRateRise} points.`);
  }
  return problems;
}
