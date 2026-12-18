import { z } from 'zod';
import { assumptionsSchema, dealInputsSchema, rands } from './schemas.js';

/** How many deals one user may keep. A guest and an account get the same room. */
export const MAX_SAVED_DEALS = 50;

/** How many properties one user may keep. */
export const MAX_PROPERTIES = 50;

/** Longest name a user can give a deal or a property. */
export const MAX_NAME_LENGTH = 80;

/** A name for a deal or property: trimmed, 1 to 80 characters, no control characters. */
export const nameSchema = z
  .string('Name must be text.')
  .trim()
  .min(1, 'Give it a name.')
  .max(MAX_NAME_LENGTH, `Name cannot be longer than ${MAX_NAME_LENGTH} characters.`)
  .refine((name) => !/\p{Cc}/u.test(name), 'Name cannot contain control characters.');

const nonEmpty = (changes: object): boolean => Object.keys(changes).length > 0;
const NOTHING_TO_CHANGE = 'Send at least one field to change.';

/** What a person sends to save a deal. Unknown fields are rejected. */
export const savedDealSchema = z.strictObject({
  name: nameSchema,
  inputs: dealInputsSchema,
  assumptions: assumptionsSchema,
});

/** What a person sends to change a saved deal. Each part sent replaces the stored part whole. */
export const savedDealPatchSchema = savedDealSchema.partial().refine(nonEmpty, NOTHING_TO_CHANGE);

/** What a person sends to add a property. Unknown fields are rejected. */
export const propertySchema = z.strictObject({
  name: nameSchema,
  value: rands('Value').min(1, 'Value must be at least R1.'),
  bondBalance: rands('Bond balance'),
  monthlyBondPayment: rands('Monthly bond payment'),
  monthlyRent: rands('Monthly rent'),
  monthlyCosts: rands('Monthly costs'),
});

/** What a person sends to change a property. */
export const propertyPatchSchema = propertySchema.partial().refine(nonEmpty, NOTHING_TO_CHANGE);
