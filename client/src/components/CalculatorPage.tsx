import { useEffect, useMemo, useState } from 'react';
import { analyseDeal, DEFAULT_ASSUMPTIONS } from '@randfolio/core';
import {
  DEAL_FIELDS,
  DEFAULT_ASSUMPTION_TEXT,
  EXAMPLE_DEAL,
  assumptionsToText,
  dealToText,
  changedAssumptions,
  readForm,
  type AssumptionField,
  type AssumptionText,
  type DealField,
  type DealText,
} from '../lib/form';
import { Settings2, ChartLine } from 'lucide-react';
import type { SavedDeal } from '../lib/api';
import { useAuth } from '../lib/auth';
import { AssumptionsPanel, assumptionLabel } from './AssumptionsPanel';
import { NumberField } from './NumberField';
import { PageHeader } from './PageHeader';
import { PrintButton, PrintHeading } from './PrintReport';
import { Projection } from './Projection';
import { CashFlowBreakdown } from './CashFlowBreakdown';
import { InfoNote } from './InfoNote';
import { Results } from './Results';
import { SaveDealPanel } from './SaveDealPanel';
import { SectionTitle } from './SectionTitle';
import { StressTest } from './StressTest';

/** What each deal field is called, and its unit. */
const FIELD_LABELS: Record<
  DealField,
  {
    label: string;
    prefix?: string;
    suffix?: string;
    hint?: string;
    decimal?: boolean;
    grouped?: boolean;
  }
> = {
  purchasePrice: { label: 'Purchase price', prefix: 'R', grouped: true },
  deposit: {
    label: 'Deposit',
    prefix: 'R',
    grouped: true,
    hint: 'The cash you pay towards the price.',
  },
  interestRate: {
    label: 'Bond interest rate',
    suffix: '% a year',
    hint: 'Starts at the prime rate. Change it to the rate you are quoted.',
    decimal: true,
  },
  termYears: { label: 'Bond term', suffix: 'years' },
  monthlyRent: { label: 'Monthly rent', prefix: 'R', grouped: true },
  monthlyCosts: {
    label: 'Monthly costs',
    prefix: 'R',
    grouped: true,
    hint: 'Rates, levies, insurance and maintenance. Leave out the bond.',
  },
  otherBuyingCosts: {
    label: 'Other buying costs',
    prefix: 'R',
    grouped: true,
    hint: 'Optional: extras quoted by your attorney.',
  },
};

/** The text in the calculator's fields. */
export interface Draft {
  /** The deal fields as typed. */
  deal: DealText;
  /** The assumption fields as typed. */
  assumptions: AssumptionText;
}

/** The properties of the calculator page. */
export interface CalculatorPageProps {
  /** Today's date; tests pass a fixed one. */
  today?: Date;
  /** Where to start: a draft kept while the person visited another page. */
  initial?: Draft;
  /** A saved deal to open and edit. It wins over `initial`. */
  savedDeal?: SavedDeal;
  /** Told about every change, so the draft survives a visit to another page. */
  onDraftChange?: (draft: Draft) => void;
}

/** The deal calculator: a form, the results, the assumptions and the projection. */
export function CalculatorPage({
  today = new Date(),
  initial,
  savedDeal,
  onDraftChange,
}: CalculatorPageProps) {
  const start: Draft = savedDeal
    ? { deal: dealToText(savedDeal.inputs), assumptions: assumptionsToText(savedDeal.assumptions) }
    : (initial ?? { deal: EXAMPLE_DEAL, assumptions: DEFAULT_ASSUMPTION_TEXT });
  const [deal, setDeal] = useState<DealText>(start.deal);
  const [assumptions, setAssumptions] = useState<AssumptionText>(start.assumptions);
  const [saved, setSaved] = useState<SavedDeal | null>(savedDeal ?? null);

  useEffect(() => {
    onDraftChange?.({ deal, assumptions });
  }, [deal, assumptions, onDraftChange]);

  const form = useMemo(() => readForm(deal, assumptions), [deal, assumptions]);
  const analysis = useMemo(
    () => (form.inputs && form.assumptions ? analyseDeal(form.inputs, form.assumptions) : null),
    [form],
  );
  const changed = form.assumptions ? changedAssumptions(form.assumptions) : [];

  const { user } = useAuth();
  const reportName = saved?.name ?? 'Example deal';
  const canPrint = Boolean(user && form.inputs && form.assumptions && analysis);
  return (
    <div className="space-y-4">
      <PageHeader title={savedDeal ? savedDeal.name : 'Does this property deal work?'}>
        {canPrint ? <PrintButton documentTitle={`RandFolio deal report - ${reportName}`} /> : null}
      </PageHeader>
      <PrintHeading title="Deal report" subject={reportName} today={today} />
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="min-w-0 space-y-4">
          <form
            aria-label="Deal details"
            onSubmit={(event) => {
              event.preventDefault();
            }}
            className="space-y-4 rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-line"
          >
            <SectionTitle icon={Settings2}>Parameters</SectionTitle>
            <p className="text-sm text-ink-soft">
              {saved
                ? 'Change any figure and the results update as you type. Save changes to keep them.'
                : 'This is an example deal. Replace each figure with your own and the results update as you type.'}
            </p>
            {DEAL_FIELDS.map((field) => (
              <NumberField
                key={field}
                {...FIELD_LABELS[field]}
                value={deal[field]}
                error={form.errors[field]}
                onChange={(value) => {
                  setDeal((current) => ({ ...current, [field]: value }));
                }}
              />
            ))}
          </form>
          <AssumptionsPanel
            values={assumptions}
            errors={form.errors}
            today={today}
            onChange={(field: AssumptionField, value: string) => {
              setAssumptions((current) => ({ ...current, [field]: value }));
            }}
            onReset={() => {
              setAssumptions(DEFAULT_ASSUMPTION_TEXT);
            }}
          />
          <SaveDealPanel
            current={
              form.inputs && form.assumptions
                ? { inputs: form.inputs, assumptions: form.assumptions }
                : null
            }
            saved={saved}
            onSaved={setSaved}
          />
        </div>

        <div className="min-w-0 space-y-8">
          {form.inputs && form.assumptions && analysis ? (
            <>
              <Results inputs={form.inputs} result={analysis} />
              {changed.length === 0 ? (
                <InfoNote data-testid="assumptions-used">
                  Projection assumptions: the defaults.
                </InfoNote>
              ) : (
                <InfoNote variant="box" data-testid="assumptions-used">
                  <p className="font-medium">The results use assumptions you changed</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {changed.map((field) => {
                      const unit = field === 'rateRisePoints' ? ' points' : '% a year';
                      return (
                        <li key={field}>
                          {assumptionLabel(field)} {form.assumptions?.[field]}
                          {unit} (default {DEFAULT_ASSUMPTIONS[field]}
                          {field === 'rateRisePoints' ? '' : '%'})
                        </li>
                      );
                    })}
                  </ul>
                </InfoNote>
              )}
              <CashFlowBreakdown
                monthlyRent={form.inputs.monthlyRent}
                monthlyCosts={form.inputs.monthlyCosts}
                result={analysis}
              />
              <StressTest inputs={form.inputs} assumptions={form.assumptions} />
              <Projection rows={analysis.projection} />
            </>
          ) : (
            <div role="status" className="rounded-2xl bg-surface p-6 shadow-sm ring-1 ring-line">
              <SectionTitle icon={ChartLine}>Results</SectionTitle>
              <p className="mt-2">Fix the highlighted fields to see the results.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
