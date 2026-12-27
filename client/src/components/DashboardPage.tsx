import { analysePortfolio, analyseProperty } from '@randfolio/core';
import {
  Banknote,
  Building2,
  Landmark,
  LayoutDashboard,
  Minus,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listProperties, type SavedProperty } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatMoment, formatPercent, formatRand } from '../lib/format';
import { Button } from './Button';
import { Card } from './Card';
import { PageHeader } from './PageHeader';
import { PrintButton, PrintHeading } from './PrintReport';
import { ErrorNote } from './ErrorNote';
import { InfoNote } from './InfoNote';
import { SectionTitle } from './SectionTitle';
import { Tile } from './Tile';

/** Says in words whether a monthly figure is money in or out, so the sign never stands alone. */
function cashFlowText(amount: number): string {
  if (amount < 0) return `${formatRand(amount)} (short)`;
  if (amount > 0) return `${formatRand(amount)} (positive)`;
  return `${formatRand(amount)} (breaks even)`;
}

/** The properties of one property's details. */
interface DetailsProps {
  /** The property to describe. */
  property: SavedProperty;
}

/** Every figure for one property, for the person who selected it in the table. */
function Details({ property }: DetailsProps) {
  const figures = analyseProperty(property);
  const rows: [string, string][] = [
    ['Value', formatRand(property.value)],
    ['Bond balance', formatRand(property.bondBalance)],
    ['Equity', formatRand(figures.equity)],
    ['Loan-to-value', formatPercent(figures.loanToValuePercent)],
    ['Monthly rent', formatRand(property.monthlyRent)],
    ['Monthly costs', formatRand(property.monthlyCosts)],
    ['Monthly bond payment', formatRand(property.monthlyBondPayment)],
    ['Monthly cash flow', cashFlowText(figures.monthlyCashFlow)],
    ['Gross yield on value', formatPercent(figures.grossYieldPercent)],
  ];
  return (
    <Card>
      <section aria-labelledby="details-heading">
        <SectionTitle id="details-heading" icon={Building2}>
          {property.name}
        </SectionTitle>
        <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b border-line py-1">
              <dt className="text-ink-soft">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <Link
          to="/properties"
          className="mt-3 inline-block text-sm font-medium text-brand-link underline"
        >
          Change it on My properties
        </Link>
      </section>
    </Card>
  );
}

