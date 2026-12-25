import { ArrowLeft, Check, Scale } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listDeals, type SavedDeal } from '../lib/api';
import { useAuth } from '../lib/auth';
import { COMPARE_RISES, compareDeals } from '../lib/compare';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote } from './ErrorNote';
import { SectionTitle } from './SectionTitle';
import { SegmentedControl } from './SegmentedControl';

/** The choices for the rate rise, as words on the control. */
const RISE_OPTIONS = COMPARE_RISES.map((points) => ({
  key: String(points),
  label: points === 0 ? 'Your rate' : `${points} ${points === 1 ? 'point' : 'points'} higher`,
}));

/** A "Better" marker in words with a tick, so the winner never rests on colour alone. */
function BetterMark() {
  return (
    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-good-soft px-2 py-0.5 text-xs font-medium text-ink ring-1 ring-good-line">
      <Check size={12} aria-hidden="true" />
      Better
    </span>
  );
}

/** The properties of the comparison table. */
interface ComparisonProps {
  /** The deal in the first column. */
  a: SavedDeal;
  /** The deal in the second column. */
  b: SavedDeal;
}

/** Two deals side by side at the chosen rate rise. */
function Comparison({ a, b }: ComparisonProps) {
  const [rise, setRise] = useState('0');
  const points = Number(rise);
  const { rows, winsA, winsB } = compareDeals(a, b, points);
  const summary =
    winsA === winsB
      ? `Neither deal is ahead: ${winsA} rows each.`
      : `${winsA > winsB ? a.name : b.name} is better on ${Math.max(winsA, winsB)} of ${rows.length} rows, ${winsA > winsB ? b.name : a.name} on ${Math.min(winsA, winsB)}.`;

  return (
    <Card>
      <section aria-labelledby="compare-heading">
        <SectionTitle id="compare-heading" icon={Scale}>
          Side by side
        </SectionTitle>
        <div className="mt-3">
          <p className="mb-2 text-sm font-medium">Bond rate for both deals</p>
          <SegmentedControl
            legend="Bond rate for both deals"
            options={RISE_OPTIONS}
            value={rise}
            onChange={setRise}
          />
          <p className="mt-2 text-sm text-ink-soft">
            Each deal keeps its own growth assumptions. Only the bond rate changes, by the same
            number of points for both.
          </p>
        </div>
        <p role="status" className="mt-4 font-medium">
          {summary}
        </p>
        <div className="mt-2 overflow-x-auto" tabIndex={0}>
          <table className="w-full text-sm">
            <caption className="sr-only">
              {a.name} and {b.name} compared
            </caption>
            <thead>
              <tr className="text-left">
                <th scope="col" className="w-2/5 py-2 pr-3 font-medium text-ink-soft">
                  Figure
                </th>
                {[a, b].map((deal) => (
                  <th key={deal.id} scope="col" className="py-2 pr-3 align-bottom font-semibold">
                    <span className="block wrap-break-word">{deal.name}</span>
                    <Link
                      to={`/deals/${deal.id}`}
                      aria-label={`Open ${deal.name}`}
                      className="text-xs font-medium text-brand-link underline"
                    >
                      Open
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-t border-line align-top">
                  <th scope="row" className="py-3 pr-4 text-left font-normal text-ink-soft">
                    {row.label}
                  </th>
                  <td className="py-3 pr-3">
                    <span className="block font-semibold">{row.a}</span>
                    {row.better === 'a' ? <BetterMark /> : null}
                  </td>
                  <td className="py-3 pr-3">
                    <span className="block font-semibold">{row.b}</span>
                    {row.better === 'b' ? <BetterMark /> : null}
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

/** The properties of the compare page. */
export interface ComparePageProps {
  /** The id of the deal in the first column. */
  a: string;
  /** The id of the deal in the second column. */
  b: string;
}

/** Compares two of the signed-in user's saved deals, or says why it cannot. */
export function ComparePage({ a, b }: ComparePageProps) {
  const { user, loading } = useAuth();
  // The answer is kept with the request it was for, so a retry or a new user counts as loading.
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; deals?: SavedDeal[]; error?: string } | null>(
    null,
  );
  const userId = user?.id;
  const key = `${userId ?? ''}:${attempt}`;

  useEffect(() => {
    if (!userId) return;
    let current = true;
    listDeals().then(
      (deals) => {
        if (current) setResult({ key, deals });
      },
      (failure: unknown) => {
        const error = failure instanceof Error ? failure.message : 'Could not load deals.';
        if (current) setResult({ key, error });
      },
    );
    return () => {
      current = false;
    };
  }, [userId, key]);

  const answer = result?.key === key ? result : null;
  const dealA = answer?.deals?.find((deal) => deal.id === a);
  const dealB = answer?.deals?.find((deal) => deal.id === b);

  let body;
  if (loading) {
    body = null;
  } else if (!user) {
    body = (
      <Card>
        <p>Sign in, or continue as a guest, to compare your saved deals.</p>
        <Link to="/sign-in" className="mt-2 inline-block font-medium text-brand-link underline">
          Sign in or continue as guest
        </Link>
      </Card>
    );
  } else if (!answer) {
    body = (
      <p role="status" className="text-ink-soft">
        Loading your deals…
      </p>
    );
  } else if (answer.error) {
    body = (
      <Card>
        <ErrorNote>{answer.error}</ErrorNote>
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
  } else if (a === b) {
    body = (
      <Card>
        <p className="font-medium">Pick two different deals to compare.</p>
      </Card>
    );
  } else if (!dealA || !dealB) {
    body = (
      <Card>
        <p className="font-medium">One of those deals could not be found.</p>
        <p className="mt-1 text-sm text-ink-soft">It may have been deleted.</p>
      </Card>
    );
  } else {
    body = <Comparison key={`${dealA.id}:${dealB.id}`} a={dealA} b={dealB} />;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-4xl font-semibold">Compare deals</h1>
      <Link
        to="/deals"
        className="inline-flex items-center gap-1 text-sm font-medium text-brand-link underline"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Back to My deals
      </Link>
      {body}
    </div>
  );
}
