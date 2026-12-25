import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { CalculatorPage } from '../src/components/CalculatorPage';
import { PrintButton, PrintHeading } from '../src/components/PrintReport';
import { GUEST, MEMBER, installFakeApi, savedDeal, savedProperty } from './support/fakeApi';
import { Providers } from './support/providers';

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path: string) {
  window.history.pushState(null, '', path);
  return render(<App />);
}

let print: ReturnType<typeof vi.fn>;

beforeEach(() => {
  print = vi.fn();
  window.print = print as unknown as typeof window.print;
});

afterEach(() => {
  window.localStorage.clear();
});

describe('the print heading', () => {
  it('names the product, the report, the subject and the day', () => {
    render(
      <PrintHeading title="Deal report" subject="12 Oak Street" today={new Date(2026, 11, 24)} />,
    );
    expect(screen.getByText('RandFolio')).toBeInTheDocument();
    expect(screen.getByText('Deal report')).toBeInTheDocument();
    expect(screen.getByText('12 Oak Street')).toBeInTheDocument();
    expect(screen.getByText('Prepared on 24 December 2026')).toBeInTheDocument();
  });

  it('is hidden on screen and shown on paper', () => {
    const { container } = render(<PrintHeading title="Portfolio report" />);
    const heading = container.firstElementChild;
    expect(heading).toHaveClass('hidden');
    expect(heading).toHaveClass('print:block');
  });

  it('leaves out the subject when there is none', () => {
    render(<PrintHeading title="Portfolio report" today={new Date(2026, 0, 5)} />);
    expect(screen.getByText('Prepared on 5 January 2026')).toBeInTheDocument();
    expect(screen.queryByText('12 Oak Street')).toBeNull();
  });
});

describe('the print button', () => {
  it('opens the print dialog and names the page for the saved file while it is open', async () => {
    let titleDuringPrint = '';
    print.mockImplementation(() => {
      titleDuringPrint = document.title;
    });
    const before = document.title;
    render(<PrintButton documentTitle="RandFolio deal report - Flat" />);
    await userEvent.click(screen.getByRole('button', { name: 'Print or save as PDF' }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(titleDuringPrint).toBe('RandFolio deal report - Flat');

    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(document.title).toBe(before);
  });

  it('is not printed itself', () => {
    render(<PrintButton documentTitle="x" />);
    expect(screen.getByRole('button', { name: 'Print or save as PDF' })).toHaveClass(
      'print:hidden',
    );
  });
});

describe('the deal report', () => {
  it('has a print button, a print heading with the saved deal and a fixed date', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    render(
      <Providers>
        <CalculatorPage savedDeal={savedDeal()} today={new Date(2026, 11, 24)} />
      </Providers>,
    );
    expect(await screen.findByRole('button', { name: 'Print or save as PDF' })).toBeInTheDocument();
    expect(screen.getByText('Deal report')).toBeInTheDocument();
    expect(screen.getAllByText('12 Oak Street').length).toBeGreaterThan(0);
    expect(screen.getByText('Prepared on 24 December 2026')).toBeInTheDocument();
  });

  it('calls an unsaved deal the example deal and asks for the report by that name', async () => {
    installFakeApi({ user: MEMBER });
    render(
      <Providers>
        <CalculatorPage today={new Date(2026, 11, 24)} />
      </Providers>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Print or save as PDF' }));
    expect(screen.getByText('Example deal')).toBeInTheDocument();
    expect(print).toHaveBeenCalled();
    expect(document.title).toBe('RandFolio deal report - Example deal');
  });

  it('has no print button while a field is wrong', async () => {
    installFakeApi({ user: MEMBER });
    render(
      <Providers>
        <CalculatorPage />
      </Providers>,
    );
    await screen.findByRole('button', { name: 'Print or save as PDF' });
    const price = await screen.findByLabelText('Purchase price');
    await userEvent.clear(price);
    await userEvent.type(price, 'lots');
    expect(screen.queryByRole('button', { name: 'Print or save as PDF' })).toBeNull();
  });

  it('offers no print button to someone who has not signed in or continued as a guest', async () => {
    installFakeApi({ user: null });
    open('/');
    await screen.findByRole('link', { name: 'Sign in' });
    expect(screen.getByLabelText('Purchase price')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Print or save as PDF' })).toBeNull();
  });

  it('offers it to a guest too', async () => {
    installFakeApi({ user: GUEST });
    open('/');
    expect(await screen.findByRole('button', { name: 'Print or save as PDF' })).toBeInTheDocument();
  });

  it('puts the button in the title row, as on the dashboard', async () => {
    installFakeApi({ user: MEMBER });
    open('/');
    const button = await screen.findByRole('button', { name: 'Print or save as PDF' });
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent('Does this property deal work?');
    expect(button.parentElement).toBe(title.parentElement);
    expect(title).toHaveClass('print:hidden');
  });

  it('does the same on a saved deal, whose title is its name', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    open('/deals/' + savedDeal().id);
    const button = await screen.findByRole('button', { name: 'Print or save as PDF' });
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent('12 Oak Street');
    expect(button.parentElement).toBe(title.parentElement);
    expect(title).toHaveClass('print:hidden');
  });

  it('lets the year-by-year table and the bond rate table spread across the paper', async () => {
    installFakeApi({ user: MEMBER });
    open('/');
    await screen.findByRole('button', { name: 'Print or save as PDF' });
    for (const name of ['Year-by-year figures in rands', 'The deal at each bond rate']) {
      const table = screen.getByRole('table', { name });
      expect(table).toHaveClass('print:min-w-0');
      expect(table.parentElement).toHaveClass('print:overflow-visible');
    }
  });

  it('keeps the page chrome and the save panel off the printed page', async () => {
    installFakeApi({ user: MEMBER });
    open('/');
    await screen.findByRole('button', { name: 'Log out' });
    expect(screen.getByRole('banner')).toHaveClass('print:hidden');
    const savePanel = screen.getByRole('form', { name: 'Save deal' }).parentElement;
    expect(savePanel).toHaveClass('print:hidden');
    expect(screen.getByRole('link', { name: 'Skip to the content' })).toHaveClass('print:hidden');
  });
});

describe('the portfolio report', () => {
  it('has a print button and a print heading once there are properties', async () => {
    installFakeApi({ user: GUEST, properties: [savedProperty()] });
    open('/dashboard');
    expect(await screen.findByRole('button', { name: 'Print or save as PDF' })).toBeInTheDocument();
    expect(screen.getByText('Portfolio report')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Print or save as PDF' }));
    expect(print).toHaveBeenCalled();
    expect(document.title).toBe('RandFolio portfolio report');
  });

  it('offers no report when there is nothing to report on', async () => {
    installFakeApi({ user: GUEST, properties: [] });
    open('/dashboard');
    await screen.findByText('Nothing to add up yet.');
    expect(screen.queryByRole('button', { name: 'Print or save as PDF' })).toBeNull();
  });

  it('keeps the export buttons off paper too', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    open('/deals');
    const excel = await screen.findByRole('button', { name: 'Export Excel' });
    expect(
      within(excel.parentElement as HTMLElement).getByRole('button', { name: 'Export CSV' }),
    ).toBeInTheDocument();
    expect(excel.parentElement).toHaveClass('print:hidden');
  });
});
