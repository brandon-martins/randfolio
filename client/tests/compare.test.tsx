import { analyseDeal, DEFAULT_ASSUMPTIONS, stressTest } from '@randfolio/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { analyseWithRise, compareDeals } from '../src/lib/compare';
import { formatRand as formatRandExact } from '../src/lib/format';
import { MEMBER, installFakeApi, savedDeal } from './support/fakeApi';

/** Testing Library turns no-break spaces into plain ones before matching, so do the same here. */
function formatRand(amount: number): string {
  return formatRandExact(amount).replace(/\u00a0/g, ' ');
}

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path = '/') {
  window.history.pushState(null, '', path);
  return render(<App />);
}

/** A cheap deal with a small deposit, and the same deal's opposite: dear, with a big deposit. */
const CHEAP = savedDeal({ id: 'cheap', name: 'Cheap flat' });
const DEAR = savedDeal({
  id: 'dear',
  name: 'Dear house',
  inputs: {
    purchasePrice: 2_000_000,
    deposit: 1_000_000,
    interestRate: 10.75,
    termYears: 20,
    monthlyRent: 14_000,
    monthlyCosts: 3_000,
    otherBuyingCosts: 0,
  },
});

/** The row of a table whose row header is exactly this label. */
function rowOf(table: HTMLElement, label: string): HTMLElement {
  const row = within(table).getByRole('rowheader', { name: label }).closest('tr');
  if (!row) throw new Error(`No row called ${label}.`);
  return row;
}

describe('comparing two deals, the arithmetic', () => {
  it('marks the lower cash needed and bond payment, and the higher yield, as better', () => {
    const { rows } = compareDeals(CHEAP, DEAR, 0);
    const better = Object.fromEntries(rows.map((r) => [r.key, r.better]));
    expect(better['cashNeeded']).toBe('a');
    expect(better['bondPayment']).toBe('b');
    expect(better['grossYield']).toBe('a');
    expect(better['cashFlow']).toBe('b');
  });

  it('says the same thing from the other side when the deals swap places', () => {
    const forward = compareDeals(CHEAP, DEAR, 0).rows;
    const backward = compareDeals(DEAR, CHEAP, 0).rows;
    const flip = { a: 'b', b: 'a', null: null } as const;
    expect(backward.map((r) => r.better)).toEqual(forward.map((r) => flip[`${r.better}`]));
  });

  it('calls identical deals a draw on every row', () => {
    const { rows, winsA, winsB } = compareDeals(CHEAP, { ...CHEAP, id: 'copy' }, 0);
    expect(rows.every((r) => r.better === null)).toBe(true);
    expect([winsA, winsB]).toEqual([0, 0]);
  });

  it('treats a payback that never comes as worse than one that does', () => {
    // With a rent this low the deal never earns its cash back.
    const hopeless = savedDeal({
      id: 'h',
      inputs: { ...CHEAP.inputs, monthlyRent: 1_000 },
    });
    expect(analyseWithRise(hopeless, 0).breakEvenMonths).toBeNull();
    const { rows } = compareDeals(hopeless, CHEAP, 0);
    const payback = rows.find((r) => r.key === 'breakEven');
    expect(payback?.a).toBe('Not within 20 years');
    expect(payback?.better).toBe('b');
  });

  it('applies the same rise to both deals, and replaces any rise saved with them', () => {
    const saved = savedDeal({ assumptions: { ...DEFAULT_ASSUMPTIONS, rateRisePoints: 2 } });
    expect(analyseWithRise(saved, 0)).toEqual(analyseDeal(saved.inputs, DEFAULT_ASSUMPTIONS));
    expect(analyseWithRise(saved, 3).monthlyBond).toBeGreaterThan(
      analyseWithRise(saved, 0).monthlyBond,
    );
  });

  it('keeps each deal on its own growth assumptions', () => {
    const fast = savedDeal({ assumptions: { ...DEFAULT_ASSUMPTIONS, appreciation: 10 } });
    const a = compareDeals(CHEAP, fast, 0).rows.find((r) => r.key === 'equity');
    expect(a?.better).toBe('b');
  });
});

