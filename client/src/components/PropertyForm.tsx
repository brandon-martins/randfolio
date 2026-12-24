import { Building2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  ApiError,
  createProperty,
  problemFor,
  updateProperty,
  type SavedProperty,
} from '../lib/api';
import {
  AMOUNT_FIELDS,
  AMOUNT_LABELS,
  EMPTY_PROPERTY_FORM,
  formFrom,
  readPropertyForm,
  type PropertyForm as FormState,
} from '../lib/properties';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote } from './ErrorNote';
import { NumberField } from './NumberField';
import { SectionTitle } from './SectionTitle';
import { TextField } from './TextField';

/** A hint for each rand field, so it is clear what to enter. */
const HINTS = {
  value: 'What the property is worth today.',
  bondBalance: 'What is still owed on the bond. Enter 0 if there is none.',
  monthlyBondPayment: 'What the bond costs each month. Enter 0 if there is none.',
  monthlyRent: 'The rent coming in each month. Enter 0 if it is not let.',
  monthlyCosts: 'Rates, levies and upkeep each month.',
} as const;

/** The properties of the property form. */
export interface PropertyFormProps {
  /** The property being changed, or null when adding a new one. */
  property: SavedProperty | null;
  /** Called with the property the API returned after a save. */
  onSaved: (property: SavedProperty) => void;
  /** Called when the person gives up. */
  onCancel: () => void;
}

/** A form to record a property, or to change one that is already recorded. */
export function PropertyForm({ property, onSaved, onCancel }: PropertyFormProps) {
  const [form, setForm] = useState<FormState>(property ? formFrom(property) : EMPTY_PROPERTY_FORM);
  const [problems, setProblems] = useState<Partial<Record<keyof FormState, string>>>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const set = (field: keyof FormState) => (text: string) => {
    setForm((current) => ({ ...current, [field]: text }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const reading = readPropertyForm(form);
    if (!reading.ok) {
      setProblems(reading.problems);
      setError(null);
      return;
    }
    setProblems({});
    setError(null);
    setBusy(true);
    try {
      const saved = property
        ? await updateProperty(property.id, reading.draft)
        : await createProperty(reading.draft);
      onSaved(saved);
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  }

  const problem = (field: keyof FormState) => problems[field] ?? problemFor(error, field);
  const anyFieldProblem = (['name', ...AMOUNT_FIELDS] as const).some((f) => problem(f));
  const formError =
    error instanceof Error && !(error instanceof ApiError && anyFieldProblem)
      ? error.message
      : undefined;

  return (
    <Card>
      <form
        aria-label={property ? 'Change property' : 'Add property'}
        onSubmit={(event) => void submit(event)}
        noValidate
        className="space-y-3"
      >
        <SectionTitle icon={Building2}>
          {property ? 'Change property' : 'Add property'}
        </SectionTitle>
        <TextField
          label="Property name"
          value={form.name}
          onChange={set('name')}
          maxLength={80}
          hint="For example, 14 Jacaranda Road."
          error={problem('name')}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {AMOUNT_FIELDS.map((field) => (
            <NumberField
              key={field}
              label={AMOUNT_LABELS[field]}
              value={form[field]}
              onChange={set(field)}
              prefix="R"
              grouped
              hint={HINTS[field]}
              error={problem(field)}
            />
          ))}
        </div>
        {formError ? <ErrorNote>{formError}</ErrorNote> : null}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy}>
            {property ? 'Save changes' : 'Add property'}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
