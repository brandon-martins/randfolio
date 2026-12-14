import { DEFAULT_ASSUMPTIONS } from './assumptions.js';
import { buyingCosts, roundRand } from './costs.js';
import { monthlyRepayment } from './repayment.js';
import type { Assumptions, DealInputs, DealResult, YearRow } from './types.js';
import { checkAssumptions, checkDealInputs } from './validation.js';

/** Number of years in every projection. */
export const PROJECTION_YEARS = 20;

/** Rounds a ratio to a percentage with two decimals. */
function percent(ratio: number): number {
  return Math.round(ratio * 10_000) / 100;
}

/**
 * Analyses one deal: buying costs, cash invested, yields, first-year cash flow and a monthly
 * projection over twenty years. Throws a RangeError when the inputs or assumptions are invalid.
 */
export function analyseDeal(
  inputs: DealInputs,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): DealResult {
  const problems = [...checkDealInputs(inputs), ...checkAssumptions(assumptions)];
  if (problems.length > 0) throw new RangeError(problems.join(' '));

  const loanAmount = inputs.purchasePrice - inputs.deposit;
  const analysedRate = inputs.interestRate + assumptions.rateRisePoints;
  const payment = monthlyRepayment(loanAmount, analysedRate, inputs.termYears);
  const costs = buyingCosts(inputs.purchasePrice, loanAmount, inputs.otherBuyingCosts);
  const cashInvested = inputs.deposit + costs.total;
  const termMonths = inputs.termYears * 12;
  const monthlyRate = analysedRate / 100 / 12;

  const projection: YearRow[] = [];
  let balance = loanAmount;
  let cumulative = 0;
  let yearCashFlow = 0;
  let breakEvenMonths: number | null = null;

  for (let month = 1; month <= PROJECTION_YEARS * 12; month += 1) {
    const year = Math.ceil(month / 12);
    const rent = inputs.monthlyRent * Math.pow(1 + assumptions.rentGrowth / 100, year - 1);
    const running = inputs.monthlyCosts * Math.pow(1 + assumptions.costInflation / 100, year - 1);
    const bondPayment = month <= termMonths ? payment : 0;
    if (month <= termMonths) {
      balance = month === termMonths ? 0 : balance * (1 + monthlyRate) - payment;
    }
    const cashFlow = rent - running - bondPayment;
    yearCashFlow += cashFlow;
    cumulative += cashFlow;
    if (breakEvenMonths === null && cumulative >= cashInvested) breakEvenMonths = month;

    if (month % 12 === 0) {
      const propertyValue = roundRand(
        inputs.purchasePrice * Math.pow(1 + assumptions.appreciation / 100, year),
      );
      const loanBalance = roundRand(Math.max(balance, 0));
      const cumulativeCashFlow = roundRand(cumulative);
      const equity = propertyValue - loanBalance;
      projection.push({
        year,
        monthlyRent: roundRand(rent),
        monthlyCosts: roundRand(running),
        annualCashFlow: roundRand(yearCashFlow),
        cumulativeCashFlow,
        propertyValue,
        loanBalance,
        equity,
        totalReturn: equity + cumulativeCashFlow - cashInvested,
      });
      yearCashFlow = 0;
    }
  }

  const annualRent = inputs.monthlyRent * 12;
  const annualCosts = inputs.monthlyCosts * 12;
  const firstYearCashFlow = 12 * (inputs.monthlyRent - inputs.monthlyCosts - payment);
  return {
    loanAmount,
    monthlyBond: roundRand(payment),
    buyingCosts: costs,
    cashInvested,
    grossYieldPercent: percent(annualRent / inputs.purchasePrice),
    netYieldPercent: percent((annualRent - annualCosts) / inputs.purchasePrice),
    monthlyCashFlow: roundRand(inputs.monthlyRent - inputs.monthlyCosts - payment),
    annualCashFlow: roundRand(firstYearCashFlow),
    cashOnCashPercent: cashInvested > 0 ? percent(firstYearCashFlow / cashInvested) : null,
    breakEvenMonths,
    analysedRate,
    projection,
  };
}

/** One row of a rate stress test. */
export interface StressRow {
  /** Points added to the bond rate. */
  risePoints: number;
  /** The monthly bond repayment at that rate. */
  monthlyBond: number;
  /** Monthly cash flow in the first year at that rate. */
  monthlyCashFlow: number;
  /** Months to cover cash invested, or null if not within the projection. */
  breakEvenMonths: number | null;
}

/** Re-runs a deal at higher bond rates to show how a rate rise changes cash flow. */
export function stressTest(
  inputs: DealInputs,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
  rises: readonly number[] = [0, 1, 2, 3],
): StressRow[] {
  return rises.map((risePoints) => {
    const result = analyseDeal(inputs, { ...assumptions, rateRisePoints: risePoints });
    return {
      risePoints,
      monthlyBond: result.monthlyBond,
      monthlyCashFlow: result.monthlyCashFlow,
      breakEvenMonths: result.breakEvenMonths,
    };
  });
}
