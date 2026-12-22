import { analyseDeal, DEFAULT_ASSUMPTIONS } from '@randfolio/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { CalculatorPage } from '../src/components/CalculatorPage';
import { formatRand as formatRandExact } from '../src/lib/format';
import { Providers } from './support/providers';
import { EXAMPLE_DEAL, readForm, DEFAULT_ASSUMPTION_TEXT } from '../src/lib/form';

/** Testing Library turns no-break spaces into plain ones before matching, so do the same here. */
function formatRand(amount: number): string {
  return formatRandExact(amount).replace(/\u00a0/g, ' ');
}

const TODAY = new Date('2026-12-18T10:00:00Z');

/** The result the core gives for the example deal, which the page must agree with. */
function expected() {
  const form = readForm(EXAMPLE_DEAL, DEFAULT_ASSUMPTION_TEXT);
  return analyseDeal(form.inputs!, DEFAULT_ASSUMPTIONS);
}

/** Replaces the text in a field. */
async function type(label: string, text: string) {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  if (text) await userEvent.type(field, text);
}

describe('the calculator page', () => {
  it('shows the example deal with the same figures the core produces', () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    const result = expected();
    const results = screen.getByRole('region', { name: 'Deal results' });
    expect(within(results).getByText(formatRand(result.cashInvested))).toBeInTheDocument();
    expect(within(results).getByText(formatRand(result.monthlyBond))).toBeInTheDocument();
    expect(within(results).getByText(formatRand(result.monthlyCashFlow))).toBeInTheDocument();
    expect(screen.getByText('This is an example deal.', { exact: false })).toBeInTheDocument();
  });

  it('updates the results as the user types', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    const results = screen.getByRole('region', { name: 'Deal results' });
    expect(within(results).getByText(formatRand(expected().monthlyBond))).toBeInTheDocument();
    await type('Monthly rent', '20000');
    const form = readForm({ ...EXAMPLE_DEAL, monthlyRent: '20000' }, DEFAULT_ASSUMPTION_TEXT);
    const next = analyseDeal(form.inputs!, DEFAULT_ASSUMPTIONS);
    expect(screen.getAllByText(formatRand(next.monthlyCashFlow)).length).toBeGreaterThan(0);
  });

  it('says in words whether the monthly cash flow is a gain or a cost', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    await type('Monthly rent', '1000');
    expect(screen.getByText(/You pay this much towards the deal each month/)).toBeInTheDocument();
    await type('Monthly rent', '40000');
    expect(screen.getByText(/puts money in your pocket/)).toBeInTheDocument();
  });

  it('hides the results and explains the error when the deposit exceeds the price', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    await type('Deposit', '2000000');
    const field = screen.getByLabelText('Deposit');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Deposit cannot exceed the price.');
    expect(field).toHaveAccessibleDescription(/Deposit cannot exceed the price/);
    expect(screen.queryByRole('region', { name: 'Deal results' })).not.toBeInTheDocument();
    expect(screen.getByText('Fix the highlighted fields to see the results.')).toBeInTheDocument();
    await type('Deposit', '150000');
    expect(screen.getByRole('region', { name: 'Deal results' })).toBeInTheDocument();
  });

  it('handles a deposit of zero without breaking', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    await type('Deposit', '0');
    expect(screen.getByRole('region', { name: 'Deal results' })).toBeInTheDocument();
    expect(screen.queryByText(/Infinity|NaN/)).not.toBeInTheDocument();
  });

  it('shows a clear message when the cash is never earned back', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    await type('Monthly rent', '1000');
    const results = screen.getByRole('region', { name: 'Deal results' });
    expect(within(results).getByText('Not within 20 years')).toBeInTheDocument();
  });

  it('lists the buying costs, adding up to the total', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    await userEvent.click(screen.getByText('Where the buying costs come from'));
    const table = screen.getByRole('table', { name: 'Buying costs in rands' });
    expect(within(table).getByText('Transfer duty (SARS)')).toBeInTheDocument();
    expect(within(table).getByText(formatRand(expected().buyingCosts.total))).toBeInTheDocument();
  });

  it('shows all twenty years in a table', () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    const table = screen.getByRole('table', { name: 'Year-by-year figures in rands' });
    expect(within(table).getAllByRole('row')).toHaveLength(21);
    expect(screen.getByText(/Selling costs and tax are not included/)).toBeInTheDocument();
  });

  it('opens on the value, bond and equity chart and lets the user switch its view', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    expect(screen.getByRole('figure')).toHaveAccessibleName(
      'Chart of Value, bond and equity over 20 years',
    );
    expect(screen.getByRole('radio', { name: 'Value, bond and equity' })).toBeChecked();
    const last = expected().projection[19]!;
    expect(
      screen.getByText(
        `After 20 years: property value ${formatRand(last.propertyValue)}, bond balance ${formatRand(last.loanBalance)}, equity ${formatRand(last.equity)}.`,
        { exact: false },
      ),
    ).toBeInTheDocument();
    // The legend names all three series, so the lines are never told apart by colour alone.
    for (const name of ['Property value', 'Bond balance', 'Equity']) {
      expect(
        await screen.findByText(name, { selector: '.recharts-legend-item-text' }),
      ).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole('radio', { name: 'Cash flow added up' }));
    expect(screen.getByRole('figure')).toHaveAccessibleName(
      'Chart of Cash flow added up over 20 years',
    );
    expect(screen.getByText(/Cash flow added up: R/)).toBeInTheDocument();
    expect(await screen.findByText('Year', { selector: 'text, tspan' })).toBeInTheDocument();
  });

  it('shows where each month\u2019s money goes', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    const result = expected();
    const section = screen.getByRole('region', { name: /Where each month/ });
    expect(within(section).getByText(formatRand(13_500))).toBeInTheDocument();
    expect(within(section).getByText(formatRand(result.monthlyBond))).toBeInTheDocument();
    expect(within(section).getByText(formatRand(3_000))).toBeInTheDocument();
    expect(
      within(section).getByText(`Short each month: ${formatRand(result.monthlyCashFlow)}`, {
        exact: false,
      }),
    ).toBeInTheDocument();
    await type('Monthly rent', '40000');
    // Clearing the field hides the results, so the section is looked up again.
    expect(screen.getByRole('region', { name: /Where each month/ })).toHaveTextContent(
      /Left over each month/,
    );
  });
});

