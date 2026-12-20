import { analyseDeal } from '@randfolio/core';
import { FolderOpen, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { deleteDeal, listDeals, type SavedDeal } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, formatMoment, formatRand } from '../lib/format';
import { Link } from '../lib/router';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote } from './ErrorNote';
import { SectionTitle } from './SectionTitle';

/** The monthly cash flow of a saved deal, worked out by the same core the calculator uses. */
function cashFlowOf(deal: SavedDeal): number {
  return analyseDeal(deal.inputs, deal.assumptions).monthlyCashFlow;
}

/** One saved deal in the list, with Open and a two-step Delete. */
function DealRow({ deal, onDelete }: { deal: SavedDeal; onDelete: (id: string) => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const cashFlow = cashFlowOf(deal);

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold">{deal.name}</p>
        <p className="text-sm text-slate-800">
          Price {formatRand(deal.inputs.purchasePrice)}
          {' · '}
          Monthly cash flow {formatRand(cashFlow)}
          {cashFlow < 0 ? ' (short)' : cashFlow > 0 ? ' (positive)' : ''}
          {' · '}
          Changed {formatDate(deal.updatedAt.slice(0, 10))}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {confirming ? (
          <>
            <span className="text-sm font-medium">Delete {deal.name}?</span>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onDelete(deal.id).finally(() => {
                  setBusy(false);
                  setConfirming(false);
                });
              }}
            >
              Yes, delete
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Link
              to={`/deals/${deal.id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark"
              aria-label={`Open ${deal.name}`}
            >
              <FolderOpen size={16} />
              Open
            </Link>
            <Button
              variant="secondary"
              aria-label={`Delete ${deal.name}`}
              onClick={() => {
                setConfirming(true);
              }}
            >
              <Trash2 size={16} />
              Delete
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

/** The signed-in user's saved deals: open one, delete one, or see why the list is empty. */
export function DealsPage() {
  const { user, loading } = useAuth();
  // The answer is kept with the request it was for, so a retry or a new user counts as loading.
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    deals?: SavedDeal[];
    error?: string;
  } | null>(null);
  const [deleteError, setDeleteError] = useState('');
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
  const deals = answer?.deals ?? null;
  const error = answer?.error ?? '';

  async function remove(id: string) {
    setDeleteError('');
    try {
      await deleteDeal(id);
      setResult((current) =>
        current?.deals
          ? { ...current, deals: current.deals.filter((deal) => deal.id !== id) }
          : current,
      );
    } catch (failure) {
      setDeleteError(failure instanceof Error ? failure.message : 'Could not delete the deal.');
    }
  }

  let body;
  if (loading) {
    body = null;
  } else if (!user) {
    body = (
      <Card>
        <p>Sign in, or continue as a guest, to see your saved deals.</p>
        <Link to="/sign-in" className="mt-2 inline-block font-medium text-brand-dark underline">
          Sign in or continue as guest
        </Link>
      </Card>
    );
  } else if (deals === null && !error) {
    body = (
      <p role="status" className="text-slate-800">
        Loading your deals…
      </p>
    );
  } else if (deals === null) {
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
  } else if (deals.length === 0) {
    body = (
      <Card>
        <p className="font-medium">No saved deals yet.</p>
        <p className="mt-1 text-sm text-slate-800">
          Analyse a deal in the calculator and choose Save deal to keep it here.
        </p>
        <Link to="/" className="mt-3 inline-block font-medium text-brand-dark underline">
          Go to the calculator
        </Link>
      </Card>
    );
  } else {
    body = (
      <Card>
        <SectionTitle icon={FolderOpen}>Saved deals</SectionTitle>
        {deleteError ? <ErrorNote>{deleteError}</ErrorNote> : null}
        <ul className="mt-2 divide-y divide-slate-200">
          {deals.map((deal) => (
            <DealRow key={deal.id} deal={deal} onDelete={remove} />
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-4xl font-semibold">My deals</h1>
      {user?.isGuest ? (
        <p role="note" className="rounded-xl bg-brand-soft p-3 text-sm text-slate-900">
          You are a guest, so these deals are deleted
          {user.expiresAt ? ` on ${formatMoment(user.expiresAt)}` : ' after 24 hours'}.{' '}
          <Link to="/register" className="font-medium text-brand-dark underline">
            Register to keep them
          </Link>
        </p>
      ) : null}
      {body}
    </div>
  );
}
