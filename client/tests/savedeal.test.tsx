import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { sameFigures } from '../src/lib/sameDeal';
import { MEMBER, installFakeApi, savedDeal } from './support/fakeApi';

/** Types into a field, replacing what is there. */
async function type(label: string, text: string) {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, text);
}

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path: string) {
  window.history.pushState(null, '', path);
  return render(<App />);
}

/** Opens the saved deal called 12 Oak Street from My deals. */
async function openSaved() {
  open('/deals');
  await userEvent.click(await screen.findByRole('link', { name: 'Open 12 Oak Street' }));
  await screen.findByRole('heading', { name: '12 Oak Street', level: 1 });
}

describe('comparing deal figures', () => {
  it('ignores the name and the order of the keys', () => {
    const a = savedDeal({ name: 'One' });
    const b = savedDeal({ name: 'Two', id: 'other' });
    expect(sameFigures(a, b)).toBe(true);
    expect(
      sameFigures(a, {
        inputs: { ...a.inputs, monthlyRent: a.inputs.monthlyRent + 1 },
        assumptions: a.assumptions,
      }),
    ).toBe(false);
    expect(
      sameFigures(a, { inputs: a.inputs, assumptions: { ...a.assumptions, appreciation: 99 } }),
    ).toBe(false);
    expect(sameFigures(a, { assumptions: a.assumptions, inputs: { ...a.inputs } })).toBe(true);
  });
});

describe('the save panel', () => {
  it('keeps Save changes off until something is changed', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    await openSaved();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(screen.getByText('No changes to save.')).toBeInTheDocument();

    await type('Monthly rent', '15 000');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    expect(screen.queryByText('No changes to save.')).toBeNull();
  });

  it('allows Save changes for a new name alone, but not Save as new deal', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    await openSaved();
    await type('Deal name', 'Oak Street renamed');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save as new deal' })).toBeDisabled();
  });

  it('goes quiet again when a change is put back', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    await openSaved();
    await type('Monthly rent', '15 000');
    await type('Monthly rent', '13 500');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('is off again after saving, until the next change', async () => {
    const api = installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    await openSaved();
    await type('Monthly rent', '15 000');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText(/Saved as "12 Oak Street"/);
    expect(api.deals[0]?.inputs.monthlyRent).toBe(15_000);
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('warns that the deal exists and will not save an identical one', async () => {
    const api = installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    open('/');
    await screen.findByLabelText('Deal name');
    await type('Deal name', 'Same again');
    const warning = await screen.findByText(/The same deal already exists/);
    expect(warning).toHaveTextContent('12 Oak Street');
    expect(screen.getByRole('button', { name: 'Save deal' })).toBeDisabled();
    expect(api.deals).toHaveLength(1);

    await type('Monthly rent', '15 000');
    expect(screen.queryByText(/The same deal already exists/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Save deal' })).toBeEnabled();
  });

  it('warns when editing a deal until it matches another saved deal', async () => {
    installFakeApi({
      user: MEMBER,
      deals: [
        savedDeal(),
        savedDeal({
          id: 'deal-b',
          name: 'Other',
          inputs: { ...savedDeal().inputs, monthlyRent: 15_000 },
        }),
      ],
    });
    await openSaved();
    await type('Monthly rent', '15 000');
    expect(await screen.findByText(/The same deal already exists/)).toHaveTextContent('Other');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save as new deal' })).toBeDisabled();
  });

  it('does not warn about the deal being edited itself', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    await openSaved();
    expect(screen.queryByText(/The same deal already exists/)).toBeNull();
  });
});
