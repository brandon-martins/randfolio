import { analyseDeal } from '@randfolio/core';
import { FolderOpen, Scale, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { deleteDeal, listDeals, type SavedDeal } from '../lib/api';
import { useAuth } from '../lib/auth';
import { downloadFile, exportFilename, dealsCsv, dealsXlsx } from '../lib/csv';
import { XLSX_TYPE } from '../lib/xlsx';
import { formatDate, formatMoment, formatRand } from '../lib/format';
import { Link, useNavigate } from 'react-router';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote } from './ErrorNote';
import { ExportButtons } from './ExportButtons';
import { InfoNote } from './InfoNote';
import { SectionTitle } from './SectionTitle';

/** The monthly cash flow of a saved deal, worked out by the same core the calculator uses. */
function cashFlowOf(deal: SavedDeal): number {
  return analyseDeal(deal.inputs, deal.assumptions).monthlyCashFlow;
}

/** One saved deal in the list, with Open and a two-step Delete. */
function DealRow({
  deal,
  onDelete,
  choice,
}: {
  deal: SavedDeal;
  onDelete: (id: string) => Promise<void>;
  /** Present when deals can be ticked for comparing. */
  choice?: { checked: boolean; disabled: boolean; onToggle: () => void };
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const cashFlow = cashFlowOf(deal);

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {choice ? (
          <input
            type="checkbox"
            aria-label={`Select ${deal.name} to compare`}
            className="mt-1 size-5 shrink-0 accent-brand"
            checked={choice.checked}
            disabled={choice.disabled}
            onChange={choice.onToggle}
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="wrap-break-word text-lg font-semibold">{deal.name}</p>
          <p className="text-sm text-ink-soft">
            Price {formatRand(deal.inputs.purchasePrice)}
            {' · '}
            Monthly cash flow {formatRand(cashFlow)}
            {cashFlow < 0 ? ' (short)' : cashFlow > 0 ? ' (positive)' : ''}
            {' · '}
            Changed {formatDate(deal.updatedAt.slice(0, 10))}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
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
              variant="danger-quiet"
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
  const [chosen, setChosen] = useState<string[]>([]);
  const navigate = useNavigate();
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
      setChosen((current) => current.filter((other) => other !== id));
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
        <Link to="/sign-in" className="mt-2 inline-block font-medium text-brand-link underline">
          Sign in or continue as guest
        </Link>
      </Card>
    );
  } else if (deals === null && !error) {
    body = (
      <p role="status" className="text-ink-soft">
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
        <p className="mt-1 text-sm text-ink-soft">
          Analyse a deal in the calculator and choose Save deal to keep it here.
        </p>
        <Link to="/" className="mt-3 inline-block font-medium text-brand-link underline">
          Go to the calculator
        </Link>
      </Card>
    );
  } else {
    body = (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle icon={FolderOpen}>Saved deals</SectionTitle>
          <ExportButtons
            onExportCsv={() => {
              downloadFile(
                exportFilename('deals', 'csv'),
                dealsCsv(deals),
                'text/csv;charset=utf-8',
              );
            }}
            onExportExcel={() => {
              downloadFile(exportFilename('deals', 'xlsx'), dealsXlsx(deals), XLSX_TYPE);
            }}
          />
        </div>
        {deleteError ? <ErrorNote>{deleteError}</ErrorNote> : null}
        {deals.length >= 2 ? (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <p className="text-sm text-ink-soft" role="status">
              {chosen.length === 2
                ? 'Two deals chosen.'
                : `Tick two deals to compare them (${chosen.length} of 2 chosen).`}
            </p>
            <Button
              variant="secondary"
              disabled={chosen.length !== 2}
              onClick={() => {
                const [first, second] = chosen;
                if (first && second) void navigate(`/compare/${first}/${second}`);
              }}
            >
              <Scale size={16} />
              Compare
            </Button>
          </div>
        ) : null}
        <ul className="mt-2 divide-y divide-line">
          {deals.map((deal) => (
            <DealRow
              key={deal.id}
              deal={deal}
              onDelete={remove}
              {...(deals.length >= 2
                ? {
                    choice: {
                      checked: chosen.includes(deal.id),
                      disabled: chosen.length >= 2 && !chosen.includes(deal.id),
                      onToggle: () => {
                        setChosen((current) =>
                          current.includes(deal.id)
                            ? current.filter((other) => other !== deal.id)
                            : [...current, deal.id],
                        );
                      },
                    },
                  }
                : {})}
            />
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-4xl font-semibold">My deals</h1>
      {user?.isGuest ? (
        <InfoNote variant="box">
          You are a guest, so these deals are deleted
          {user.expiresAt ? ` on ${formatMoment(user.expiresAt)}` : ' after 24 hours'}.{' '}
          <Link to="/register" className="font-medium text-brand-link underline">
            Register to keep them
          </Link>
        </InfoNote>
      ) : null}
      {body}
    </div>
  );
}
