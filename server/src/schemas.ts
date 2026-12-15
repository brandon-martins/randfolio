import { LIMITS, type Assumptions, type DealInputs } from '@randfolio/core';
import { z } from 'zod';

/** A whole number of rands within the shared limits. */
function rands(label: string) {
  return z
    .number(`${label} must be a number.`)
    .int(`${label} must be a whole number of rands.`)
    .min(0, `${label} cannot be negative.`)
    .max(LIMITS.maxMoney, `${label} cannot exceed R${LIMITS.maxMoney}.`);
}

/** A percentage within an inclusive range. */
function percent(label: string, min: number, max: number) {
  return z
    .number(`${label} must be a number.`)
    .min(min, `${label} must be at least ${min} percent.`)
    .max(max, `${label} must be at most ${max} percent.`);
}

/**
 * The deal inputs a client may send. Unknown fields are rejected, so a body can never smuggle in
 * extra data. The rules mirror `checkDealInputs` in the core module; a test keeps them in step.
 */
export const dealInputsSchema = z
  .strictObject({
    purchasePrice: rands('Purchase price').min(1, 'Purchase price must be at least R1.'),
    deposit: rands('Deposit'),
    interestRate: percent('Interest rate', 0, LIMITS.maxInterestRate),
    termYears: z
      .number('Term must be a number.')
      .int('Term must be a whole number of years.')
      .min(1, 'Term must be at least 1 year.')
      .max(LIMITS.maxTermYears, `Term cannot exceed ${LIMITS.maxTermYears} years.`),
    monthlyRent: rands('Monthly rent'),
    monthlyCosts: rands('Monthly costs'),
    otherBuyingCosts: rands('Other buying costs'),
  })
  .refine((deal) => deal.deposit <= deal.purchasePrice, {
    path: ['deposit'],
    message: 'Deposit cannot exceed the price.',
  });

/** The four projection assumptions a client may send. The rules mirror `checkAssumptions`. */
export const assumptionsSchema = z.strictObject({
  rentGrowth: percent('Rent growth', LIMITS.minGrowth, LIMITS.maxGrowth),
  costInflation: percent('Cost inflation', LIMITS.minGrowth, LIMITS.maxGrowth),
  appreciation: percent('Appreciation', LIMITS.minGrowth, LIMITS.maxGrowth),
  rateRisePoints: percent('Rate rise', 0, LIMITS.maxRateRise),
});

/**
 * A record id taken from a URL. Letters, digits, hyphens and underscores only, so it fits both
 * UUIDs and MongoDB ObjectIds and can never carry a query operator or a path.
 */
export const idSchema = z
  .string('An id must be text.')
  .regex(/^[A-Za-z0-9_-]{1,64}$/, 'An id must be 1 to 64 letters, digits, hyphens or underscores.');

/** Checks a request body as deal inputs and returns them typed, or throws a ZodError. */
export function parseDealInputs(body: unknown): DealInputs {
  return dealInputsSchema.parse(body);
}

/** Checks a request body as assumptions and returns them typed, or throws a ZodError. */
export function parseAssumptions(body: unknown): Assumptions {
  return assumptionsSchema.parse(body);
}
