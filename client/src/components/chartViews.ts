/** The views the chart can show. The first reads three columns, the others one each. */
export const CHART_VIEWS = [
  { key: 'valueBondEquity', label: 'Value, bond and equity' },
  { key: 'cumulativeCashFlow', label: 'Cash flow added up' },
  { key: 'totalReturn', label: 'Total return' },
] as const;

/** The key of one chart view. */
export type ChartViewKey = (typeof CHART_VIEWS)[number]['key'];
