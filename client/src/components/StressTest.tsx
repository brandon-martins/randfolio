import { PROJECTION_YEARS, stressTest, type Assumptions, type DealInputs } from '@randfolio/core';
import { Gauge } from 'lucide-react';
import { formatMonths, formatPercent, formatRand } from '../lib/format';
import { Card } from './Card';
import { SectionTitle } from './SectionTitle';

/** The properties of the rate stress test. */
export interface StressTestProps {
  /** The deal to test. */
  inputs: DealInputs;
  /** The growth assumptions to use; the rate rise in them is replaced by each row's own. */
  assumptions: Assumptions;
}

/** The first column's words: the rate typed in, then each rise on top of it. */
function rowLabel(risePoints: number, rate: number): string {
  const text = formatPercent(rate);
  if (risePoints === 0) return `Your rate, ${text}`;
  return `${risePoints} ${risePoints === 1 ? 'point' : 'points'} higher, ${text}`;
}

/** A rand figure, with the shortfall said in words so it never rests on a minus sign or colour. */
function cashFlowText(amount: number): string {
  if (amount < 0) return `${formatRand(amount)} (short)`;
  if (amount > 0) return `${formatRand(amount)} (positive)`;
  return `${formatRand(amount)} (breaks even)`;
}

/** Shows the deal at the rate typed in and at 1, 2 and 3 points higher. */
export function StressTest({ inputs, assumptions }: StressTestProps) {
  const rows = stressTest(inputs, assumptions);
  return (
    <Card>
      <section aria-labelledby="stress-heading">
        <SectionTitle id="stress-heading" icon={Gauge}>
          If the bond rate rises
        </SectionTitle>
        <p className="mt-2 text-sm text-ink-soft">
          The same deal at your rate and at 1, 2 and 3 percentage points higher. Each row adds to
          the rate you typed in; the rate rise in the assumptions is not added on top.
        </p>
        <div className="mt-3 overflow-x-auto print:overflow-visible" tabIndex={0}>
          <table className="w-full min-w-[34rem] text-sm print:min-w-0">
            <caption className="sr-only">The deal at each bond rate</caption>
            <thead>
              <tr className="text-left text-ink-soft">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Bond rate
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Monthly bond payment
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Monthly cash flow
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Cash needed is earned back in
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.risePoints} className="border-t border-line">
                  <th scope="row" className="py-2 pr-4 text-left font-normal">
                    {rowLabel(row.risePoints, inputs.interestRate + row.risePoints)}
                  </th>
                  <td className="py-2 pr-4 text-right">{formatRand(row.monthlyBond)}</td>
                  <td className="py-2 pr-4 text-right">{cashFlowText(row.monthlyCashFlow)}</td>
                  <td className="py-2 text-right">
                    {row.breakEvenMonths === null
                      ? `Not within ${PROJECTION_YEARS} years`
                      : formatMonths(row.breakEvenMonths)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Card>
  );
}
