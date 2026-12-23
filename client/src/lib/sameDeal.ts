import type { Assumptions, DealInputs } from '@randfolio/core';

/** The figures that make a deal what it is: its inputs and assumptions, but not its name. */
export interface DealFigures {
  /** What was entered about the deal. */
  inputs: DealInputs;
  /** The assumptions it is analysed with. */
  assumptions: Assumptions;
}

/** One object as a list of its entries in a fixed order, so key order cannot matter. */
function entriesOf(record: object): [string, unknown][] {
  return Object.entries(record).sort(([a], [b]) => a.localeCompare(b));
}

/** True when two deals have exactly the same inputs and assumptions. The name is ignored. */
export function sameFigures(a: DealFigures, b: DealFigures): boolean {
  return (
    JSON.stringify([entriesOf(a.inputs), entriesOf(a.assumptions)]) ===
    JSON.stringify([entriesOf(b.inputs), entriesOf(b.assumptions)])
  );
}
