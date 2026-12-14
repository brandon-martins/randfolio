/** The facts about one deal, entered by the user. Money is in whole rands. */
export interface DealInputs {
  /** Purchase price in rands. */
  purchasePrice: number;
  /** Cash paid towards the price; the rest is borrowed. */
  deposit: number;
  /** Bond interest rate in percent per year (10.75 means 10.75%). */
  interestRate: number;
  /** Bond term in whole years. */
  termYears: number;
  /** Rent received each month. */
  monthlyRent: number;
  /** Rates, levies, insurance, maintenance and any other monthly costs, excluding the bond. */
  monthlyCosts: number;
  /** Extra one-off buying costs, such as postage and petties or a quoted attorney extra. */
  otherBuyingCosts: number;
}

/** The four projection assumptions, all in percent per year. */
export interface Assumptions {
  /** Yearly increase in rent. */
  rentGrowth: number;
  /** Yearly increase in monthly costs. */
  costInflation: number;
  /** Yearly increase in the property's value. */
  appreciation: number;
  /** Interest-rate stress: percentage points added to the bond rate for the whole analysis. */
  rateRisePoints: number;
}

/** One-off costs of buying, in whole rands, with VAT included where it applies. */
export interface BuyingCosts {
  /** SARS transfer duty. */
  transferDuty: number;
  /** Transfer attorney fee, including VAT. */
  transferAttorneyFee: number;
  /** Deeds Office fee for registering the transfer. */
  transferDeedsFee: number;
  /** Bond attorney fee, including VAT; zero when nothing is borrowed. */
  bondAttorneyFee: number;
  /** Deeds Office fee for registering the bond; zero when nothing is borrowed. */
  bondDeedsFee: number;
  /** Deeds Office lodgement fees for the transfer deed and the bond deed. */
  lodgementFees: number;
  /** The user's own extra buying costs. */
  otherBuyingCosts: number;
  /** Sum of every line above. */
  total: number;
}

/** One year of the projection, with money in whole rands. */
export interface YearRow {
  /** Year number, from 1. */
  year: number;
  /** Monthly rent during this year. */
  monthlyRent: number;
  /** Monthly costs, excluding the bond, during this year. */
  monthlyCosts: number;
  /** Rent minus costs minus bond payments over the year. */
  annualCashFlow: number;
  /** Cash flow added up from the start to the end of this year. */
  cumulativeCashFlow: number;
  /** Estimated property value at the end of the year. */
  propertyValue: number;
  /** Bond balance still owed at the end of the year. */
  loanBalance: number;
  /** Property value minus the bond balance. */
  equity: number;
  /** Equity plus cumulative cash flow minus cash invested, before selling costs and tax. */
  totalReturn: number;
}

/** Everything the deal analysis produces. Yields and returns are in percent. */
export interface DealResult {
  /** Amount borrowed: price minus deposit. */
  loanAmount: number;
  /** Monthly bond repayment at the analysed rate, including any stress. */
  monthlyBond: number;
  /** The one-off buying costs. */
  buyingCosts: BuyingCosts;
  /** Deposit plus all buying costs: the cash the buyer really puts in. */
  cashInvested: number;
  /** Yearly rent as a percentage of the price. */
  grossYieldPercent: number;
  /** Yearly rent minus yearly costs, before the bond, as a percentage of the price. */
  netYieldPercent: number;
  /** Rent minus costs minus the bond payment, per month, in the first year. */
  monthlyCashFlow: number;
  /** Twelve months of the first-year cash flow. */
  annualCashFlow: number;
  /** First-year cash flow as a percentage of cash invested; null when nothing is invested. */
  cashOnCashPercent: number | null;
  /** Months until cumulative cash flow covers cash invested; null if not within the projection. */
  breakEvenMonths: number | null;
  /** The bond rate used, in percent, after any stress. */
  analysedRate: number;
  /** Twenty yearly rows. */
  projection: YearRow[];
}
