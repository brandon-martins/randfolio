import type { PropertyDraft, SavedProperty } from './api';
import { groupDigits, parseRands } from './parse';

/** What the property form holds while it is being filled in: every field as typed. */
export interface PropertyForm {
  /** The name. */
  name: string;
  /** The current value, as typed. */
  value: string;
  /** What is owed on the bond, as typed. */
  bondBalance: string;
  /** The monthly bond payment, as typed. */
  monthlyBondPayment: string;
  /** The monthly rent, as typed. */
  monthlyRent: string;
  /** The monthly costs, as typed. */
  monthlyCosts: string;
}

/** The form's fields that hold a rand amount, in the order they appear. */
export const AMOUNT_FIELDS = [
  'value',
  'bondBalance',
  'monthlyBondPayment',
  'monthlyRent',
  'monthlyCosts',
] as const;

/** The name of a rand field in the form. */
export type AmountField = (typeof AMOUNT_FIELDS)[number];

/** A form with nothing in it. */
export const EMPTY_PROPERTY_FORM: PropertyForm = {
  name: '',
  value: '',
  bondBalance: '',
  monthlyBondPayment: '',
  monthlyRent: '',
  monthlyCosts: '',
};

/** The plain-English name of each rand field, for error messages. */
export const AMOUNT_LABELS: Record<AmountField, string> = {
  value: 'Value',
  bondBalance: 'Bond balance',
  monthlyBondPayment: 'Monthly bond payment',
  monthlyRent: 'Monthly rent',
  monthlyCosts: 'Monthly costs',
};

/** Fills the form from a recorded property, so it can be changed. */
export function formFrom(property: SavedProperty): PropertyForm {
  return {
    name: property.name,
    value: groupDigits(property.value),
    bondBalance: groupDigits(property.bondBalance),
    monthlyBondPayment: groupDigits(property.monthlyBondPayment),
    monthlyRent: groupDigits(property.monthlyRent),
    monthlyCosts: groupDigits(property.monthlyCosts),
  };
}

/** The outcome of reading the form: the property to send, or a message for each bad field. */
export type PropertyReading =
  | { ok: true; draft: PropertyDraft }
  | { ok: false; problems: Partial<Record<keyof PropertyForm, string>> };

/** Reads the form, checking what can be checked before asking the API. */
export function readPropertyForm(form: PropertyForm): PropertyReading {
  const problems: Partial<Record<keyof PropertyForm, string>> = {};
  const name = form.name.trim();
  if (!name) problems.name = 'Give the property a name.';
  const amounts = {} as Record<AmountField, number>;
  for (const field of AMOUNT_FIELDS) {
    const amount = parseRands(form[field]);
    if (amount === null) {
      problems[field] =
        `${AMOUNT_LABELS[field]} must be a whole number of rands, such as 1 500 000.`;
    } else {
      amounts[field] = amount;
    }
  }
  if (!problems.value && amounts.value < 1) problems.value = 'Value must be at least R1.';
  if (Object.keys(problems).length > 0) return { ok: false, problems };
  return { ok: true, draft: { name, ...amounts } };
}
