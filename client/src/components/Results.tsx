import {
  BadgePercent,
  LayoutList,
  Coins,
  Hourglass,
  Landmark,
  Minus,
  Percent,
  DollarSign,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { DealInputs, DealResult } from '@randfolio/core';
import { PROJECTION_YEARS } from '@randfolio/core';
import { Card } from './Card';
import { InfoNote } from './InfoNote';
import { SectionTitle } from './SectionTitle';
import { SUMMARY_CLASSES, SummaryLabel } from './SummaryLabel';
import { formatMonths, formatPercent, formatRand } from '../lib/format';

/** The properties of the results summary. */
export interface ResultsProps {
  /** The deal that was analysed. */
  inputs: DealInputs;
  /** What the analysis produced. */
  result: DealResult;
}

/** One headline figure with its label and a short explanation. */
function Tile(props: { icon: LucideIcon; label: string; value: string; note?: string }) {
  const Icon = props.icon;
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line sm:p-5">
      <dt className="flex items-center gap-2 text-sm text-ink-soft">
        <Icon size={16} />
        {props.label}
      </dt>
      <dd className="mt-1 text-3xl font-bold text-ink">{props.value}</dd>
      {props.note ? <p className="mt-1 text-xs text-ink-soft">{props.note}</p> : null}
    </div>
  );
}

/** Says in words what the monthly cash flow means, so the meaning never rests on a colour. */
function cashFlowNote(monthly: number): string {
  if (monthly > 0) return 'The deal puts money in your pocket each month.';
  if (monthly < 0) return 'You pay this much towards the deal each month.';
  return 'The deal exactly pays for itself each month.';
}

/** The numbers that answer "does this deal work?", with the cost breakdown underneath. */
export function Results({ inputs, result }: ResultsProps) {
  const costs = result.buyingCosts;
  const breakEven =
    result.breakEvenMonths === null
      ? `Not within ${PROJECTION_YEARS} years`
      : formatMonths(result.breakEvenMonths);
  const lines: [string, number][] = [
    ['Transfer duty (SARS)', costs.transferDuty],
    ['Transfer attorney fee, incl. VAT', costs.transferAttorneyFee],
    ['Deeds Office fee, transfer', costs.transferDeedsFee],
    ['Bond attorney fee, incl. VAT', costs.bondAttorneyFee],
    ['Deeds Office fee, bond', costs.bondDeedsFee],
    ['Lodgement fees', costs.lodgementFees],
    ['Your other buying costs', costs.otherBuyingCosts],
  ];

  const positive = result.monthlyCashFlow > 0;
  // The arrow repeats the sign in a shape, so the direction never rests on colour alone.
  const CashFlowIcon = positive ? TrendingUp : result.monthlyCashFlow < 0 ? TrendingDown : Minus;
  return (
    <section aria-labelledby="results-heading">
      <Card>
        <SectionTitle id="results-heading" icon={LayoutList}>
          Deal results
        </SectionTitle>
      </Card>
      <p className="sr-only" aria-live="polite">
        Monthly cash flow {formatRand(result.monthlyCashFlow)}. Cash needed{' '}
        {formatRand(result.cashInvested)}.
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div
          className={`rounded-2xl p-6 col-span-2 ${
            positive ? 'bg-good-soft ring-1 ring-good-line' : 'bg-brand-soft ring-1 ring-brand-line'
          }`}
        >
          <dt className="flex items-center gap-2 text-sm font-medium text-ink-soft">
            <CashFlowIcon size={18} />
            Monthly cash flow
          </dt>
          <dd className="mt-1 text-5xl font-bold tracking-tight text-ink">
            {formatRand(result.monthlyCashFlow)}
          </dd>
          <p className="mt-2 text-ink-soft">{cashFlowNote(result.monthlyCashFlow)}</p>
        </div>
        <Tile
          icon={Wallet}
          label="Cash needed"
          value={formatRand(result.cashInvested)}
          note={`Deposit ${formatRand(inputs.deposit)} plus buying costs ${formatRand(costs.total)}.`}
        />
        <Tile
          icon={Landmark}
          label="Monthly bond payment"
          value={formatRand(result.monthlyBond)}
          note={`On ${formatRand(result.loanAmount)} at ${formatPercent(result.analysedRate)}.`}
        />
        <Tile icon={Percent} label="Gross yield" value={formatPercent(result.grossYieldPercent)} />
        <Tile
          icon={BadgePercent}
          label="Net yield"
          value={formatPercent(result.netYieldPercent)}
          note="Before the bond."
        />
        <Tile
          icon={Coins}
          label="Cash-on-cash return"
          value={
            result.cashOnCashPercent === null
              ? 'Not available'
              : formatPercent(result.cashOnCashPercent)
          }
          note="First-year cash flow divided by cash needed."
        />
        <Tile icon={Hourglass} label="Cash needed is earned back in" value={breakEven} />
      </dl>

      <details className="group mt-3 rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-line">
        <summary className={SUMMARY_CLASSES}>
          <SummaryLabel icon={DollarSign}>Where the buying costs come from</SummaryLabel>
        </summary>
        <table className="mt-3 w-full text-sm">
          <caption className="sr-only">Buying costs in rands</caption>
          <tbody>
            {lines.map(([label, amount]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="py-2 pr-4 text-left font-normal">
                  {label}
                </th>
                <td className="py-2 text-right">{formatRand(amount)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-line-heavy font-semibold">
              <th scope="row" className="py-2 pr-4 text-left">
                Total buying costs
              </th>
              <td className="py-2 text-right">{formatRand(costs.total)}</td>
            </tr>
          </tbody>
        </table>
        <InfoNote className="mt-2">
          Bond registration and legal costs are estimates. Ask your attorney for a quote.
        </InfoNote>
      </details>
    </section>
  );
}
