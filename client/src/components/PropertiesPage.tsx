import { analyseProperty } from '@randfolio/core';
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { deleteProperty, listProperties, type SavedProperty } from '../lib/api';
import { useAuth } from '../lib/auth';
import { downloadFile, exportFilename, propertiesCsv, propertiesXlsx } from '../lib/csv';
import { XLSX_TYPE } from '../lib/xlsx';
import { formatMoment, formatPercent, formatRand } from '../lib/format';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote } from './ErrorNote';
import { ExportButtons } from './ExportButtons';
import { InfoNote } from './InfoNote';
import { PropertyForm } from './PropertyForm';
import { SectionTitle } from './SectionTitle';

/** Says in words whether a monthly figure is money in or out, so the sign never stands alone. */
function cashFlowText(amount: number): string {
  if (amount < 0) return `${formatRand(amount)} (short)`;
  if (amount > 0) return `${formatRand(amount)} (positive)`;
  return `${formatRand(amount)} (breaks even)`;
}

/** One recorded property with its figures, Edit and a two-step Delete. */
function PropertyRow({
  property,
  onEdit,
  onDelete,
}: {
  property: SavedProperty;
  onEdit: (property: SavedProperty) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const figures = analyseProperty(property);
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <p className="wrap-break-word text-lg font-semibold">{property.name}</p>
        <dl className="mt-1 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-ink-soft">Value</dt>
            <dd className="font-medium">{formatRand(property.value)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Equity</dt>
            <dd className="font-medium">{formatRand(figures.equity)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Monthly cash flow</dt>
            <dd className="font-medium">{cashFlowText(figures.monthlyCashFlow)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Loan-to-value</dt>
            <dd className="font-medium">{formatPercent(figures.loanToValuePercent)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Gross yield on value</dt>
            <dd className="font-medium">{formatPercent(figures.grossYieldPercent)}</dd>
          </div>
        </dl>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="text-sm font-medium">Delete {property.name}?</span>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onDelete(property.id).finally(() => {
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
            <Button
              aria-label={`Edit ${property.name}`}
              onClick={() => {
                onEdit(property);
              }}
            >
              <Pencil size={16} />
              Edit
            </Button>
            <Button
              variant="danger-quiet"
              aria-label={`Delete ${property.name}`}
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

/** What the form is doing: nothing, adding a property, or changing the one with this id. */
type Editing = null | 'new' | string;

/** The signed-in user's properties: record, change or delete one, or see why the list is empty. */
export function PropertiesPage() {
  const { user, loading } = useAuth();
  // The answer is kept with the request it was for, so a retry or a new user counts as loading.
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    properties?: SavedProperty[];
    error?: string;
  } | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [deleteError, setDeleteError] = useState('');
  const [saved, setSaved] = useState('');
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

  /** Puts a saved property into the list, in name order, replacing any with the same id. */
  function keep(property: SavedProperty) {
    setResult((current) =>
      current?.properties
        ? {
            ...current,
            properties: [
              ...current.properties.filter((other) => other.id !== property.id),
              property,
            ].sort((a, b) => a.name.localeCompare(b.name)),
          }
        : current,
    );
    setSaved(`Saved "${property.name}".`);
    setEditing(null);
  }

  async function remove(id: string) {
    setDeleteError('');
    setSaved('');
    try {
      await deleteProperty(id);
      setResult((current) =>
        current?.properties
          ? { ...current, properties: current.properties.filter((other) => other.id !== id) }
          : current,
      );
    } catch (failure) {
      setDeleteError(failure instanceof Error ? failure.message : 'Could not delete the property.');
    }
  }

  const beingChanged =
    editing && editing !== 'new' ? (properties?.find((p) => p.id === editing) ?? null) : null;
  const form =
    editing === 'new' || beingChanged ? (
      <PropertyForm
        key={editing}
        property={beingChanged}
        onSaved={keep}
        onCancel={() => {
          setEditing(null);
        }}
      />
    ) : null;

  let body;
  if (loading) {
    body = null;
  } else if (!user) {
    body = (
      <Card>
        <p>Sign in, or continue as a guest, to record your properties.</p>
        <Link to="/sign-in" className="mt-2 inline-block font-medium text-brand-link underline">
          Sign in or continue as guest
        </Link>
      </Card>
    );
  } else if (properties === null && !error) {
    body = (
      <p role="status" className="text-ink-soft">
        Loading your properties…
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
  } else {
    body = (
      <>
        {form}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionTitle icon={Building2}>Your properties</SectionTitle>
            {properties.length > 0 ? (
              <ExportButtons
                onExportCsv={() => {
                  downloadFile(
                    exportFilename('properties', 'csv'),
                    propertiesCsv(properties),
                    'text/csv;charset=utf-8',
                  );
                }}
                onExportExcel={() => {
                  downloadFile(
                    exportFilename('properties', 'xlsx'),
                    propertiesXlsx(properties),
                    XLSX_TYPE,
                  );
                }}
              />
            ) : null}
          </div>
          {saved ? (
            <p role="status" className="mt-2 text-sm font-medium">
              {saved}
            </p>
          ) : null}
          {deleteError ? <ErrorNote>{deleteError}</ErrorNote> : null}
          {properties.length === 0 ? (
            <div className="mt-2">
              <p className="font-medium">No properties yet.</p>
              <p className="mt-1 text-sm text-ink-soft">
                Add a property you already own to see its equity, cash flow and yield.
              </p>
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {properties.map((property) => (
                <PropertyRow
                  key={property.id}
                  property={property}
                  onEdit={(chosen) => {
                    setSaved('');
                    setEditing(chosen.id);
                  }}
                  onDelete={remove}
                />
              ))}
            </ul>
          )}
          {editing === null ? (
            <Button
              variant={properties.length === 0 ? 'primary' : 'secondary'}
              className="mt-3"
              onClick={() => {
                setSaved('');
                setEditing('new');
              }}
            >
              <Plus size={16} />
              Add property
            </Button>
          ) : null}
        </Card>
      </>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-4xl font-semibold">My properties</h1>
      {user?.isGuest ? (
        <InfoNote variant="box">
          You are a guest, so these properties are deleted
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
