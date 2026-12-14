import {
  DEEDS_BOND_FEES,
  DEEDS_TRANSFER_FEES,
  LODGEMENT_FEE_PER_DEED,
  TRANSFER_DUTY_BANDS,
  VAT_PERCENT,
  type FeeBand,
} from './tables.js';
import type { BuyingCosts } from './types.js';

/** Rounds a rand amount to the nearest whole rand. */
export function roundRand(amount: number): number {
  return Math.round(amount);
}

/** Calculates SARS transfer duty on a purchase price, to the nearest rand. */
export function transferDuty(price: number): number {
  let band = null;
  for (const candidate of TRANSFER_DUTY_BANDS) {
    if (price > candidate.above) band = candidate;
  }
  if (band === null) return 0;
  return roundRand(band.base + ((price - band.above) * band.ratePercent) / 100);
}

/** Finds the fee for a value in a list of upper-inclusive bands. */
function bandFee(bands: readonly FeeBand[], value: number): number {
  for (const band of bands) {
    if (value <= band.upTo) return band.fee;
  }
  return bands[bands.length - 1]?.fee ?? 0;
}

/** Deeds Office fee for registering a transfer at this purchase price. */
export function deedsTransferFee(price: number): number {
  return bandFee(DEEDS_TRANSFER_FEES, price);
}

/** Deeds Office fee for registering a bond of this amount. */
export function deedsBondFee(bondAmount: number): number {
  return bandFee(DEEDS_BOND_FEES, bondAmount);
}

/** Counts the started steps of a size above a threshold, for example "per R50 000 or part". */
function startedSteps(value: number, threshold: number, step: number): number {
  return Math.ceil((value - threshold) / step);
}

/** LSSA guideline attorney fee in rands, excluding VAT, for a price or a bond amount. */
export function attorneyFeeExVat(value: number): number {
  if (value <= 100_000) return 6_875;
  if (value <= 500_000) return 6_875 + 1_100 * startedSteps(value, 100_000, 50_000);
  if (value <= 1_000_000) return 15_675 + 2_120 * startedSteps(value, 500_000, 100_000);
  if (value <= 5_000_000) return 26_275 + 2_120 * startedSteps(value, 1_000_000, 200_000);
  return 68_675 + 5_340 * startedSteps(value, 5_000_000, 1_000_000);
}

/** Adds VAT to a rand amount and rounds to the nearest rand. */
export function withVat(amountExVat: number): number {
  return roundRand((amountExVat * (100 + VAT_PERCENT)) / 100);
}

/** Works out every one-off buying cost for a purchase price, a bond amount and extra costs. */
export function buyingCosts(price: number, bondAmount: number, otherBuyingCosts = 0): BuyingCosts {
  const borrowing = bondAmount > 0;
  const transferDutyAmount = transferDuty(price);
  const transferAttorneyFee = withVat(attorneyFeeExVat(price));
  const transferDeedsFee = deedsTransferFee(price);
  const bondAttorneyFee = borrowing ? withVat(attorneyFeeExVat(bondAmount)) : 0;
  const bondDeedsFee = borrowing ? deedsBondFee(bondAmount) : 0;
  const lodgementFees = LODGEMENT_FEE_PER_DEED * (borrowing ? 2 : 1);
  const total =
    transferDutyAmount +
    transferAttorneyFee +
    transferDeedsFee +
    bondAttorneyFee +
    bondDeedsFee +
    lodgementFees +
    otherBuyingCosts;
  return {
    transferDuty: transferDutyAmount,
    transferAttorneyFee,
    transferDeedsFee,
    bondAttorneyFee,
    bondDeedsFee,
    lodgementFees,
    otherBuyingCosts,
    total,
  };
}
