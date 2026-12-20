import { ArrowLeftRight } from 'lucide-react';
import type { DealResult } from '@randfolio/core';
import { formatRand } from '../lib/format';
import { Card } from './Card';
import { SectionTitle } from './SectionTitle';

/** The properties of the monthly money breakdown. */
export interface CashFlowBreakdownProps {
  /** The monthly rent the user entered. */
  monthlyRent: number;
  /** The monthly costs the user entered, without the bond. */
  monthlyCosts: number;
  /** What the analysis produced. */
  result: DealResult;
}

/** One labelled amount with a bar whose length shows its size next to the others. */
function Row(props: { label: string; amount: number; scale: number; barClass: string }) {
  const width = props.scale > 0 ? Math.min(100, (props.amount / props.scale) * 100) : 0;
  return (
    <li>
      <div className="flex justify-between gap-4 text-sm">
        <span>{props.label}</span>
        <span className="font-semibold">{formatRand(props.amount)}</span>
      </div>
      <div aria-hidden="true" className="mt-1 h-3 rounded-full bg-surface-hover">
        <div className={`h-3 rounded-full ${props.barClass}`} style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}

/** Shows where each month's rent goes: the bond, the running costs and what is left over. */
export function CashFlowBreakdown({ monthlyRent, monthlyCosts, result }: CashFlowBreakdownProps) {
  const scale = Math.max(monthlyRent, result.monthlyBond + monthlyCosts);
  const net = result.monthlyCashFlow;
  const verdict =
    net > 0
      ? `Left over each month: ${formatRand(net)}.`
      : net < 0
        ? `Short each month: ${formatRand(net)}, which you cover from your own pocket.`
        : 'Nothing left over and nothing short each month.';

  return (
    <Card>
      <section aria-labelledby="breakdown-heading">
        <SectionTitle id="breakdown-heading" icon={ArrowLeftRight}>
          Where each month’s money goes
        </SectionTitle>
        <ul className="mt-4 space-y-4">
          <Row label="Rent coming in" amount={monthlyRent} scale={scale} barClass="bg-bar-rent" />
          <Row label="Bond payment" amount={result.monthlyBond} scale={scale} barClass="bg-bond" />
          <Row
            label="Rates, levies and upkeep"
            amount={monthlyCosts}
            scale={scale}
            barClass="bg-bar-costs"
          />
        </ul>
        <p className="mt-4 font-medium">{verdict}</p>
      </section>
    </Card>
  );
}
