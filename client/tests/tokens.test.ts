import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOND_COLOUR, EQUITY_COLOUR, VALUE_COLOUR } from '../src/components/chartColors';

const css = readFileSync(join(import.meta.dirname, '../src/index.css'), 'utf8');

/** Reads one colour token, such as `value`, from the theme block in index.css. */
function token(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match?.[1]) throw new Error(`index.css has no --color-${name} token.`);
  return match[1].toLowerCase();
}

/** The relative luminance of a #rrggbb colour, as WCAG defines it. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** The WCAG contrast ratio between two colours. */
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

describe('colour tokens', () => {
  it('keeps the chart colours in chartColors.ts the same as the tokens in index.css', () => {
    expect(VALUE_COLOUR.toLowerCase()).toBe(token('value'));
    expect(BOND_COLOUR.toLowerCase()).toBe(token('bond'));
    expect(EQUITY_COLOUR.toLowerCase()).toBe(token('equity'));
  });

  it('draws every chart colour at least 3:1 against a white card', () => {
    for (const colour of [VALUE_COLOUR, BOND_COLOUR, EQUITY_COLOUR]) {
      expect(contrast(colour, '#ffffff'), colour).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives white text on the brand colour at least 4.5:1, for the nav pill and buttons', () => {
    expect(contrast(token('brand'), '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('gives the focus outline at least 3:1 against the field background', () => {
    expect(contrast(token('brand'), '#f8fafc')).toBeGreaterThanOrEqual(3);
  });

  it('gives text on the icon chip and on the soft brand panel at least 4.5:1', () => {
    expect(contrast('#0f172a', token('chip'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#0f172a', token('brand-soft'))).toBeGreaterThanOrEqual(4.5);
  });
});
