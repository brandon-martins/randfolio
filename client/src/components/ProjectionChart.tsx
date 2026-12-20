import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { YearRow } from '@randfolio/core';
import { formatRand } from '../lib/format';
import { useTheme } from '../lib/theme';
import { CHART_PALETTES } from './chartColors';
import { CHART_VIEWS, type ChartViewKey } from './chartViews';

/** The properties of the projection chart. */
export interface ProjectionChartProps {
  /** The twenty yearly rows. */
  rows: readonly YearRow[];
  /** Which column to draw. */
  view: ChartViewKey;
}

/** Says whether the user asked for less motion. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    return typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  });
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReduced(query.matches);
    };
    query.addEventListener('change', update);
    return () => {
      query.removeEventListener('change', update);
    };
  }, []);
  return reduced;
}

/** Shortens a rand amount for an axis, for example R1,2m or R450k. */
function axisRand(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '\u2212' : '';
  if (abs >= 1_000_000) return `${sign}R${(abs / 1_000_000).toFixed(1)}m`;
  if (abs >= 1_000) return `${sign}R${Math.round(abs / 1_000)}k`;
  return `${sign}R${abs}`;
}

/** A line chart of one projection column over twenty years, with a marked zero line. */
export default function ProjectionChart({ rows, view }: ProjectionChartProps) {
  const reduced = usePrefersReducedMotion();
  const { resolved } = useTheme();
  const colours = CHART_PALETTES[resolved];
  const label = CHART_VIEWS.find((item) => item.key === view)?.label ?? view;
  return (
    <div className="h-72 w-full min-w-0 overflow-hidden">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 320, height: 288 }}
      >
        <LineChart data={[...rows]} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
          <CartesianGrid stroke={colours.grid} vertical={false} />
          <XAxis
            dataKey="year"
            tick={{ fill: colours.text, fontSize: 12 }}
            label={{ value: 'Year', position: 'insideBottom', offset: -12, fill: colours.text }}
          />
          <YAxis tick={{ fill: colours.text, fontSize: 12 }} tickFormatter={axisRand} width={64} />
          <ReferenceLine y={0} stroke={colours.zero} />
          <Tooltip
            contentStyle={{
              background: colours.surface,
              border: `1px solid ${colours.border}`,
              color: colours.ink,
            }}
            labelStyle={{ color: colours.ink }}
            formatter={(value, name) => [formatRand(Number(value)), String(name)]}
            labelFormatter={(year) => `Year ${String(year)}`}
          />
          {view === 'valueBondEquity' ? (
            <Legend itemSorter={null} iconType="plainline" wrapperStyle={{ paddingTop: 16 }} />
          ) : null}
          {view === 'valueBondEquity' ? (
            <>
              <Line
                type="monotone"
                dataKey="propertyValue"
                name="Property value"
                stroke={colours.value}
                strokeWidth={2}
                dot={{ r: 3, fill: colours.value }}
                isAnimationActive={!reduced}
              />
              <Line
                type="monotone"
                dataKey="loanBalance"
                name="Bond balance"
                stroke={colours.bond}
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={{ r: 3, fill: colours.bond }}
                isAnimationActive={!reduced}
              />
              <Line
                type="monotone"
                dataKey="equity"
                name="Equity"
                stroke={colours.equity}
                strokeWidth={2}
                strokeDasharray="1 4"
                strokeLinecap="round"
                dot={{ r: 3, fill: colours.equity }}
                isAnimationActive={!reduced}
              />
            </>
          ) : (
            <Line
              type="monotone"
              dataKey={view}
              name={label}
              stroke={colours.value}
              strokeWidth={2}
              dot={{ r: 3, fill: colours.value }}
              isAnimationActive={!reduced}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
