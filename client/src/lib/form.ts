import {
  checkAssumptions,
  checkDealInputs,
  DEFAULT_ASSUMPTIONS,
  LIMITS,
  REFERENCE_FIGURES,
  type Assumptions,
  type DealInputs,
} from '@randfolio/core';
import { parsePercent, parseRands, parseWhole } from './parse';

/** The deal fields, in the order the form shows them. */
export const DEAL_FIELDS = [
  'purchasePrice',
  'deposit',
  'interestRate',
  'termYears',
  'monthlyRent',
  'monthlyCosts',
  'otherBuyingCosts',
] as const;

/** The assumption fields, in the order the panel shows them. */
export const ASSUMPTION_FIELDS = [
  'rentGrowth',
  'costInflation',
  'appreciation',
  'rateRisePoints',
] as const;

/** The name of one deal field. */
export type DealField = (typeof DEAL_FIELDS)[number];

/** The name of one assumption field. */
export type AssumptionField = (typeof ASSUMPTION_FIELDS)[number];

/** The name of any field with an error message. */
export type FieldName = DealField | AssumptionField;

/** Text exactly as typed, one string per deal field. */
export type DealText = Record<DealField, string>;

/** Text exactly as typed, one string per assumption field. */
export type AssumptionText = Record<AssumptionField, string>;

/** Plain error messages keyed by field. */
export type FieldErrors = Partial<Record<FieldName, string>>;

/** What the form holds after reading the text: values when valid, otherwise messages. */
export interface FormResult {
  /** The deal inputs, when every field is acceptable. */
  inputs: DealInputs | null;
  /** The assumptions, when every field is acceptable. */
  assumptions: Assumptions | null;
  /** A message for each field that is not acceptable. */
  errors: FieldErrors;
}

/** The example deal the calculator opens with. It is only an example, and the page says so. */
export const EXAMPLE_DEAL: DealText = {
  purchasePrice: '1 500 000',
  deposit: '150 000',
  interestRate: String(REFERENCE_FIGURES.prime.value),
  termYears: '20',
  monthlyRent: '13 500',
  monthlyCosts: '3 000',
  otherBuyingCosts: '0',
};

/** Turns assumptions into the text the panel shows. */
export function assumptionsToText(assumptions: Readonly<Assumptions>): AssumptionText {
  return {
    rentGrowth: String(assumptions.rentGrowth),
    costInflation: String(assumptions.costInflation),
    appreciation: String(assumptions.appreciation),
    rateRisePoints: String(assumptions.rateRisePoints),
  };
}

/** The default assumptions as text. */
export const DEFAULT_ASSUMPTION_TEXT: AssumptionText = assumptionsToText(DEFAULT_ASSUMPTIONS);

/** Groups digits in threes with plain spaces, the way people type rands. */
function groupDigits(amount: number): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Turns saved deal inputs back into the text the form shows. */
export function dealToText(inputs: Readonly<DealInputs>): DealText {
  return {
    purchasePrice: groupDigits(inputs.purchasePrice),
    deposit: groupDigits(inputs.deposit),
    interestRate: String(inputs.interestRate),
    termYears: String(inputs.termYears),
    monthlyRent: groupDigits(inputs.monthlyRent),
    monthlyCosts: groupDigits(inputs.monthlyCosts),
    otherBuyingCosts: groupDigits(inputs.otherBuyingCosts),
  };
}

const RANDS_HINT = 'Enter a whole number of rands, for example 1 500 000.';

/** Which field a message from the core checks belongs to, by how the message starts. */
const MESSAGE_FIELDS: readonly (readonly [string, FieldName])[] = [
  ['Purchase price', 'purchasePrice'],
  ['Deposit', 'deposit'],
  ['Monthly rent', 'monthlyRent'],
  ['Monthly costs', 'monthlyCosts'],
  ['Other buying costs', 'otherBuyingCosts'],
  ['Interest rate', 'interestRate'],
  ['Term', 'termYears'],
  ['Rent growth', 'rentGrowth'],
  ['Cost inflation', 'costInflation'],
  ['Appreciation', 'appreciation'],
  ['Rate rise', 'rateRisePoints'],
];

/** Puts each message from the core checks next to the field it is about. */
function addProblems(problems: readonly string[], errors: FieldErrors): void {
  for (const problem of problems) {
    const match = MESSAGE_FIELDS.find(([start]) => problem.startsWith(start));
    // A message with no matching field still has to reach the user, so it goes on the price.
    const field = match ? match[1] : 'purchasePrice';
    errors[field] ??= problem;
  }
}

/** Reads the typed text, checks it with the same rules as the API, and says what is wrong. */
export function readForm(deal: DealText, assumptions: AssumptionText): FormResult {
  const errors: FieldErrors = {};

  const rands = (field: DealField): number => {
    const value = parseRands(deal[field]);
    if (value === null) {
      errors[field] = RANDS_HINT;
      return 0;
    }
    return value;
  };
  const percent = (field: FieldName, text: string, hint: string): number => {
    const value = parsePercent(text);
    if (value === null) {
      errors[field] = hint;
      return 0;
    }
    return value;
  };

  const termYears = parseWhole(deal.termYears);
  if (termYears === null) errors.termYears = 'Enter a whole number of years, for example 20.';

  const inputs: DealInputs = {
    purchasePrice: rands('purchasePrice'),
    deposit: rands('deposit'),
    interestRate: percent('interestRate', deal.interestRate, 'Enter a rate such as 10.75.'),
    termYears: termYears ?? 0,
    monthlyRent: rands('monthlyRent'),
    monthlyCosts: rands('monthlyCosts'),
    otherBuyingCosts: rands('otherBuyingCosts'),
  };
  const growthHint = `Enter a percentage from ${LIMITS.minGrowth} to ${LIMITS.maxGrowth}, such as 4.5.`;
  const assumed: Assumptions = {
    rentGrowth: percent('rentGrowth', assumptions.rentGrowth, growthHint),
    costInflation: percent('costInflation', assumptions.costInflation, growthHint),
    appreciation: percent('appreciation', assumptions.appreciation, growthHint),
    rateRisePoints: percent(
      'rateRisePoints',
      assumptions.rateRisePoints,
      `Enter points from 0 to ${LIMITS.maxRateRise}, such as 1.`,
    ),
  };

  // The shared checks only run on values that were read, so a typo gives one clear message.
  if (Object.keys(errors).length === 0) {
    addProblems([...checkDealInputs(inputs), ...checkAssumptions(assumed)], errors);
  }
  const valid = Object.keys(errors).length === 0;
  return { inputs: valid ? inputs : null, assumptions: valid ? assumed : null, errors };
}

/** Lists the assumptions whose value differs from the default, for the result's note. */
export function changedAssumptions(assumptions: Assumptions): AssumptionField[] {
  return ASSUMPTION_FIELDS.filter((field) => assumptions[field] !== DEFAULT_ASSUMPTIONS[field]);
}
