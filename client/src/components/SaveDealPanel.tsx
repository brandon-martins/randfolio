import { AlertTriangle, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Assumptions, DealInputs } from '@randfolio/core';
import {
  ApiError,
  createDeal,
  listDeals,
  problemFor,
  updateDeal,
  type SavedDeal,
} from '../lib/api';
import { useAuth } from '../lib/auth';
import { sameFigures } from '../lib/sameDeal';
import { Link } from 'react-router';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote } from './ErrorNote';
import { InfoNote } from './InfoNote';
import { SectionTitle } from './SectionTitle';
import { TextField } from './TextField';

/** The properties of the save panel. */
export interface SaveDealPanelProps {
  /** The deal as it stands, or null while the form has errors. */
  current: { inputs: DealInputs; assumptions: Assumptions } | null;
  /** The saved deal being edited, if this page was opened from My deals or has just saved one. */
  saved: SavedDeal | null;
  /** Called with the deal the API returned after a save. */
  onSaved: (deal: SavedDeal) => void;
}

/** Keeps the current deal: sign-in prompts when nobody is, then a name and Save deal. */
export function SaveDealPanel({ current, saved, onSaved }: SaveDealPanelProps) {
  const { user, loading, continueAsGuest } = useAuth();
  const [name, setName] = useState(saved?.name ?? '');
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  // The person's saved deals, to spot a repeat. The key says which request the list answers, so
  // a list for an earlier person or an earlier save is never used (and nothing is blocked while
  // it loads or if it cannot be loaded).
  const [known, setKnown] = useState<{ key: string; deals: SavedDeal[] } | null>(null);
  const knownKey = user ? `${user.id}:${saved?.id ?? 'new'}:${saved?.updatedAt ?? ''}` : null;
  const deals = known && known.key === knownKey ? known.deals : [];

  useEffect(() => {
    if (!knownKey) return;
    let current = true;
    listDeals()
      .then((list) => {
        if (current) setKnown({ key: knownKey, deals: list });
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [knownKey]);

  /** Sends the deal to the API, as a new deal or as a change to the one being edited. */
  async function save(asNew: boolean) {
    if (!current) return;
    setBusy(true);
    setError(null);
    setMessage('');
    try {
      const draft = { name, ...current };
      const result = saved && !asNew ? await updateDeal(saved.id, draft) : await createDeal(draft);
      onSaved(result);
      setMessage(`Saved as "${result.name}".`);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save(false);
  };

  // A deal with the same figures under another name, and whether nothing differs from the saved.
  const repeat = current
    ? deals.find((deal) => deal.id !== saved?.id && sameFigures(deal, current))
    : undefined;
  const sameAsSaved = Boolean(saved && current && sameFigures(saved, current));
  const unchanged = sameAsSaved && name.trim() === saved?.name;

  if (loading) return null;

  if (!user) {
    return (
      <Card className="print:hidden">
        <SectionTitle icon={Save}>Save this deal</SectionTitle>
        <p className="mt-2 text-sm text-ink-soft">
          Sign in, or continue as a guest, to keep this deal and come back to it later.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={() => void continueAsGuest().catch(setError)}>Continue as guest</Button>
          <Link to="/sign-in" className="text-sm font-medium text-brand-link underline">
            Sign in or register
          </Link>
        </div>
        {error instanceof Error ? <ErrorNote>{error.message}</ErrorNote> : null}
      </Card>
    );
  }

  const nameError = problemFor(error, 'name');
  const formError =
    error instanceof ApiError && !nameError
      ? error.message
      : error instanceof Error && !nameError
        ? error.message
        : undefined;

  return (
    <Card className="print:hidden">
      <form aria-label="Save deal" onSubmit={submit} noValidate className="space-y-3">
        <SectionTitle icon={Save}>{saved ? 'Saved deal' : 'Save this deal'}</SectionTitle>
        <TextField
          label="Deal name"
          value={name}
          onChange={setName}
          maxLength={80}
          hint="For example, 12 Oak Street."
          error={nameError}
        />
        {current ? null : (
          <p className="text-sm text-ink-soft">Fix the highlighted fields before saving.</p>
        )}
        {formError ? <ErrorNote>{formError}</ErrorNote> : null}
        {repeat ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-warn-line bg-warn-soft p-2 text-sm"
          >
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <p>
              The same deal already exists: &ldquo;{repeat.name}&rdquo; has exactly these figures.
              Change a figure to keep this one as a different deal.
            </p>
          </div>
        ) : unchanged && !message ? (
          <p className="text-sm text-ink-soft">No changes to save.</p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy || !current || Boolean(repeat) || unchanged}>
            {saved ? 'Save changes' : 'Save deal'}
          </Button>
          {saved ? (
            <Button
              variant="secondary"
              disabled={busy || !current || Boolean(repeat) || sameAsSaved}
              onClick={() => void save(true)}
            >
              Save as new deal
            </Button>
          ) : null}
        </div>
        <p role="status" className="text-sm font-medium text-ink">
          {message}
          {message ? (
            <>
              {' '}
              <Link to="/deals" className="text-brand-link underline">
                See My deals
              </Link>
            </>
          ) : null}
        </p>
        {user.isGuest ? (
          <InfoNote>
            Guest deals are deleted after 24 hours.{' '}
            <Link to="/register" className="font-medium text-brand-link underline">
              Register to keep them
            </Link>
          </InfoNote>
        ) : null}
      </form>
    </Card>
  );
}
