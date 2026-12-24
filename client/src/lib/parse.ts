/** Reads whole rands from text such as "1 500 000", "R1,500,000" or "1500000"; null if invalid. */
export function parseRands(text: string): number | null {
  const cleaned = text.replace(/[\s\u00a0\u202f,]/g, '').replace(/^R/i, '');
  if (!/^\d{1,15}$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Reads a whole number such as a number of years; null if invalid. */
export function parseWhole(text: string): number | null {
  const cleaned = text.trim();
  if (!/^\d{1,6}$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Reads a percentage such as "10.75", "10,75" or "-1.5"; null if invalid. */
export function parsePercent(text: string): number | null {
  const cleaned = text
    .replace(/[\s\u00a0\u202f]/g, '')
    .replace(',', '.')
    .replace(/%$/, '');
  if (!/^-?\d{1,4}(\.\d{1,4})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Groups the digits of a whole number in threes with plain spaces, for example 1 500 000. */
export function groupDigits(amount: number | string): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** What a rand field holds after an edit, and where the caret goes. */
export interface RandEdit {
  /** The text the field should now show. */
  text: string;
  /** Where the caret belongs in that text. */
  caret: number;
}

/** Text a rand field can regroup: digits, spaces, thousands commas and a leading R. */
const GROUPABLE = /^\s*R?[\d\s\u00a0\u202f,]*$/i;

/** A comma or point and one or two digits at the end looks like cents, which are not accepted. */
const LOOKS_LIKE_CENTS = /[.,]\d{1,2}$/;

/** How many digits there are in a piece of text. */
function digitCount(text: string): number {
  return text.replace(/\D/g, '').length;
}

/** The position just after the given number of digits, and after any space that follows them. */
function caretAfterDigits(text: string, digits: number): number {
  if (digits <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (/\d/.test(text.charAt(i))) seen += 1;
    if (seen === digits) return i + 1;
  }
  return text.length;
}

/**
 * Regroups a rand field as the person types, so 1500000 shows as 1 500 000. Anything that is not
 * plain digits and separators (letters, a minus sign, cents) is left exactly as typed, so the
 * field's own error message explains it instead of the digits being changed silently. Pressing
 * Backspace on a space removes the digit before it, because the space would otherwise grow back.
 *
 * @param raw What the field holds after the keystroke.
 * @param caret Where the caret is in `raw`.
 * @param previous What the field held before the keystroke.
 */
export function regroupRands(raw: string, caret: number, previous: string): RandEdit {
  if (!GROUPABLE.test(raw) || LOOKS_LIKE_CENTS.test(raw)) return { text: raw, caret };
  let digits = raw.replace(/\D/g, '');
  let before = digitCount(raw.slice(0, caret));
  if (groupDigits(digits) === previous && raw.length < previous.length && before > 0) {
    digits = digits.slice(0, before - 1) + digits.slice(before);
    before -= 1;
  }
  const text = groupDigits(digits);
  return { text, caret: caretAfterDigits(text, before) };
}
