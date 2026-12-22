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

/** What the properties add up to. */
export interface PortfolioFigures {
  /** How many properties there are. */
  count: number;
  /** Everything the properties are worth. */
  totalValue: number;
  /** Everything owed on bonds. */
  totalDebt: number;
  /** Total value minus total debt. */
  totalEquity: number;
  /** All the rent coming in each month. */
  monthlyIncome: number;
  /** All rates, levies and upkeep each month. */
  monthlyCosts: number;
  /** All bond payments each month. */
  monthlyBondPayments: number;
  /** Income minus costs minus bond payments; negative when the owner pays in. */
  netMonthlyCashFlow: number;
  /** Total debt as a percentage of total value, to two decimals; 0 with no properties. */
  loanToValuePercent: number;
  /** Each property's share of the total value, to two decimals, in the order given. */
  valueSharesPercent: number[];
}

/** Adds up a list of owned properties. An empty list adds up to zeros. */
export function analysePortfolio(properties: readonly OwnedProperty[]): PortfolioFigures {
  const sum = (pick: (property: OwnedProperty) => number): number =>
    properties.reduce((total, property) => total + pick(property), 0);
  const totalValue = sum((p) => p.value);
  const totalDebt = sum((p) => p.bondBalance);
  const monthlyIncome = sum((p) => p.monthlyRent);
  const monthlyCosts = sum((p) => p.monthlyCosts);
  const monthlyBondPayments = sum((p) => p.monthlyBondPayment);
  return {
    count: properties.length,
    totalValue,
    totalDebt,
    totalEquity: totalValue - totalDebt,
    monthlyIncome,
    monthlyCosts,
    monthlyBondPayments,
    netMonthlyCashFlow: monthlyIncome - monthlyCosts - monthlyBondPayments,
    loanToValuePercent: totalValue > 0 ? percent(totalDebt / totalValue) : 0,
    valueSharesPercent: properties.map((p) => (totalValue > 0 ? percent(p.value / totalValue) : 0)),
  };
}
