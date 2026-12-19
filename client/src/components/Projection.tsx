import { lazy, Suspense, useId, useState } from 'react';
import { PROJECTION_YEARS, type YearRow } from '@randfolio/core';
import { formatRand } from '../lib/format';
import { CHART_VIEWS, type ChartViewKey } from './chartViews';
import { ErrorBoundary } from './ErrorBoundary';
import { ChartSkeleton } from './Skeleton';

// The chart library is the heaviest part of the page, so it loads only when the chart is shown.
const ProjectionChart = lazy(() => import('./ProjectionChart'));

/** The properties of the projection section. */
export interface ProjectionProps {
  /** The twenty yearly rows. */
  rows: readonly YearRow[];
}

/** The chart, a switch between its three views, and a table with every year's figures. */
export function Projection({ rows }: ProjectionProps) {
  const [view, setView] = useState<ChartViewKey>('cumulativeCashFlow');
  const name = useId();
  const current = CHART_VIEWS.find((item) => item.key === view);
  const last = rows[rows.length - 1];

  return (
    <section aria-labelledby="projection-heading">
      <h2 id="projection-heading" className="text-xl font-semibold">
        {PROJECTION_YEARS}-year projection
      </h2>
      <fieldset className="mt-3">
        <legend className="text-sm font-medium">Show</legend>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
          {CHART_VIEWS.map((item) => (
            <label key={item.key} className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name={name}
                checked={view === item.key}
                onChange={() => {
                  setView(item.key);
                }}
              />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>

      <figure
        className="mt-2"
        aria-label={`Chart of ${current?.label ?? ''} over ${PROJECTION_YEARS} years`}
      >
        <ErrorBoundary area="chart">
          <Suspense fallback={<ChartSkeleton />}>
            <ProjectionChart rows={rows} view={view} />
          </Suspense>
        </ErrorBoundary>
        <figcaption className="text-sm text-slate-800">
          {current?.label}
          {last ? `: ${formatRand(last[view])} after ${last.year} years.` : '.'} The table below has
          every figure.
        </figcaption>
      </figure>

      <p className="mt-2 text-sm text-slate-800">
        Selling costs and tax are not included. This is an illustration based on my assumptions, not
        a forecast and not financial advice.
      </p>

      <div
        className="mt-3 overflow-x-auto rounded-md border border-slate-300 bg-white"
        tabIndex={0}
      >
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="p-2 text-left font-medium">Year-by-year figures in rands</caption>
          <thead>
            <tr className="border-b border-slate-300 text-right">
              <th scope="col" className="p-2 text-left">
                Year
              </th>
              <th scope="col" className="p-2">
                Monthly rent
              </th>
              <th scope="col" className="p-2">
                Monthly costs
              </th>
              <th scope="col" className="p-2">
                Cash flow
              </th>
              <th scope="col" className="p-2">
                Property value
              </th>
              <th scope="col" className="p-2">
                Bond balance
              </th>
              <th scope="col" className="p-2">
                Equity
              </th>
              <th scope="col" className="p-2">
                Total return
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.year} className="border-t border-slate-200 text-right">
                <th scope="row" className="p-2 text-left font-normal">
                  {row.year}
                </th>
                <td className="p-2">{formatRand(row.monthlyRent)}</td>
                <td className="p-2">{formatRand(row.monthlyCosts)}</td>
                <td className="p-2">{formatRand(row.annualCashFlow)}</td>
                <td className="p-2">{formatRand(row.propertyValue)}</td>
                <td className="p-2">{formatRand(row.loanBalance)}</td>
                <td className="p-2">{formatRand(row.equity)}</td>
                <td className="p-2">{formatRand(row.totalReturn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
