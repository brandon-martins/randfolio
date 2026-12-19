/** The three views the chart can show, each reading one column of the projection. */
export const CHART_VIEWS = [
  { key: 'cumulativeCashFlow', label: 'Cash flow added up' },
  { key: 'equity', label: 'Equity' },
  { key: 'totalReturn', label: 'Total return' },
] as const;

/** The key of one chart view. */
export type ChartViewKey = (typeof CHART_VIEWS)[number]['key'];
