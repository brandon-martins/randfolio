/** Where a table or figure comes from, and when it was checked. */
export interface TableSource {
  /** Short name of the source. */
  name: string;
  /** Address of the page used. */
  url: string;
  /** The date the figures take effect, as YYYY-MM-DD. */
  effective: string;
  /** The date a person last checked them against the source, as YYYY-MM-DD. */
  checkedOn: string;
}

/** One band of the SARS transfer duty table. */
export interface DutyBand {
  /** Lower limit: the rate applies to the value above this amount. */
  above: number;
  /** Duty already due at the lower limit. */
  base: number;
  /** Rate in percent applied to the value above the lower limit. */
  ratePercent: number;
}

/** SARS transfer duty bands; unchanged from 1 April 2025 to 1 April 2026 according to SARS. */
export const TRANSFER_DUTY_BANDS: readonly DutyBand[] = [
  { above: 1_210_000, base: 0, ratePercent: 3 },
  { above: 1_663_800, base: 13_614, ratePercent: 6 },
  { above: 2_329_300, base: 53_544, ratePercent: 8 },
  { above: 2_994_800, base: 106_784, ratePercent: 11 },
  { above: 13_310_000, base: 1_241_456, ratePercent: 13 },
];

/** Where the transfer duty bands come from. */
export const TRANSFER_DUTY_SOURCE: TableSource = {
  name: 'SARS, transfer duty rates',
  url: 'https://www.sars.gov.za/tax-rates/transfer-duty/',
  effective: '2025-04-01',
  checkedOn: '2026-12-14',
};

/** One Deeds Office fee band: values up to and including `upTo` pay `fee`. */
export interface FeeBand {
  /** Highest value in the band, in rands. */
  upTo: number;
  /** The fee for values in the band, in rands. */
  fee: number;
}

/** Deeds Office fee for registering a transfer, by purchase price. */
export const DEEDS_TRANSFER_FEES: readonly FeeBand[] = [
  { upTo: 100_000, fee: 50 },
  { upTo: 200_000, fee: 114 },
  { upTo: 300_000, fee: 727 },
  { upTo: 600_000, fee: 956 },
  { upTo: 800_000, fee: 1_346 },
  { upTo: 1_000_000, fee: 1_546 },
  { upTo: 2_000_000, fee: 1_738 },
  { upTo: 4_000_000, fee: 2_408 },
  { upTo: 6_000_000, fee: 2_922 },
  { upTo: 8_000_000, fee: 3_480 },
  { upTo: 10_000_000, fee: 4_068 },
  { upTo: 15_000_000, fee: 4_844 },
  { upTo: 20_000_000, fee: 5_818 },
  { upTo: Number.POSITIVE_INFINITY, fee: 7_751 },
];

/** Deeds Office fee for registering a bond, by bond amount. */
export const DEEDS_BOND_FEES: readonly FeeBand[] = [
  { upTo: 150_000, fee: 561 },
  { upTo: 300_000, fee: 727 },
  { upTo: 600_000, fee: 956 },
  { upTo: 800_000, fee: 1_346 },
  { upTo: 1_000_000, fee: 1_546 },
  { upTo: 2_000_000, fee: 1_738 },
  { upTo: 4_000_000, fee: 2_408 },
  { upTo: 6_000_000, fee: 2_922 },
  { upTo: 8_000_000, fee: 3_480 },
  { upTo: 10_000_000, fee: 4_068 },
  { upTo: 15_000_000, fee: 4_844 },
  { upTo: 20_000_000, fee: 5_818 },
  { upTo: 30_000_000, fee: 6_781 },
  { upTo: Number.POSITIVE_INFINITY, fee: 9_690 },
];

/** Deeds Office lodgement fee per deed, in rands (reported by one source only). */
export const LODGEMENT_FEE_PER_DEED = 52;

/** Where the Deeds Office fees come from. */
export const DEEDS_SOURCE: TableSource = {
  name: 'Deeds Office fees as published by MJK Inc.',
  url: 'https://mjkinc.co.za/property-transfers/transfer-cost-calculator',
  effective: '2026-04-01',
  checkedOn: '2026-12-14',
};

/** VAT rate in percent, added to attorney fees. */
export const VAT_PERCENT = 15;

/** Where the attorney fee guideline comes from. */
export const ATTORNEY_FEE_SOURCE: TableSource = {
  name: 'LSSA conveyancing and bond fee guideline, as published by Schultz Inc.',
  url: 'https://schultzinc.co.za/calculator.html',
  effective: '2026-07-01',
  checkedOn: '2026-12-14',
};
