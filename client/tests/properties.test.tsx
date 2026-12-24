import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { readPropertyForm, EMPTY_PROPERTY_FORM } from '../src/lib/properties';
import { GUEST, MEMBER, installFakeApi, savedProperty } from './support/fakeApi';

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path = '/properties') {
  window.history.pushState(null, '', path);
  return render(<App />);
}

/** Types into a field found by its label, replacing what was there. */
async function fill(label: string, text: string) {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, text);
}

describe('reading the property form', () => {
  const filled = {
    name: '  14 Jacaranda Road ',
    value: 'R2 000 000',
    bondBalance: '1,200,000',
    monthlyBondPayment: '11000',
    monthlyRent: '16 000',
    monthlyCosts: '3500',
  };

  it('turns typed text into the numbers and name to send', () => {
    expect(readPropertyForm(filled)).toEqual({
      ok: true,
      draft: {
        name: '14 Jacaranda Road',
        value: 2_000_000,
        bondBalance: 1_200_000,
        monthlyBondPayment: 11_000,
        monthlyRent: 16_000,
        monthlyCosts: 3_500,
      },
    });
  });

  it('asks for a name and for every amount when the form is empty', () => {
    const reading = readPropertyForm(EMPTY_PROPERTY_FORM);
    expect(reading.ok).toBe(false);
    if (!reading.ok) {
      expect(Object.keys(reading.problems).sort()).toEqual(
        [
          'bondBalance',
          'monthlyBondPayment',
          'monthlyCosts',
          'monthlyRent',
          'name',
          'value',
        ].sort(),
      );
    }
  });

  it('refuses a value of zero but accepts a bond of zero', () => {
    const zeroValue = readPropertyForm({ ...filled, value: '0' });
    expect(zeroValue.ok === false && zeroValue.problems.value).toBe('Value must be at least R1.');
    expect(readPropertyForm({ ...filled, bondBalance: '0', monthlyBondPayment: '0' }).ok).toBe(
      true,
    );
  });

  it('refuses cents, minus signs and words in an amount', () => {
    for (const bad of ['1500.50', '-5', 'a lot']) {
      expect(readPropertyForm({ ...filled, monthlyRent: bad }).ok).toBe(false);
    }
  });
});

