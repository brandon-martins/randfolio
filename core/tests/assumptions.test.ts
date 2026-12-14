import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ASSUMPTIONS,
  DEFAULTS_REVIEWED_ON,
  REFERENCE_FIGURES,
  isStale,
} from '../src/assumptions.js';
import { checkAssumptions } from '../src/validation.js';

describe('default assumptions', () => {
  it('never let costs grow slower than rent', () => {
    expect(DEFAULT_ASSUMPTIONS.costInflation).toBeGreaterThanOrEqual(
      DEFAULT_ASSUMPTIONS.rentGrowth,
    );
  });

  it('set appreciation equal to rent growth', () => {
    expect(DEFAULT_ASSUMPTIONS.appreciation).toBe(DEFAULT_ASSUMPTIONS.rentGrowth);
  });

  it('round income down and costs up from the published figures', () => {
    expect(DEFAULT_ASSUMPTIONS.rentGrowth).toBeLessThanOrEqual(REFERENCE_FIGURES.rentGrowth.value);
    expect(DEFAULT_ASSUMPTIONS.costInflation).toBeGreaterThanOrEqual(
      REFERENCE_FIGURES.inflation.value,
    );
  });

  it('start with no rate stress and pass validation', () => {
    expect(DEFAULT_ASSUMPTIONS.rateRisePoints).toBe(0);
    expect(checkAssumptions(DEFAULT_ASSUMPTIONS)).toEqual([]);
  });

  it('give every reference figure a source address and a date', () => {
    for (const figure of Object.values(REFERENCE_FIGURES)) {
      expect(figure.url).toMatch(/^https:\/\//);
      expect(figure.asAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(DEFAULTS_REVIEWED_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('isStale', () => {
  it('is false within six months', () => {
    expect(isStale('2026-12-14', new Date('2027-06-14T00:00:00Z'))).toBe(false);
  });

  it('is true after six months', () => {
    expect(isStale('2026-12-14', new Date('2027-06-15T00:00:00Z'))).toBe(true);
  });

  it('treats an unreadable date as stale', () => {
    expect(isStale('not a date', new Date('2026-12-14T00:00:00Z'))).toBe(true);
  });
});
