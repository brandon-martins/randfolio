import { useId } from 'react';

/** One choice in a segmented control. */
export interface Segment<T extends string> {
  /** The value the choice stands for. */
  key: T;
  /** The words on the choice. */
  label: string;
}

/** The properties of a segmented control. */
export interface SegmentedControlProps<T extends string> {
  /** The question the choices answer; read out by screen readers, not shown. */
  legend: string;
  /** The choices, in order. */
  options: readonly Segment<T>[];
  /** The chosen value. */
  value: T;
  /** Told when the person picks another choice. */
  onChange: (value: T) => void;
}

/** A row of radio buttons drawn as one pill, for picking one of a few short choices. */
export function SegmentedControl<T extends string>({
  legend,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-chip p-1">
        {options.map((item) => (
          <label
            key={item.key}
            className="flex min-h-11 cursor-pointer items-center rounded-lg px-4 text-sm font-medium text-ink-soft has-checked:bg-surface has-checked:text-brand-link has-checked:shadow-sm has-focus-visible:outline-3 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === item.key}
              onChange={() => {
                onChange(item.key);
              }}
            />
            {item.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
