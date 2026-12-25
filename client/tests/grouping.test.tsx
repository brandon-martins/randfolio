import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { groupDigits, regroupRands } from '../src/lib/parse';
import { MEMBER, installFakeApi, savedProperty } from './support/fakeApi';

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path: string) {
  window.history.pushState(null, '', path);
  return render(<App />);
}

/** Opens the calculator and waits until the page has settled, so typing is not interrupted. */
async function openCalculator() {
  open('/');
  await screen.findByRole('button', { name: 'Log out' });
}

/** Empties a field, so typing starts from nothing. */
async function empty(label: string) {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  // On a slow computer the redraw can lag; typing must not start until the field is really empty.
  await waitFor(() => {
    expect(field).toHaveValue('');
  });
  return field as HTMLInputElement;
}

describe('grouping digits', () => {
  it('puts a space between each group of three', () => {
    expect(groupDigits(0)).toBe('0');
    expect(groupDigits(950)).toBe('950');
    expect(groupDigits(1500)).toBe('1 500');
    expect(groupDigits(1_500_000)).toBe('1 500 000');
    expect(groupDigits('12345678')).toBe('12 345 678');
  });
});

describe('regrouping a rand field after a keystroke', () => {
  it('groups what was typed and puts the caret after the last digit', () => {
    expect(regroupRands('1500', 4, '150')).toEqual({ text: '1 500', caret: 5 });
    expect(regroupRands('1500000', 7, '150000')).toEqual({ text: '1 500 000', caret: 9 });
  });

  it('keeps the caret in the middle when a digit is typed there', () => {
    // "1 500" with a 2 typed after the 1: raw "12 500", caret 2.
    expect(regroupRands('12 500', 2, '1 500')).toEqual({ text: '12 500', caret: 2 });
    // "10 000" with a 5 typed after the 1: raw "150 000", caret 2.
    expect(regroupRands('150 000', 2, '10 000')).toEqual({ text: '150 000', caret: 2 });
    // "1 000" with a 5 typed after the 1: raw "15 000" regroups to "15 000", caret 2.
    expect(regroupRands('15000', 2, '1 000')).toEqual({ text: '15 000', caret: 2 });
  });

  it('reads pasted rands with an R, commas or odd spaces', () => {
    expect(regroupRands('R1,500,000', 10, '').text).toBe('1 500 000');
    expect(regroupRands('1\u00a0500\u00a0000', 11, '').text).toBe('1 500 000');
  });

  it('removes the digit before a space when Backspace is pressed on the space', () => {
    // "1 500" with the caret after the space; Backspace removes the space: raw "1500", caret 1.
    expect(regroupRands('1500', 1, '1 500')).toEqual({ text: '500', caret: 0 });
    expect(regroupRands('12500', 2, '12 500')).toEqual({ text: '1 500', caret: 1 });
  });

  it('leaves text it cannot regroup exactly as typed', () => {
    expect(regroupRands('lots', 4, '')).toEqual({ text: 'lots', caret: 4 });
    expect(regroupRands('-5000', 5, '')).toEqual({ text: '-5000', caret: 5 });
    expect(regroupRands('1500.50', 7, '')).toEqual({ text: '1500.50', caret: 7 });
    expect(regroupRands('1500,50', 7, '')).toEqual({ text: '1500,50', caret: 7 });
  });

  it('treats a comma before three digits as a thousands comma, not cents', () => {
    expect(regroupRands('1,500', 5, '').text).toBe('1 500');
  });

  it('gives an empty field back empty', () => {
    expect(regroupRands('', 0, '1')).toEqual({ text: '', caret: 0 });
  });
});

describe('the calculator fields', () => {
  it('shows large amounts in groups as they are typed', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const price = await empty('Purchase price');
    await userEvent.type(price, '2750000');
    expect(price).toHaveValue('2 750 000');
    const rent = await empty('Monthly rent');
    await userEvent.type(rent, '18500');
    expect(rent).toHaveValue('18 500');
  });

  // One test for each field: typing redraws the whole page on every key, so a slow computer
  // needs a short test it can finish. A test that times out keeps typing into the next one.
  it.each(['Purchase price', 'Deposit', 'Monthly rent', 'Monthly costs', 'Other buying costs'])(
    'groups the %s field',
    async (label) => {
      installFakeApi({ user: MEMBER });
      await openCalculator();
      const field = await empty(label);
      await userEvent.type(field, '12345');
      expect(field).toHaveValue('12 345');
    },
  );

  it('does not group the rate or the years', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const years = await empty('Bond term');
    await userEvent.type(years, '20');
    expect(years).toHaveValue('20');
    const rate = await empty('Bond interest rate');
    await userEvent.type(rate, '10.75');
    expect(rate).toHaveValue('10.75');
  });

  it('keeps typing in the middle of a number in the right place', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const price = await empty('Purchase price');
    await userEvent.type(price, '1000000');
    expect(price).toHaveValue('1 000 000');
    price.setSelectionRange(1, 1);
    await userEvent.keyboard('5');
    expect(price).toHaveValue('15 000 000');
    expect(price.selectionStart).toBe(2);
  });

  it('puts the caret back after a regroup that moves it', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const price = await empty('Purchase price');
    await userEvent.type(price, '100000');
    price.setSelectionRange(1, 1);
    await userEvent.keyboard('5');
    expect(price).toHaveValue('1 500 000');
    expect(price.selectionStart).toBe(3);
    await userEvent.keyboard('7');
    expect(price).toHaveValue('15 700 000');
    expect(price.selectionStart).toBe(4);
  });

  it('lets Backspace take out a digit even when it lands on a space', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const price = await empty('Purchase price');
    await userEvent.type(price, '1500000');
    price.setSelectionRange(2, 2);
    await userEvent.keyboard('{Backspace}');
    expect(price).toHaveValue('500 000');
  });

  it('turns a pasted amount into groups', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const price = await empty('Purchase price');
    await userEvent.paste('R2,400,000');
    expect(price).toHaveValue('2 400 000');
  });

  it('still reports letters and cents instead of changing them', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const price = await empty('Purchase price');
    await userEvent.type(price, '12ab');
    expect(price).toHaveValue('12ab');
    expect(price).toBeInvalid();
    await userEvent.clear(price);
    await userEvent.type(price, '1500.50');
    expect(price).toHaveValue('1 500.50');
    expect(price).toBeInvalid();
  });

  it('keeps the results working from the grouped text', async () => {
    installFakeApi({ user: MEMBER });
    await openCalculator();
    const price = await empty('Purchase price');
    await userEvent.type(price, '2000000');
    expect(price).toBeValid();
  });
});

describe('the property fields', () => {
  it('shows saved amounts in groups and groups new ones as they are typed', async () => {
    installFakeApi({ user: MEMBER, properties: [savedProperty()] });
    open('/properties');
    await screen.findByRole('button', { name: 'Log out' });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit 14 Jacaranda Road' }));
    expect(screen.getByLabelText('Value')).toHaveValue('2 000 000');
    const value = await empty('Value');
    await userEvent.type(value, '3250000');
    expect(value).toHaveValue('3 250 000');
  });
});
