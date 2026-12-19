import {
  DEFAULTS_REVIEWED_ON,
  DEFAULT_ASSUMPTIONS,
  REFERENCE_FIGURES,
  isStale,
  type SourcedFigure,
} from '@randfolio/core';
import {
  ASSUMPTION_FIELDS,
  type AssumptionField,
  type AssumptionText,
  type FieldErrors,
} from '../lib/form';
import { formatDate } from '../lib/format';
import { NumberField } from './NumberField';

/** The properties of the assumptions panel. */
export interface AssumptionsPanelProps {
  /** What is typed in each assumption field. */
  values: AssumptionText;
  /** Called when one field changes. */
  onChange: (field: AssumptionField, value: string) => void;
  /** Called when the user resets every assumption to its default. */
  onReset: () => void;
  /** Error messages by field. */
  errors: FieldErrors;
  /** Today's date, used only to decide whether the defaults need a review. */
  today: Date;
}

/** What each assumption is called and where its default comes from. */
const DETAILS: Record<
  AssumptionField,
  { label: string; figure: SourcedFigure | null; note: string }
> = {
  rentGrowth: {
    label: 'Rent growth',
    figure: REFERENCE_FIGURES.rentGrowth,
    note: 'Default rounded down from the published figure.',
  },
  costInflation: {
    label: 'Cost inflation',
    figure: REFERENCE_FIGURES.inflation,
    note: 'Default rounded up, and never below rent growth.',
  },
  appreciation: {
    label: 'Property appreciation',
    figure: REFERENCE_FIGURES.housePrices,
    note: 'Default set equal to rent growth.',
  },
  rateRisePoints: {
    label: 'Interest-rate rise (stress test)',
    figure: null,
    note: 'Points added to the bond rate for the whole analysis. The default is no rise.',
  },
};

/** A collapsible panel with the four projection assumptions, their sources and a reset. */
export function AssumptionsPanel(props: AssumptionsPanelProps) {
  const { values, onChange, onReset, errors, today } = props;
  const stale = isStale(DEFAULTS_REVIEWED_ON, today);

  return (
    <details className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <summary className="cursor-pointer font-medium">Assumptions</summary>
      <p className="mt-2 text-sm text-slate-800">
        These are my assumptions, not forecasts. Change any value for this analysis; the results
        update straight away.
      </p>
      {stale ? (
        <p role="note" className="mt-2 rounded-md border border-amber-700 bg-amber-50 p-2 text-sm">
          Review these assumptions: the defaults were last checked on{' '}
          {formatDate(DEFAULTS_REVIEWED_ON)}, more than six months ago.
        </p>
      ) : null}
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {ASSUMPTION_FIELDS.map((field) => {
          const detail = DETAILS[field];
          return (
            <div key={field}>
              <NumberField
                label={detail.label}
                value={values[field]}
                onChange={(value) => {
                  onChange(field, value);
                }}
                error={errors[field]}
                suffix={field === 'rateRisePoints' ? 'points' : '% a year'}
                hint={`Default ${DEFAULT_ASSUMPTIONS[field]}. ${detail.note}`}
                decimal
              />
              {detail.figure ? (
                <p className="mt-1 text-xs text-slate-700">
                  Source:{' '}
                  <a
                    href={detail.figure.url}
                    className="underline"
                    rel="noreferrer"
                    target="_blank"
                  >
                    {detail.figure.source}
                  </a>
                  , {detail.figure.value}% as at {formatDate(detail.figure.asAt)}.
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 min-h-11 rounded-xl border border-slate-500 px-4 font-medium"
      >
        Reset to defaults
      </button>
    </details>
  );
}