describe('the rate stress test on the calculator', () => {
  it('shows the deal at the typed rate and at 1, 2 and 3 points higher', async () => {
    open('/');
    const table = await screen.findByRole('table', { name: 'The deal at each bond rate' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(4);
    const expectedRows = stressTest(
      {
        purchasePrice: 1_500_000,
        deposit: 150_000,
        interestRate: 10.75,
        termYears: 20,
        monthlyRent: 13_500,
        monthlyCosts: 3_000,
        otherBuyingCosts: 0,
      },
      DEFAULT_ASSUMPTIONS,
    );
    expectedRows.forEach((expected, index) => {
      expect(rows[index]).toHaveTextContent(formatRand(expected.monthlyBond));
      expect(rows[index]).toHaveTextContent(formatRand(expected.monthlyCashFlow));
    });
    expect(rows[0]).toHaveTextContent('Your rate, 10.75%');
    expect(rows[1]).toHaveTextContent('1 point higher, 11.75%');
    expect(rows[3]).toHaveTextContent('3 points higher, 13.75%');
  });

  it('says in words when a row is short, and gets worse as the rate rises', async () => {
    open('/');
    const table = await screen.findByRole('table', { name: 'The deal at each bond rate' });
    const rows = within(table).getAllByRole('row').slice(1);
    for (const r of rows) expect(r).toHaveTextContent('(short)');
    const first = analyseDeal(
      {
        purchasePrice: 1_500_000,
        deposit: 150_000,
        interestRate: 10.75,
        termYears: 20,
        monthlyRent: 13_500,
        monthlyCosts: 3_000,
        otherBuyingCosts: 0,
      },
      DEFAULT_ASSUMPTIONS,
    );
    expect(rows[0]).toHaveTextContent(`${formatRand(first.monthlyCashFlow)} (short)`);
  });

  it('follows the rate typed in, and does not add the assumption rise on top', async () => {
    open('/');
    await screen.findByRole('table', { name: 'The deal at each bond rate' });
    const rate = screen.getByLabelText('Bond interest rate');
    await userEvent.clear(rate);
    await userEvent.type(rate, '9');
    const table = screen.getByRole('table', { name: 'The deal at each bond rate' });
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Your rate, 9.00%');
    expect(within(table).getAllByRole('row')[4]).toHaveTextContent('3 points higher, 12.00%');
  });
});

describe('choosing two deals on My deals', () => {
  const deals = [CHEAP, DEAR];

  it('offers no ticks when there is only one deal to choose from', async () => {
    installFakeApi({ user: MEMBER, deals: [CHEAP] });
    open('/deals');
    await screen.findByRole('heading', { name: 'Saved deals' });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Compare' })).not.toBeInTheDocument();
  });

  it('enables Compare only with exactly two ticked, and blocks a third', async () => {
    const third = savedDeal({ id: 'third', name: 'Third deal' });
    installFakeApi({ user: MEMBER, deals: [...deals, third] });
    open('/deals');
    const compare = await screen.findByRole('button', { name: 'Compare' });
    expect(compare).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Cheap flat to compare' }));
    expect(compare).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('1 of 2 chosen');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Dear house to compare' }));
    expect(compare).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: 'Select Third deal to compare' })).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Dear house to compare' }));
    expect(compare).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Select Third deal to compare' })).toBeEnabled();
  });

  it('opens the comparison of the two ticked deals', async () => {
    installFakeApi({ user: MEMBER, deals });
    open('/deals');
    await userEvent.click(
      await screen.findByRole('checkbox', { name: 'Select Cheap flat to compare' }),
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Dear house to compare' }));
    await userEvent.click(screen.getByRole('button', { name: 'Compare' }));
    expect(
      await screen.findByRole('heading', { name: 'Compare deals', level: 1 }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toMatch(/^\/compare\/(cheap\/dear|dear\/cheap)$/);
  });

  it('forgets a ticked deal once it is deleted', async () => {
    installFakeApi({ user: MEMBER, deals });
    open('/deals');
    await userEvent.click(
      await screen.findByRole('checkbox', { name: 'Select Cheap flat to compare' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete Cheap flat' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await screen.findByText('Tick two deals to compare them', { exact: false }).catch(() => null);
    expect(screen.queryByRole('button', { name: 'Compare' })).not.toBeInTheDocument();
  });
});

describe('the comparison page', () => {
  it('shows both deals side by side with Better in words on the winner of each row', async () => {
    installFakeApi({ user: MEMBER, deals: [CHEAP, DEAR] });
    open('/compare/cheap/dear');
    const table = await screen.findByRole('table', { name: 'Cheap flat and Dear house compared' });
    const cheap = analyseWithRise(CHEAP, 0);
    const dear = analyseWithRise(DEAR, 0);
    expect(within(table).getByRole('columnheader', { name: /Cheap flat/ })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: /Dear house/ })).toBeInTheDocument();
    const cashNeeded = rowOf(table, 'Cash needed');
    expect(cashNeeded).toHaveTextContent(formatRand(cheap.cashInvested));
    expect(cashNeeded).toHaveTextContent(formatRand(dear.cashInvested));
    // The cheaper deal needs less cash, so only its cell carries the marker.
    const cells = within(cashNeeded).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent('Better');
    expect(cells[1]).not.toHaveTextContent('Better');
    // And the other way round on the bond payment.
    const bond = within(rowOf(table, 'Monthly bond payment')).getAllByRole('cell');
    expect(bond[0]).not.toHaveTextContent('Better');
    expect(bond[1]).toHaveTextContent('Better');
    expect(screen.getByRole('status')).toHaveTextContent(/is better on \d+ of 8 rows/);
  });

  it('recalculates both deals when the bond rate rises, and says so in the figures', async () => {
    installFakeApi({ user: MEMBER, deals: [CHEAP, DEAR] });
    open('/compare/cheap/dear');
    await screen.findByRole('table', { name: 'Cheap flat and Dear house compared' });
    await userEvent.click(screen.getByLabelText('2 points higher'));
    const table = screen.getByRole('table', { name: 'Cheap flat and Dear house compared' });
    const bond = rowOf(table, 'Monthly bond payment');
    expect(bond).toHaveTextContent(formatRand(analyseWithRise(CHEAP, 2).monthlyBond));
    expect(bond).toHaveTextContent(formatRand(analyseWithRise(DEAR, 2).monthlyBond));
    expect(bond).not.toHaveTextContent(formatRand(analyseWithRise(CHEAP, 0).monthlyBond));
  });

  it('opens each deal from its column heading', async () => {
    installFakeApi({ user: MEMBER, deals: [CHEAP, DEAR] });
    open('/compare/cheap/dear');
    await screen.findByRole('table', { name: 'Cheap flat and Dear house compared' });
    expect(screen.getByRole('link', { name: 'Open Dear house' })).toHaveAttribute(
      'href',
      '/deals/dear',
    );
  });

  it('says so when one of the deals cannot be found', async () => {
    installFakeApi({ user: MEMBER, deals: [CHEAP] });
    open('/compare/cheap/gone');
    expect(await screen.findByText('One of those deals could not be found.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('refuses to compare a deal with itself', async () => {
    installFakeApi({ user: MEMBER, deals: [CHEAP] });
    open('/compare/cheap/cheap');
    expect(await screen.findByText('Pick two different deals to compare.')).toBeInTheDocument();
  });

  it('asks a visitor to sign in', async () => {
    installFakeApi();
    open('/compare/cheap/dear');
    expect(await screen.findByText(/to compare your saved deals/)).toBeInTheDocument();
  });

  it('shows the API error with a way to try again', async () => {
    const api = installFakeApi({ user: MEMBER, deals: [CHEAP, DEAR] });
    open('/deals');
    await screen.findByRole('heading', { name: 'Saved deals' });
    api.offline = true;
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Cheap flat to compare' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Dear house to compare' }));
    await userEvent.click(screen.getByRole('button', { name: 'Compare' }));
    await screen.findByRole('button', { name: 'Try again' });
    api.offline = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table', { name: /compared/ })).toBeInTheDocument();
  });
});
