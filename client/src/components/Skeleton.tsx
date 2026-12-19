/** A grey placeholder shaped like the chart, shown while the chart code loads. */
export function ChartSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading the chart"
      className="h-72 animate-pulse rounded-md bg-slate-200"
    />
  );
}
