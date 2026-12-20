import { useEffect, useState } from 'react';
import { ApiError, getDeal, type SavedDeal } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Link } from '../lib/router';
import { Card } from './Card';
import { CalculatorPage } from './CalculatorPage';
import { ErrorNote } from './ErrorNote';

/** Opens one saved deal in the calculator, or says why it cannot. */
export function DealRoute({ id }: { id: string }) {
  const { user, loading } = useAuth();
  // The answer is kept with the id it was for, so a different id counts as still loading.
  const [result, setResult] = useState<{
    key: string;
    deal?: SavedDeal;
    error?: Error;
  } | null>(null);
  const userId = user?.id;
  const key = `${userId ?? ''}:${id}`;

  useEffect(() => {
    if (!userId) return;
    let current = true;
    getDeal(id).then(
      (found) => {
        if (current) setResult({ key, deal: found });
      },
      (failure: unknown) => {
        const error = failure instanceof Error ? failure : new Error('Could not open it.');
        if (current) setResult({ key, error });
      },
    );
    return () => {
      current = false;
    };
  }, [id, userId, key]);

  const answer = result?.key === key ? result : null;
  const deal = answer?.deal ?? null;
  const error = answer?.error ?? null;

  if (loading) return null;
  if (!user) {
    return (
      <Card>
        <p>Sign in to open this deal.</p>
        <Link to="/sign-in" className="mt-2 inline-block font-medium text-brand-dark underline">
          Sign in or continue as guest
        </Link>
      </Card>
    );
  }
  if (error) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <Card>
        {missing ? (
          <p className="font-medium">That deal could not be found.</p>
        ) : (
          <ErrorNote>{error.message}</ErrorNote>
        )}
        <Link to="/deals" className="mt-2 inline-block font-medium text-brand-dark underline">
          Back to My deals
        </Link>
      </Card>
    );
  }
  if (!deal) {
    return (
      <p role="status" className="text-slate-800">
        Opening the deal…
      </p>
    );
  }
  return (
    <>
      <h1 className="mb-4 text-4xl font-semibold">{deal.name}</h1>
      <CalculatorPage key={deal.id} savedDeal={deal} />
    </>
  );
}
