import type { LucideIcon } from 'lucide-react';

/** The properties of a headline figure. */
export interface TileProps {
  /** The icon beside the label. */
  icon: LucideIcon;
  /** What the figure is. */
  label: string;
  /** The figure, already formatted. */
  value: string;
  /** A short explanation under the figure. */
  note?: string;
}

/** One headline figure with its label and a short explanation. Use inside a `dl`. */
export function Tile(props: TileProps) {
  const Icon = props.icon;
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line sm:p-5">
      <dt className="flex items-center gap-2 text-sm text-ink-soft">
        <Icon size={16} />
        {props.label}
      </dt>
      <dd className="mt-1 text-2xl sm:text-3xl font-bold text-ink">{props.value}</dd>
      {props.note ? <dd className="mt-1 text-xs text-ink-soft">{props.note}</dd> : null}
    </div>
  );
}
