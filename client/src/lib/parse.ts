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