describe('the My properties page', () => {
  it('has a link in the main navigation that marks the current page', async () => {
    installFakeApi({ user: MEMBER });
    open();
    const link = await screen.findByRole('link', { name: 'My properties' });
    expect(link).toHaveAttribute('href', '/properties');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('asks a visitor to sign in', async () => {
    installFakeApi();
    open();
    expect(await screen.findByText(/to record your properties/)).toBeInTheDocument();
  });

  it('tells a guest the properties are deleted, and offers to keep them', async () => {
    installFakeApi({ user: GUEST });
    open();
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent('these properties are deleted');
    expect(within(note).getByRole('link', { name: 'Register to keep them' })).toHaveAttribute(
      'href',
      '/register',
    );
  });

  it('shows a friendly empty state with a way to add the first property', async () => {
    installFakeApi({ user: MEMBER });
    open();
    expect(await screen.findByText('No properties yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add property' }));
    expect(screen.getByRole('form', { name: 'Add property' })).toBeInTheDocument();
  });

  it('shows each property with figures worked out from what was recorded', async () => {
    installFakeApi({ user: MEMBER, properties: [savedProperty()] });
    open();
    const row = (await screen.findByText('14 Jacaranda Road')).closest('li')!;
    const figure = (label: string) => within(row).getByText(label).nextElementSibling;
    expect(figure('Value')).toHaveTextContent('R2 000 000');
    expect(figure('Equity')).toHaveTextContent('R800 000');
    expect(figure('Monthly cash flow')).toHaveTextContent('R1 500 (positive)');
    expect(figure('Loan-to-value')).toHaveTextContent('60.00%');
    expect(figure('Gross yield on value')).toHaveTextContent('9.60%');
  });

  it('says in words when a property costs the owner money each month', async () => {
    installFakeApi({ user: MEMBER, properties: [savedProperty({ monthlyRent: 10_000 })] });
    open();
    const row = (await screen.findByText('14 Jacaranda Road')).closest('li')!;
    expect(within(row).getByText('Monthly cash flow').nextElementSibling).toHaveTextContent(
      '(short)',
    );
  });

  it('lists properties by name', async () => {
    installFakeApi({
      user: MEMBER,
      properties: [
        savedProperty({ id: 'b', name: 'Zebra Court' }),
        savedProperty({ id: 'a', name: 'Aloe Lodge' }),
      ],
    });
    open();
    await screen.findByText('Aloe Lodge');
    const names = screen.getAllByText(/^(Aloe Lodge|Zebra Court)$/).map((item) => item.textContent);
    expect(names).toEqual(['Aloe Lodge', 'Zebra Court']);
  });
});

describe('adding a property', () => {
  async function openForm() {
    const api = installFakeApi({ user: MEMBER });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add property' }));
    return api;
  }

  async function fillAll() {
    await fill('Property name', '14 Jacaranda Road');
    await fill('Value', '2 000 000');
    await fill('Bond balance', '1200000');
    await fill('Monthly bond payment', '11000');
    await fill('Monthly rent', '16000');
    await fill('Monthly costs', '3500');
  }

  it('sends the numbers, then shows the new property and closes the form', async () => {
    const api = await openForm();
    await fillAll();
    await userEvent.click(screen.getByRole('button', { name: 'Add property' }));
    expect(await screen.findByText('14 Jacaranda Road')).toBeInTheDocument();
    const post = api.calls.find(
      (call) => call.method === 'POST' && call.path === '/api/properties',
    );
    expect(post?.body).toEqual({
      name: '14 Jacaranda Road',
      value: 2_000_000,
      bondBalance: 1_200_000,
      monthlyBondPayment: 11_000,
      monthlyRent: 16_000,
      monthlyCosts: 3_500,
    });
    expect(screen.queryByRole('form', { name: 'Add property' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Saved "14 Jacaranda Road".');
  });

  it('shows what is wrong beside each field and sends nothing', async () => {
    const api = await openForm();
    await userEvent.click(screen.getByRole('button', { name: 'Add property' }));
    expect(screen.getByText('Give the property a name.')).toBeInTheDocument();
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(6);
    expect(api.calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('gives up without saving when Cancel is pressed', async () => {
    const api = await openForm();
    await fill('Property name', 'Half-typed');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('form', { name: 'Add property' })).not.toBeInTheDocument();
    expect(api.calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('shows the API message when the limit is reached', async () => {
    installFakeApi({ user: MEMBER, limit: 0 });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add property' }));
    await fillAll();
    await userEvent.click(screen.getByRole('button', { name: 'Add property' }));
    expect(await screen.findByText(/You can keep up to 0 properties/)).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Add property' })).toBeInTheDocument();
  });
});

describe('changing and deleting a property', () => {
  it('fills the form with the recorded figures and saves the change', async () => {
    const api = installFakeApi({ user: MEMBER, properties: [savedProperty()] });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit 14 Jacaranda Road' }));
    expect(screen.getByLabelText('Monthly rent')).toHaveValue('16 000');
    await fill('Monthly rent', '18000');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Saved "14 Jacaranda Road".');
    const row = screen.getByText('14 Jacaranda Road').closest('li')!;
    expect(within(row).getByText('Monthly cash flow').nextElementSibling).toHaveTextContent(
      'R3 500',
    );
    const patch = api.calls.find((call) => call.method === 'PATCH');
    expect(patch?.path).toBe('/api/properties/property-a');
    expect(patch?.body).toMatchObject({ monthlyRent: 18_000, value: 2_000_000 });
  });

  it('asks before deleting, and keeps the property when the person backs out', async () => {
    const api = installFakeApi({ user: MEMBER, properties: [savedProperty()] });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete 14 Jacaranda Road' }));
    expect(screen.getByText('Delete 14 Jacaranda Road?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('14 Jacaranda Road')).toBeInTheDocument();
    expect(api.calls.some((call) => call.method === 'DELETE')).toBe(false);
  });

  it('deletes the property once the person confirms', async () => {
    const api = installFakeApi({ user: MEMBER, properties: [savedProperty()] });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete 14 Jacaranda Road' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(await screen.findByText('No properties yet.')).toBeInTheDocument();
    expect(api.properties).toHaveLength(0);
  });

  it('offers to try again when the list cannot be loaded', async () => {
    const api = installFakeApi({ user: MEMBER, properties: [savedProperty()] });
    open('/');
    await screen.findByRole('link', { name: 'My properties' });
    api.offline = true;
    await userEvent.click(screen.getByRole('link', { name: 'My properties' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    api.offline = false;
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('14 Jacaranda Road')).toBeInTheDocument();
  });
});
