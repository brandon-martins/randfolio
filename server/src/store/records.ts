import type { Assumptions, DealInputs } from '@randfolio/core';
import type { OwnedRecord } from './types.js';

/** A deal the user chose to keep: what they entered and the assumptions they used. */
export interface SavedDeal extends OwnedRecord {
  /** The user's name for the deal. */
  name: string;
  /** The deal's inputs. */
  inputs: DealInputs;
  /** The projection assumptions the user had set. */
  assumptions: Assumptions;
}

/** A property the user already owns. Money is in whole rands. */
export interface Property extends OwnedRecord {
  /** The user's name for the property. */
  name: string;
  /** What the property is worth now. */
  value: number;
  /** What is still owed on the bond. */
  bondBalance: number;
  /** What the bond costs each month. Needed for net cash flow, which the balance cannot give. */
  monthlyBondPayment: number;
  /** Rent received each month. */
  monthlyRent: number;
  /** Rates, levies, insurance and other monthly costs, excluding the bond. */
  monthlyCosts: number;
}
