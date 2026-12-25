import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '../src/index.css'), 'utf8');

/** Reads every `--name: #rrggbb` in one block of index.css, such as `:root` or `.dark`. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`index.css has no ${selector} block.`);
  const body = css.slice(start, css.indexOf('\n}', start));
  const tokens: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    tokens[name!] = value!.toLowerCase();
  }
  return tokens;
}

const THEMES = { light: block(':root'), dark: block('.dark') } as const;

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

/** A pair that must be readable: text on the colour it sits on, with the smallest ratio allowed. */
const PAIRS: [text: string, on: string, minimum: number][] = [
  ['ink', 'canvas', 4.5],
  ['ink', 'surface', 4.5],
  ['ink-soft', 'surface', 4.5],
  ['ink-soft', 'canvas', 4.5],
  ['ink', 'surface-muted', 4.5],
  ['ink', 'chip', 4.5],
  ['ink-soft', 'chip', 4.5],
  ['ink', 'brand-soft', 4.5],
  ['ink-soft', 'brand-soft', 4.5],
  ['ink', 'good-soft', 4.5],
  ['ink-soft', 'good-soft', 4.5],
  ['ink', 'warn-soft', 4.5],
  ['brand-link', 'surface', 4.5],
  ['brand-link', 'canvas', 4.5],
  ['brand-link', 'brand-soft', 4.5],
  ['brand-link', 'chip', 4.5],
  ['danger', 'surface', 4.5],
  ['danger', 'canvas', 4.5],
  ['danger', 'surface-muted', 4.5],
  ['danger', 'danger-soft', 4.5],
  ['danger-strong', 'danger-soft', 4.5],
  ['ink', 'surface-hover', 4.5],
  // Non-text parts: the focus outline, borders that mark a field, chart lines and bars.
  ['focus', 'surface', 3],
  ['focus', 'canvas', 3],
  ['focus', 'surface-muted', 3],
  ['danger-line', 'surface', 3],
  ['danger-line', 'surface-muted', 3],
  ['line-heavy', 'surface', 3],
  ['value', 'surface', 3],
  ['bond', 'surface', 3],
  ['equity', 'surface', 3],
  ['bar-rent', 'surface-hover', 3],
];

describe.each(['light', 'dark'] as const)('colour tokens in %s mode', (mode) => {
  const tokens = THEMES[mode];

  it.each(PAIRS)('keeps %s readable on %s (at least %s:1)', (text, on, minimum) => {
    expect(tokens[text], `--${text}`).toBeDefined();
    expect(tokens[on], `--${on}`).toBeDefined();
    expect(contrast(tokens[text]!, tokens[on]!)).toBeGreaterThanOrEqual(minimum);
  });

  it('gives white text on the brand fill and on the danger button at least 4.5:1', () => {
    expect(contrast(tokens.brand!, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens['brand-dark']!, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#991b1b', '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the two themes', () => {
  it('define exactly the same set of tokens, so nothing is left light in dark mode', () => {
    expect(Object.keys(THEMES.dark).sort()).toEqual(Object.keys(THEMES.light).sort());
  });
});

describe('printing from dark mode', () => {
  it('uses exactly the light tokens, so paper is the same whatever the theme', () => {
    expect(block('  html.dark')).toEqual(THEMES.light);
  });

  it('is done in CSS, so the page on screen never changes while the print dialog is open', () => {
    const theme = readFileSync(join(import.meta.dirname, '../src/lib/theme.tsx'), 'utf8');
    expect(theme).not.toContain('beforeprint');
  });

  it('has the chart read the tokens, so it follows the theme on screen and on paper', () => {
    const chart = readFileSync(
      join(import.meta.dirname, '../src/components/ProjectionChart.tsx'),
      'utf8',
    );
    expect(chart).not.toMatch(/#[0-9a-fA-F]{6}/);
    expect(chart).toContain('var(--value)');
  });

  it('fits the chart to the paper, which is narrower than the screen', () => {
    const chart = readFileSync(
      join(import.meta.dirname, '../src/components/ProjectionChart.tsx'),
      'utf8',
    );
    expect(css).toContain('width: 100cqw !important');
    expect(chart).toContain('@container');
  });
});
