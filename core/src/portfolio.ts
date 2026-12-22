/** The figures a person records for a property they already own, all in whole rands. */
export interface OwnedProperty {
  /** What the property is worth now. */
  value: number;
  /** What is still owed on the bond. */
  bondBalance: number;
  /** What the bond costs each month. */
  monthlyBondPayment: number;
  /** The rent coming in each month. */
  monthlyRent: number;
  /** Rates, levies and upkeep each month. */
  monthlyCosts: number;
}

/** How an owned property is doing. */
export interface PropertyFigures {
  /** Value minus bond balance; negative when more is owed than the property is worth. */
  equity: number;
  /** Bond balance as a percentage of value, to two decimals. */
  loanToValuePercent: number;
  /** Rent minus costs minus the bond payment; negative when the owner pays in. */
  monthlyCashFlow: number;
  /** A year's rent as a percentage of the current value, to two decimals. */
  grossYieldPercent: number;
}

/** Rounds a ratio to a percentage with two decimals. */
function percent(ratio: number): number {
  return Math.round(ratio * 10_000) / 100;
}

/**
 * Works out how an owned property is doing from the figures recorded for it. Throws a RangeError
 * when the value is not above zero, because every ratio is measured against it.
 */
export function analyseProperty(property: OwnedProperty): PropertyFigures {
  if (!(property.value > 0)) throw new RangeError('Value must be more than zero.');
  return {
    equity: property.value - property.bondBalance,
    loanToValuePercent: percent(property.bondBalance / property.value),
    monthlyCashFlow: property.monthlyRent - property.monthlyCosts - property.monthlyBondPayment,
    grossYieldPercent: percent((property.monthlyRent * 12) / property.value),
  };
}
