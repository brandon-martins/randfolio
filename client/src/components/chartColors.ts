import type { Theme } from '../lib/theme';

/** The colours the projection chart draws with, for one theme. */
export interface ChartPalette {
  /** Property value. Keep in step with `--value` in index.css. */
  value: string;
  /** Bond balance and the bond payment. Keep in step with `--bond`. */
  bond: string;
  /** Equity. Keep in step with `--equity`. */
  equity: string;
  /** The grid lines. Keep in step with `--line`. */
  grid: string;
  /** Axis numbers and labels. Keep in step with `--ink-soft`. */
  text: string;
  /** The zero line. Keep in step with `--line-heavy`. */
  zero: string;
  /** The tooltip's background. Keep in step with `--surface`. */
  surface: string;
  /** The tooltip's border. Keep in step with `--line-strong`. */
  border: string;
  /** The tooltip's text. Keep in step with `--ink`. */
  ink: string;
}

/**
 * The chart is drawn as SVG attributes, which cannot read the CSS variables, so its colours are
 * repeated here. tests/tokens.test.ts fails if a value drifts from index.css.
 */
export const CHART_PALETTES: Record<Theme, ChartPalette> = {
  light: {
    value: '#7c3aed',
    bond: '#ea580c',
    equity: '#0d9488',
    grid: '#e2e8f0',
    text: '#334155',
    zero: '#64748b',
    surface: '#ffffff',
    border: '#cbd5e1',
    ink: '#0f172a',
  },
  dark: {
    value: '#8b5cf6',
    bond: '#f26a1b',
    equity: '#12ad9d',
    grid: '#2a3347',
    text: '#cbd5e1',
    zero: '#94a3b8',
    surface: '#131a2b',
    border: '#3d4860',
    ink: '#f1f5f9',
  },
};
