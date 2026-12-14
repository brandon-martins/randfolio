import { describe, expect, it } from 'vitest';
import {
  attorneyFeeExVat,
  buyingCosts,
  deedsBondFee,
  deedsTransferFee,
  transferDuty,
  withVat,
} from '../src/costs.js';
import { TRANSFER_DUTY_BANDS } from '../src/tables.js';

describe('transferDuty', () => {
  it('charges nothing up to and including the threshold', () => {
    expect(transferDuty(1)).toBe(0);
    expect(transferDuty(1_210_000)).toBe(0);
  });

  it('charges 3% of the amount above the threshold', () => {
    expect(transferDuty(1_410_000)).toBe(6_000);
  });

  it('matches the published base amount at every band edge', () => {
    expect(transferDuty(1_663_800)).toBe(13_614);
    expect(transferDuty(2_329_300)).toBe(53_544);
    expect(transferDuty(2_994_800)).toBe(106_784);
    expect(transferDuty(13_310_000)).toBe(1_241_456);
  });

  it('applies the top rate above the last band', () => {
    expect(transferDuty(14_310_000)).toBe(1_241_456 + 130_000);
  });

  it('has base amounts that follow from the bands below them', () => {
    for (let i = 1; i < TRANSFER_DUTY_BANDS.length; i += 1) {
      const lower = TRANSFER_DUTY_BANDS[i - 1];
      const band = TRANSFER_DUTY_BANDS[i];
      if (!lower || !band) throw new Error('Missing band.');
      const expected = lower.base + ((band.above - lower.above) * lower.ratePercent) / 100;
      expect(band.base).toBe(expected);
    }
  });
});

describe('attorneyFeeExVat', () => {
  it('matches the LSSA guideline examples', () => {
    expect(attorneyFeeExVat(1_500_000)).toBe(32_635);
    expect(attorneyFeeExVat(1_200_000)).toBe(28_395);
  });

  it('is continuous at the band edges', () => {
    expect(attorneyFeeExVat(100_000)).toBe(6_875);
    expect(attorneyFeeExVat(500_000)).toBe(15_675);
    expect(attorneyFeeExVat(1_000_000)).toBe(26_275);
    expect(attorneyFeeExVat(5_000_000)).toBe(68_675);
  });

  it('charges a started step in full', () => {
    expect(attorneyFeeExVat(100_001)).toBe(6_875 + 1_100);
    expect(attorneyFeeExVat(5_000_001)).toBe(68_675 + 5_340);
  });
});

describe('withVat', () => {
  it('adds 15% and rounds to the nearest rand', () => {
    expect(withVat(32_635)).toBe(37_530);
    expect(withVat(28_395)).toBe(32_654);
  });
});

describe('Deeds Office fees', () => {
  it('treats the top of a band as inside that band', () => {
    expect(deedsTransferFee(100_000)).toBe(50);
    expect(deedsTransferFee(100_001)).toBe(114);
    expect(deedsTransferFee(1_500_000)).toBe(1_738);
    expect(deedsTransferFee(25_000_000)).toBe(7_751);
  });

  it('uses the bond scale for bond amounts', () => {
    expect(deedsBondFee(150_000)).toBe(561);
    expect(deedsBondFee(1_200_000)).toBe(1_738);
    expect(deedsBondFee(35_000_000)).toBe(9_690);
  });
});

describe('buyingCosts', () => {
  it('adds every line for a bonded purchase', () => {
    const costs = buyingCosts(1_500_000, 1_200_000, 0);
    expect(costs).toEqual({
      transferDuty: 8_700,
      transferAttorneyFee: 37_530,
      transferDeedsFee: 1_738,
      bondAttorneyFee: 32_654,
      bondDeedsFee: 1_738,
      lodgementFees: 104,
      otherBuyingCosts: 0,
      total: 82_464,
    });
  });

  it('leaves out bond costs when nothing is borrowed', () => {
    const costs = buyingCosts(1_500_000, 0, 5_000);
    expect(costs.bondAttorneyFee).toBe(0);
    expect(costs.bondDeedsFee).toBe(0);
    expect(costs.lodgementFees).toBe(52);
    expect(costs.total).toBe(8_700 + 37_530 + 1_738 + 52 + 5_000);
  });
});