describe('the assumptions panel', () => {
  it('is closed at first and shows each source and date when opened', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    const panel = screen.getByText('Assumptions').closest('details')!;
    expect(panel).not.toHaveAttribute('open');
    await userEvent.click(screen.getByText('Assumptions'));
    expect(panel).toHaveAttribute('open');
    expect(screen.getByText(/defaults are assumptions, not forecasts/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /PayProp Rental Index/ });
    expect(link).toHaveAttribute('href', expect.stringContaining('payprop.com'));
    expect(screen.getByText(/30 July 2026/)).toBeInTheDocument();
  });

  it('shows a change on the result and resets to the defaults', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    expect(screen.getByTestId('assumptions-used')).toHaveTextContent('the defaults');
    await userEvent.click(screen.getByText('Assumptions'));
    await type('Interest-rate rise (stress test)', '2');
    const used = screen.getByTestId('assumptions-used');
    expect(used).toHaveAttribute('role', 'note');
    expect(used).toHaveTextContent('Interest-rate rise (stress test) 2 points (default 0)');
    expect(used).not.toHaveTextContent('rateRisePoints');
    const results = screen.getByRole('region', { name: 'Deal results' });
    expect(within(results).getByText('12.75%', { exact: false })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    expect(screen.getByTestId('assumptions-used')).toHaveTextContent('the defaults');
    expect(screen.getByLabelText('Interest-rate rise (stress test)')).toHaveValue('0');
  });

  it('rejects an assumption outside the allowed range', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    await userEvent.click(screen.getByText('Assumptions'));
    await type('Rent growth', '80');
    expect(screen.getByRole('alert')).toHaveTextContent('Rent growth must be from -10 to 30');
    expect(screen.queryByRole('region', { name: 'Deal results' })).not.toBeInTheDocument();
  });

  it('asks for a review only when the defaults are more than six months old', () => {
    const { unmount } = render(<CalculatorPage today={new Date('2027-06-13T00:00:00Z')} />, {
      wrapper: Providers,
    });
    expect(screen.queryByText(/Review these assumptions/)).not.toBeInTheDocument();
    unmount();
    render(<CalculatorPage today={new Date('2027-06-15T00:00:00Z')} />, { wrapper: Providers });
    expect(screen.getByText(/Review these assumptions/)).toBeInTheDocument();
  });
});

describe('the page', () => {
  it('has a skip link, a heading, navigation and the not-advice note', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Skip to the content' })).toHaveAttribute(
      'href',
      '#main',
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Does this property deal work?',
    );
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    // The mark is decoration; the link is named by the wordmark.
    const brand = screen.getByRole('link', { name: 'RandFolio' });
    expect(brand).toHaveAttribute('href', '/');
    expect(brand.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByText(/not financial advice/i).length).toBeGreaterThan(0);
  });

  it('gives every field a label', () => {
    render(<App />);
    for (const label of [
      'Purchase price',
      'Deposit',
      'Bond interest rate',
      'Bond term',
      'Monthly rent',
      'Monthly costs',
      'Other buying costs',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });
});

describe('the icons', () => {
  it('are decoration: every icon is hidden from screen readers and the headings keep their names', async () => {
    const { container } = render(<App />);
    await userEvent.click(screen.getByText('Assumptions'));
    const icons = container.querySelectorAll('svg.lucide');
    expect(icons.length).toBeGreaterThan(15);
    for (const icon of icons)
      expect(icon, icon.getAttribute('class') ?? '').toHaveAttribute('aria-hidden', 'true');
    // Every svg outside the chart is either an icon or the logo, and none is announced.
    for (const svg of container.querySelectorAll('svg:not(.recharts-surface)')) {
      expect(svg).toHaveAttribute('aria-hidden', 'true');
    }
    for (const name of [
      'Parameters',
      'Deal results',
      'Where each month\u2019s money goes',
      '20-year projection',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
  });

  it('show the direction of the monthly cash flow as a shape as well as a sign', async () => {
    const { container } = render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    const results = () => screen.getByRole('region', { name: 'Deal results' });
    const hero = () => within(results()).getByText('Monthly cash flow').closest('dt')!;
    expect(hero().querySelector('svg')).toHaveClass('lucide-trending-down');
    await type('Monthly rent', '40000');
    expect(hero().querySelector('svg')).toHaveClass('lucide-trending-up');
    expect(container).toBeTruthy();
  });

  it('lets a link that opens a new tab say so in words', async () => {
    render(<CalculatorPage today={TODAY} />, { wrapper: Providers });
    await userEvent.click(screen.getByText('Assumptions'));
    expect(screen.getAllByText('(opens in a new tab)', { exact: false }).length).toBeGreaterThan(0);
  });
});

describe('the error boundary', () => {
  it('shows a message and recovers when Retry is pressed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let broken = true;
    function Fragile() {
      if (broken) throw new Error('boom');
      return <p>All good</p>;
    }
    render(
      <ErrorBoundary area="chart">
        <Fragile />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('The chart could not be shown.');
    broken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText('All good')).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
