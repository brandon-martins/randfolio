import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

/** The properties of one labelled text, email or password field. */
export interface TextFieldProps {
  /** The visible label. */
  label: string;
  /** What is typed so far. */
  value: string;
  /** Called with the new text on every change. */
  onChange: (value: string) => void;
  /** The kind of field; password hides the text and email brings up the right keyboard. */
  type?: 'text' | 'email' | 'password';
  /** What a password manager or browser may fill in. */
  autoComplete?: string;
  /** A short hint under the field. */
  hint?: string | undefined;
  /** A plain error message, shown under the field and announced to screen readers. */
  error?: string | undefined;
  /** The longest text allowed. */
  maxLength?: number;
}

/** A labelled text field with a hint and an error message tied to it. */
export function TextField(props: TextFieldProps) {
  const { label, value, onChange, type = 'text', autoComplete, hint, error, maxLength } = props;
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === 'password';
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        {label}
      </label>
      <div
        className={`mt-1 flex items-center rounded-xl border bg-slate-50 focus-within:bg-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 ${
          error
            ? 'border-red-700 has-focus-visible:outline-red-700'
            : 'border-slate-300 has-focus-visible:outline-brand'
        }`}
      >
        <input
          id={id}
          type={isPassword && shown ? 'text' : type}
          autoComplete={autoComplete}
          maxLength={maxLength}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="min-h-11 w-full min-w-0 rounded-xl bg-transparent px-3 py-2 text-lg text-slate-900 focus-visible:outline-none"
        />
        {isPassword ? (
          <button
            type="button"
            aria-pressed={shown}
            aria-label={shown ? 'Hide password' : 'Show password'}
            onClick={() => {
              setShown((now) => !now);
            }}
            className="mr-1 flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-medium text-slate-900 hover:bg-slate-200"
          >
            {shown ? <EyeOff size={16} /> : <Eye size={16} />}
            {shown ? 'Hide' : 'Show'}
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="mt-1 text-xs text-slate-700">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-1 flex items-start gap-1 text-sm font-medium text-red-800"
        >
          <CircleAlert size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