/** The signed-in user's whole portfolio on one page: totals, each property's share, and details. */
export function DashboardPage() {
  const { user, loading } = useAuth();
  // The answer is kept with the request it was for, so a retry or a new user counts as loading.
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    properties?: SavedProperty[];
    error?: string;
  } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const userId = user?.id;
  const key = `${userId ?? ''}:${attempt}`;

  useEffect(() => {
    if (!userId) return;
    let current = true;
    listProperties().then(
      (properties) => {
        if (current) setResult({ key, properties });
      },
      (failure: unknown) => {
        const error = failure instanceof Error ? failure.message : 'Could not load properties.';
        if (current) setResult({ key, error });
      },
    );
    return () => {
      current = false;
    };
  }, [userId, key]);

  const answer = result?.key === key ? result : null;
  const properties = answer?.properties ?? null;
  const error = answer?.error ?? '';

  let body;
  if (loading) {
    body = null;
  } else if (!user) {
    body = (
      <Card>
        <p>Sign in, or continue as a guest, to see your portfolio.</p>
        <Link to="/sign-in" className="mt-2 inline-block font-medium text-brand-link underline">
          Sign in or continue as guest
        </Link>
      </Card>
    );
  } else if (properties === null && !error) {
    body = (
      <p role="status" className="text-ink-soft">
        Loading your portfolio…
      </p>
    );
  } else if (properties === null) {
    body = (
      <Card>
        <ErrorNote>{error}</ErrorNote>
        <Button
          variant="secondary"
          className="mt-3"
          onClick={() => {
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </Card>
    );
  } else if (properties.length === 0) {
    body = (
      <Card>
        <p className="font-medium">Nothing to add up yet.</p>
        <p className="mt-1 text-sm text-ink-soft">
          Record the properties you own and this page shows their total value, equity, debt and
          monthly cash flow.
        </p>
        <Link to="/properties" className="mt-3 inline-block font-medium text-brand-link underline">
          Add your first property
        </Link>
      </Card>
    );
  } else {
    const totals = analysePortfolio(properties);
    // Largest first, keeping each property's share beside it.
    const ranked = properties
      .map((property, index) => ({ property, share: totals.valueSharesPercent[index] ?? 0 }))
      .sort((a, b) => b.property.value - a.property.value);
    const net = totals.netMonthlyCashFlow;
    const NetIcon = net > 0 ? TrendingUp : net < 0 ? TrendingDown : Minus;
    const chosen = properties.find((property) => property.id === selected) ?? null;
    body = (
      <>
        <section aria-labelledby="totals-heading">
          <Card>
            <SectionTitle id="totals-heading" icon={LayoutDashboard}>
              Portfolio totals
            </SectionTitle>
          </Card>
          <p className="sr-only" aria-live="polite">
            Net monthly cash flow {formatRand(net)}. Total equity {formatRand(totals.totalEquity)}.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div
              className={`col-span-2 rounded-2xl p-6 ${
                net > 0
                  ? 'bg-good-soft ring-1 ring-good-line'
                  : 'bg-brand-soft ring-1 ring-brand-line'
              }`}
            >
              <dt className="flex items-center gap-2 text-sm font-medium text-ink-soft">
                <NetIcon size={18} />
                Net monthly cash flow
              </dt>
              <dd className="mt-1 text-5xl font-bold tracking-tight text-ink">{formatRand(net)}</dd>
              <dd className="mt-2 text-ink-soft">
                {net > 0
                  ? 'The portfolio puts money in your pocket each month.'
                  : net < 0
                    ? 'You pay this much towards the portfolio each month.'
                    : 'The portfolio exactly pays for itself each month.'}
              </dd>
            </div>
            <Tile
              icon={Building2}
              label="Total value"
              value={formatRand(totals.totalValue)}
              note={`Across ${String(totals.count)} ${totals.count === 1 ? 'property' : 'properties'}.`}
            />
            <Tile
              icon={PiggyBank}
              label="Total equity"
              value={formatRand(totals.totalEquity)}
              note="Value minus what is owed."
            />
            <Tile
              icon={Landmark}
              label="Total debt"
              value={formatRand(totals.totalDebt)}
              note={`${formatPercent(totals.loanToValuePercent)} of the total value.`}
            />
            <Tile
              icon={Banknote}
              label="Monthly income"
              value={formatRand(totals.monthlyIncome)}
              note={`Costs ${formatRand(totals.monthlyCosts)} and bond payments ${formatRand(totals.monthlyBondPayments)}.`}
            />
          </dl>
        </section>

        <Card>
          <section aria-labelledby="share-heading">
            <SectionTitle id="share-heading" icon={Wallet}>
              Where the value and cash flow sit
            </SectionTitle>
            <p className="mt-2 text-sm text-ink-soft">
              Largest first. Select a property to see all of its figures.
            </p>
            <div className="mt-3">
              <table className="w-full text-sm">
                <caption className="sr-only">Each property&rsquo;s value and cash flow</caption>
                <thead>
                  <tr className="text-left text-ink-soft">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Property and value
                    </th>
                    <th scope="col" className="w-2/5 py-2 pr-3 font-medium">
                      Share of total value
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Monthly cash flow
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map(({ property, share }) => (
                    <tr key={property.id} className="border-t border-line align-middle">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">
                        <button
                          type="button"
                          aria-pressed={selected === property.id}
                          aria-label={`Show details of ${property.name}`}
                          onClick={() => {
                            setSelected((current) =>
                              current === property.id ? null : property.id,
                            );
                          }}
                          className="rounded-lg px-2 py-1 text-left font-semibold text-brand-link underline hover:bg-surface-hover aria-pressed:bg-brand-soft"
                        >
                          {property.name}
                        </button>
                        <span className="mt-0.5 block px-2 text-ink-soft">
                          {formatRand(property.value)}
                        </span>
                      </th>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <div
                            aria-hidden="true"
                            className="h-3 flex-1 rounded-full bg-surface-hover"
                          >
                            <div
                              className="h-3 rounded-full bg-value"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                          <span className="w-14 shrink-0 text-right font-medium">
                            {formatPercent(share)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 text-right">
                        {cashFlowText(analyseProperty(property).monthlyCashFlow)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </Card>
        {chosen ? <Details property={chosen} /> : null}
      </>
    );
  }

  return (
    <div className="space-y-4">
      <PrintHeading title="Portfolio report" />
      <PageHeader title="Dashboard">
        {properties && properties.length > 0 ? (
          <PrintButton documentTitle="RandFolio portfolio report" />
        ) : null}
      </PageHeader>
      {user?.isGuest ? (
        <InfoNote variant="box">
          You are a guest, so this portfolio is deleted
          {user.expiresAt ? ` on ${formatMoment(user.expiresAt)}` : ' after 24 hours'}.{' '}
          <Link to="/register" className="font-medium text-brand-link underline">
            Register to keep it
          </Link>
        </InfoNote>
      ) : null}
      {body}
    </div>
  );
}
