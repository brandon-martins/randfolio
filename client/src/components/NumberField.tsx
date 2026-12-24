import { CircleAlert } from 'lucide-react';
import { useId, useLayoutEffect, useRef } from 'react';
import { regroupRands } from '../lib/parse';

/** The properties of one labelled text field. */
export interface NumberFieldProps {
  /** The visible label. */
  label: string;
  /** What is typed so far. */
  value: string;
  /** Called with the new text on every change. */
  onChange: (value: string) => void;
  /** A plain error message, shown under the field and announced to screen readers. */
  error?: string | undefined;
  /** A short hint, for example the unit. */
  hint?: string | undefined;
  /** A prefix shown inside the field, such as R. */
  prefix?: string | undefined;
  /** A suffix shown inside the field, such as % or years. */
  suffix?: string | undefined;
  /** Whether the phone keypad should offer a decimal point. */
  decimal?: boolean | undefined;
  /** Whether the text is whole rands, grouped in threes as it is typed (1 500 000). */
  grouped?: boolean | undefined;
}

/** A labelled number field with a unit, a hint and an error message tied to it. */
export function NumberField(props: NumberFieldProps) {
  const { label, value, onChange, error, hint, prefix, suffix, decimal = false } = props;
  const grouped = props.grouped ?? false;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  // Regrouping replaces the text, which would send the caret to the end; put it back.
  useLayoutEffect(() => {
    if (caret.current !== null && input.current) {
      input.current.setSelectionRange(caret.current, caret.current);
    }
    caret.current = null;
  }, [value]);

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div
        className={`mt-1 flex items-center rounded-xl border bg-surface-muted focus-within:bg-surface has-focus-visible:outline-3 has-focus-visible:outline-offset-2 ${
          error
            ? 'border-danger-line has-focus-visible:outline-danger-line'
            : 'border-line-strong has-focus-visible:outline-focus'
        }`}
      >
        {prefix ? <span className="whitespace-nowrap pl-3 text-ink-soft">{prefix}</span> : null}
        <input
          id={id}
          ref={input}
          type="text"
          inputMode={decimal ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={value}
          onChange={(event) => {
            const raw = event.target.value;
            if (!grouped) {
              onChange(raw);
              return;
            }
            const edit = regroupRands(raw, event.target.selectionStart ?? raw.length, value);
            caret.current = edit.caret;
            onChange(edit.text);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="min-h-11 w-full min-w-0 rounded-xl bg-transparent px-3 py-2 text-lg font-medium text-ink focus-visible:outline-none"
        />
        {suffix ? <span className="whitespace-nowrap pr-3 text-ink-soft">{suffix}</span> : null}
      </div>
      {hint ? (
        <p id={hintId} className="mt-1 text-xs text-ink-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-1 flex items-start gap-1 text-sm font-medium text-danger"
        >
          <CircleAlert size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
