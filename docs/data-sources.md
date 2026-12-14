# Data sources

Every figure used in the calculations, where it came from, and when it was checked. The code in `core/src/tables.ts` and `core/src/assumptions.ts` is the source of truth; keep this page in step with it. Review all of it at least every six months, and the SARS table each February or March.

## Cost tables

| Figure                         | Value                                                                | Source                                                                                                                                                                      | Effective  | Checked    |
| ------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------- |
| Transfer duty                  | 0% to R1,210,000, then 3%, 6%, 8%, 11%, 13% bands (see `tables.ts`)  | [SARS transfer duty](https://www.sars.gov.za/tax-rates/transfer-duty/): "with effect from 1 April 2025", unchanged 2026                                                     | 2025-04-01 | 2026-12-14 |
| Attorney fees (transfer, bond) | LSSA guideline scale, excluding VAT, on the price or the bond amount | [Schultz Inc. calculator](https://schultzinc.co.za/calculator.html), agreeing with [bond.co.za](https://bond.co.za/guides/bond-registration-vs-transfer-costs-south-africa) | 2026-07-01 | 2026-12-14 |
| VAT on attorney fees           | 15%                                                                  | Same pages                                                                                                                                                                  | n/a        | 2026-12-14 |
| Deeds Office transfer fee      | R50 to R7,751 by price band                                          | [MJK Inc.](https://mjkinc.co.za/property-transfers/transfer-cost-calculator)                                                                                                | 2026-04-01 | 2026-12-14 |
| Deeds Office bond fee          | R561 to R9,690 by bond band                                          | Same page                                                                                                                                                                   | 2026-04-01 | 2026-12-14 |
| Lodgement fee                  | R52 per deed (transfer deed, plus the bond deed when borrowing)      | Same page. **One source only.**                                                                                                                                             | 2026-04-01 | 2026-12-14 |

Notes:

- The attorney fee scale is a **guideline**. The attorney's written quote governs, which is why the calculator has an "other buying costs" input.
- Postage and petties, FICA and similar disbursements have no published amount, so they are not estimated. The user enters them.
- Transfer duty does not apply to properties sold with VAT; the calculator does not model that case.

## Assumption defaults

| Default                 | Value  | Reference figure                                                                                                                                                                                                                                                  | As at      |
| ----------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Rent growth             | 4.5%   | 4.7%, national average rental growth, Q1 2026 ([PayProp](https://www.payprop.com/blog/rental-growth-rebounds-in-q1-2026-but-not-everywhere))                                                                                                                      | 2026-07-30 |
| Cost inflation          | 5.5%   | 5.2%, consumer price inflation, October 2026 ([SAnews, reporting Stats SA](https://www.sanews.gov.za/node/85723))                                                                                                                                                 | 2026-11-18 |
| Appreciation            | 4.5%   | Set equal to rent growth. For comparison, 5.1% house price growth, July 2026 ([FNB index, via MyProperty](https://www.myproperty.co.za/en-za/news/market-and-opinion/south-african-house-price-growth-slows-as-the-property-market-begins-to-stabilise-28-08-26)) | 2026-08-28 |
| Rate stress             | 0      | A scenario, not a forecast. The comparison offers +1, +2 and +3 points.                                                                                                                                                                                           | n/a        |
| Prime rate (suggestion) | 10.75% | Repo rate 7.25% plus 3.5 points, SARB decision of 19 November 2026 ([SAnews](https://www.sanews.gov.za/node/85767))                                                                                                                                               | 2026-11-19 |

How the defaults are chosen (spec decisions 8 and 11): income is rounded down and costs up to the nearest half point; appreciation equals rent growth; cost inflation is never below rent growth. Tests enforce these rules.

**Limits of these sources.** The rent and house-price figures are national averages, and the pages were read as stored copies, so exact page dates can differ slightly. They anchor defaults for a cautious estimate; they are not forecasts, and a given property can differ widely.
