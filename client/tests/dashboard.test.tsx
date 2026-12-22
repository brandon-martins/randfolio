import { analysePortfolio } from '@randfolio/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { formatRand as formatRandExact } from '../src/lib/format';
import { GUEST, MEMBER, installFakeApi, savedProperty } from './support/fakeApi';

/** Testing Library turns no-break spaces into plain ones before matching, so do the same here. */
function formatRand(amount: number): string {
  return formatRandExact(amount).replace(/\u00a0/g, ' ');
}

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path = '/dashboard') {
  window.history.pushState(null, '', path);
  return render(<App />);
}

const SMALL = savedProperty({ id: 'small', name: 'Aloe Lodge' });
const BIG = savedProperty({
  id: 'big',
  name: 'Sea Point flat',
  value: 3_000_000,
  bondBalance: 2_500_000,
  monthlyBondPayment: 25_000,
  monthlyRent: 19_000,
  monthlyCosts: 4_000,
});

/** The tile whose label is exactly this, as the element holding its figure and note. */
function tile(label: string): HTMLElement {
  const box = screen.getByText(label, { selector: 'dt' }).parentElement;
  if (!box) throw new Error(`No tile called ${label}.`);
  return box;
}

describe('the dashboard', () => {
  it('has a link in the main navigation that marks the current page', async () => {
    installFakeApi({ user: MEMBER });
    open();
    const link = await screen.findByRole('link', { name: 'Dashboard' });
    expect(link).toHaveAttribute('href', '/dashboard');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('asks a visitor to sign in', async () => {
    installFakeApi();
    open();
    expect(await screen.findByText(/to see your portfolio/)).toBeInTheDocument();
  });

  it('tells a guest the portfolio is deleted, and offers to keep it', async () => {
    installFakeApi({ user: GUEST });
    open();
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent('this portfolio is deleted');
  });

  it('shows an empty state that links to My properties', async () => {
    installFakeApi({ user: MEMBER });
    open();
    expect(await screen.findByText('Nothing to add up yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add your first property' })).toHaveAttribute(
      'href',
      '/properties',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('adds up the totals across properties', async () => {
    installFakeApi({ user: MEMBER, properties: [SMALL, BIG] });
    open();
    await screen.findByText('Total value');
    const totals = analysePortfolio([SMALL, BIG]);
    expect(tile('Total value')).toHaveTextContent(formatRand(totals.totalValue));
    expect(tile('Total value')).toHaveTextContent('Across 2 properties.');
    expect(tile('Total equity')).toHaveTextContent(formatRand(totals.totalEquity));
    expect(tile('Total debt')).toHaveTextContent(formatRand(totals.totalDebt));
    expect(tile('Total debt')).toHaveTextContent('74.00% of the total value.');
    expect(tile('Monthly income')).toHaveTextContent(formatRand(totals.monthlyIncome));
    expect(tile('Net monthly cash flow')).toHaveTextContent(formatRand(totals.netMonthlyCashFlow));
  });

  it('says in words when the portfolio costs money each month', async () => {
    installFakeApi({ user: MEMBER, properties: [SMALL, BIG] });
    open();
    await screen.findByText('Total value');
    expect(screen.getByText(/You pay this much towards the portfolio each month/)).toBeVisible();
  });

  it('says in words when the portfolio pays for itself and more', async () => {
    installFakeApi({ user: MEMBER, properties: [SMALL] });
    open();
    await screen.findByText('Total value');
    expect(screen.getByText(/puts money in your pocket each month/)).toBeVisible();
    expect(tile('Total value')).toHaveTextContent('Across 1 property.');
  });

  it('lists the largest property first with its share of the value', async () => {
    installFakeApi({ user: MEMBER, properties: [SMALL, BIG] });
    open();
    const table = await screen.findByRole('table', { name: /value and cash flow/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('Sea Point flat');
    expect(rows[0]).toHaveTextContent('R3 000 000');
    expect(rows[0]).toHaveTextContent('60.00%');
    expect(rows[1]).toHaveTextContent('Aloe Lodge');
    expect(rows[1]).toHaveTextContent('40.00%');
    expect(rows[0]).toHaveTextContent('(short)');
    expect(rows[1]).toHaveTextContent('(positive)');
  });

  it('shows every figure of a property when it is selected, and hides them again', async () => {
    installFakeApi({ user: MEMBER, properties: [SMALL, BIG] });
    open();
    const button = await screen.findByRole('button', { name: 'Show details of Aloe Lodge' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('region', { name: 'Aloe Lodge' })).not.toBeInTheDocument();
    await userEvent.click(button);
    const details = screen.getByRole('region', { name: 'Aloe Lodge' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(within(details).getByText('Bond balance').nextElementSibling).toHaveTextContent(
      'R1 200 000',
    );
    expect(within(details).getByText('Equity').nextElementSibling).toHaveTextContent('R800 000');
    expect(within(details).getByRole('link', { name: /My properties/ })).toHaveAttribute(
      'href',
      '/properties',
    );
    await userEvent.click(button);
    expect(screen.queryByRole('region', { name: 'Aloe Lodge' })).not.toBeInTheDocument();
  });

  it('switches the details when another property is selected', async () => {
    installFakeApi({ user: MEMBER, properties: [SMALL, BIG] });
    open();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Show details of Aloe Lodge' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Show details of Sea Point flat' }));
    expect(screen.getByRole('region', { name: 'Sea Point flat' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Aloe Lodge' })).not.toBeInTheDocument();
  });

  it('offers to try again when the properties cannot be loaded', async () => {
    const api = installFakeApi({ user: MEMBER, properties: [SMALL] });
    open('/');
    await screen.findByRole('link', { name: 'Dashboard' });
    api.offline = true;
    await userEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    api.offline = false;
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Total value')).toBeInTheDocument();
  });
});
