import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { fetchCurrentUser, listDeals } from '../src/lib/api';
import { GUEST, MEMBER, installFakeApi, savedDeal } from './support/fakeApi';

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path = '/') {
  window.history.pushState(null, '', path);
  return render(<App />);
}

/** Replaces the text in a field. */
async function type(label: string, text: string) {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  if (text) await userEvent.type(field, text);
}

/** Follows a link in the page, as a click would. */
async function follow(name: string) {
  await userEvent.click(screen.getByRole('link', { name }));
}

describe('signing in and out', () => {
  it('shows Sign in and Register to a visitor, and no account name', async () => {
    open();
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });

  it('starts a guest session from the sign-in page and goes back to the calculator', async () => {
    const api = installFakeApi();
    open('/sign-in');
    await userEvent.click(await screen.findByRole('button', { name: 'Continue as guest' }));
    expect(await screen.findByText('Guest session')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Does this property deal work?' }),
    ).toBeInTheDocument();
    expect(api.user).toEqual(GUEST);
  });

  it('signs in with the right password and out again', async () => {
    const api = installFakeApi({ accounts: { 'ann@example.com': 'a long password' } });
    open('/sign-in');
    await type('Email', 'ann@example.com');
    await type('Password', 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('ann@example.com')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'My deals', level: 1 })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(api.user).toBeNull();
  });

  it('says so, in an alert, when the password is wrong', async () => {
    installFakeApi({ accounts: { 'ann@example.com': 'a long password' } });
    open('/sign-in');
    await type('Email', 'ann@example.com');
    await type('Password', 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is not right.');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('puts the API message for a short password next to the password field', async () => {
    open('/register');
    await type('Email', 'ann@example.com');
    await type('Password', 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Register' }));
    const password = screen.getByLabelText('Password');
    await waitFor(() => {
      expect(password).toBeInvalid();
    });
    expect(password).toHaveAccessibleDescription(/Password must be at least 10 characters\./);
  });

  it('puts a taken email next to the email field', async () => {
    installFakeApi({ accounts: { 'ann@example.com': 'a long password' } });
    open('/register');
    await type('Email', 'ann@example.com');
    await type('Password', 'another long one');
    await userEvent.click(screen.getByRole('button', { name: 'Register' }));
    await waitFor(() => {
      expect(screen.getByLabelText('Email')).toBeInvalid();
    });
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/already registered/);
  });

  it('tells a guest that registering keeps their deals, and keeps them', async () => {
    const api = installFakeApi({ user: GUEST, deals: [savedDeal()] });
    open('/register');
    expect(await screen.findByRole('note')).toHaveTextContent(
      'Registering keeps the deals you saved.',
    );
    await type('Email', 'ann@example.com');
    await type('Password', 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(await screen.findByText('ann@example.com')).toBeInTheDocument();
    expect(api.user?.id).toBe(GUEST.id);
    expect(await screen.findByRole('heading', { name: 'My deals', level: 1 })).toBeInTheDocument();
    expect(await screen.findByText('12 Oak Street')).toBeInTheDocument();
  });

  it('sends someone who already has an account away from the sign-in page', async () => {
    installFakeApi({ user: MEMBER });
    open('/sign-in');
    expect(await screen.findByRole('heading', { name: 'My deals', level: 1 })).toBeInTheDocument();
  });

  it('shows and hides the password on request, and only the password', async () => {
    open('/sign-in');
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.type(password, 'a long password');

    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('a long password');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
    expect(screen.getAllByRole('button', { name: /password$/ })).toHaveLength(1);
  });

  it('reports a network failure in words', async () => {
    installFakeApi({ accounts: { 'ann@example.com': 'a long password' } });
    open('/sign-in');
    await screen.findByRole('button', { name: 'Sign in' });
    installFakeApi({ offline: true });
    await type('Email', 'ann@example.com');
    await type('Password', 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
  });
});

describe('saving a deal', () => {
  it('offers guest and sign-in to a visitor, and saves after continuing as guest', async () => {
    const api = installFakeApi();
    open();
    const prompt = await screen.findByRole('heading', { name: 'Save this deal' });
    expect(prompt).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue as guest' }));

    await type('Deal name', '  12 Oak Street ');
    await userEvent.click(screen.getByRole('button', { name: 'Save deal' }));
    expect(await screen.findByRole('status', { name: '' })).toBeDefined();
    await waitFor(() => {
      expect(screen.getByText(/Saved as "12 Oak Street"/)).toBeInTheDocument();
    });
    expect(api.deals).toHaveLength(1);
    expect(api.deals[0]?.name).toBe('12 Oak Street');
    expect(api.deals[0]?.inputs.purchasePrice).toBe(1_500_000);
    expect(api.deals[0]?.inputs.interestRate).toBe(10.75);
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
  });

  it('sends every write as JSON', async () => {
    const api = installFakeApi({ user: MEMBER });
    open();
    await screen.findByLabelText('Deal name');
    await type('Deal name', 'Flat');
    await userEvent.click(screen.getByRole('button', { name: 'Save deal' }));
    await screen.findByText(/Saved as/);
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await screen.findByRole('link', { name: 'Sign in' });
    const writes = api.calls.filter((call) => call.method !== 'GET');
    expect(writes.map((call) => call.path)).toEqual(['/api/deals', '/api/auth/logout']);
    expect(writes.every((call) => call.contentType === 'application/json')).toBe(true);
  });

  it('will not save while a field has an error', async () => {
    const api = installFakeApi({ user: MEMBER });
    open();
    await screen.findByLabelText('Deal name');
    await type('Deal name', 'Flat');
    await type('Purchase price', 'lots');
    expect(await screen.findByRole('button', { name: 'Save deal' })).toBeDisabled();
    expect(screen.getByText('Fix the highlighted fields before saving.')).toBeInTheDocument();
    expect(api.deals).toHaveLength(0);
  });

  it('shows the API message next to the name when the name is empty', async () => {
    installFakeApi({ user: MEMBER });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Save deal' }));
    await waitFor(() => {
      expect(screen.getByLabelText('Deal name')).toBeInvalid();
    });
    expect(screen.getByLabelText('Deal name')).toHaveAccessibleDescription(/Give it a name\./);
  });

  it('explains the limit when no more deals can be kept', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal()], limit: 1 });
    open();
    await screen.findByLabelText('Deal name');
    await type('Deal name', 'One too many');
    await type('Purchase price', '1 400 000');
    await userEvent.click(await screen.findByRole('button', { name: 'Save deal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('You can keep up to 1 deals.');
  });

  it('warns a guest that the deal is temporary and links to registering', async () => {
    installFakeApi({ user: GUEST });
    open();
    expect(await screen.findByText(/Guest deals are deleted after 24 hours/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Register to keep them' })).toHaveAttribute(
      'href',
      '/register',
    );
  });

  it('keeps what was typed while the person visits another page', async () => {
    open();
    await type('Purchase price', '2 000 000');
    await follow('Sign in');
    await screen.findByRole('heading', { name: 'Sign in', level: 1 });
    await follow('Calculator');
    expect(await screen.findByLabelText('Purchase price')).toHaveValue('2 000 000');
  });
});

describe('My deals', () => {
  it('asks a visitor to sign in', async () => {
    open('/deals');
    expect(await screen.findByText(/to see your saved deals/)).toBeInTheDocument();
  });

  it('shows a friendly empty state', async () => {
    installFakeApi({ user: MEMBER });
    open('/deals');
    expect(await screen.findByText('No saved deals yet.')).toBeInTheDocument();
  });

  it('lists each deal with its price and what the monthly cash flow means in words', async () => {
    installFakeApi({
      user: MEMBER,
      deals: [
        savedDeal(),
        savedDeal({ id: 'b', name: 'Flat 4', updatedAt: '2026-12-20T08:00:00.000Z' }),
      ],
    });
    open('/deals');
    await screen.findByRole('heading', { name: 'Saved deals' });
    const items = within(screen.getByRole('main')).getAllByRole('listitem');
    // Newest change first.
    expect(within(items[0]!).getByText('Flat 4')).toBeInTheDocument();
    expect(within(items[1]!).getByText('12 Oak Street')).toBeInTheDocument();
    expect(items[1]).toHaveTextContent(/Price R1 500 000/);
    expect(items[1]).toHaveTextContent(/Monthly cash flow −R3 206 \(short\)/);
  });

  it('deletes only after a confirmation, and can be cancelled', async () => {
    const api = installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    open('/deals');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete 12 Oak Street' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.deals).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Delete 12 Oak Street' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(await screen.findByText('No saved deals yet.')).toBeInTheDocument();
    expect(api.deals).toHaveLength(0);
  });

  it('warns a guest when their deals will be deleted', async () => {
    installFakeApi({ user: GUEST, deals: [savedDeal()] });
    open('/deals');
    expect(await screen.findByRole('note')).toHaveTextContent(/deleted on .*2026/);
  });

  it('opens a saved deal in the calculator, saves changes, or saves a copy', async () => {
    const api = installFakeApi({ user: MEMBER, deals: [savedDeal()] });
    open('/deals');
    await userEvent.click(await screen.findByRole('link', { name: 'Open 12 Oak Street' }));
    expect(
      await screen.findByRole('heading', { name: '12 Oak Street', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Purchase price')).toHaveValue('1 500 000');
    expect(screen.getByLabelText('Deal name')).toHaveValue('12 Oak Street');

    await type('Monthly rent', '15 000');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText(/Saved as "12 Oak Street"/);
    expect(api.deals).toHaveLength(1);
    expect(api.deals[0]?.inputs.monthlyRent).toBe(15_000);

    await type('Deal name', 'Oak Street, higher rent');
    await type('Monthly rent', '16 000');
    await userEvent.click(screen.getByRole('button', { name: 'Save as new deal' }));
    await screen.findByText(/Saved as "Oak Street, higher rent"/);
    expect(api.deals.map((deal) => deal.name)).toEqual([
      '12 Oak Street',
      'Oak Street, higher rent',
    ]);
  });

  it('says so when a deal does not exist', async () => {
    installFakeApi({ user: MEMBER });
    open('/deals/nope');
    expect(await screen.findByText('That deal could not be found.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to My deals' })).toBeInTheDocument();
  });

  it('marks the current page in the navigation', async () => {
    installFakeApi({ user: MEMBER });
    open('/deals');
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'My deals' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Calculator' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('shows a page-not-found message for an unknown address', async () => {
    open('/nowhere');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('the API client', () => {
  it('treats 401 on the session check as signed out, and other failures as errors', async () => {
    installFakeApi();
    expect(await fetchCurrentUser()).toBeNull();
    installFakeApi({ offline: true });
    await expect(fetchCurrentUser()).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('gives a plain message when the server answers with something that is not ours', async () => {
    installFakeApi({ user: MEMBER });
    const { vi } = await import('vitest');
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502 })),
    );
    await expect(listDeals()).rejects.toMatchObject({
      status: 502,
      code: 'UNEXPECTED',
      message: 'Something went wrong. Try again.',
    });
  });
});

describe('the menu on a small screen', () => {
  it('opens and closes with the Menu button, and says which state it is in', async () => {
    open();
    const menu = await screen.findByRole('button', { name: 'Menu' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    expect(menu).toHaveAttribute('aria-controls', 'site-menu');
    expect(document.getElementById('site-menu')).toHaveClass('hidden');

    await userEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('site-menu')).toHaveClass('flex');
    expect(document.getElementById('site-menu')).not.toHaveClass('hidden');

    await userEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the links and account actions inside the menu', async () => {
    open();
    await screen.findByRole('button', { name: 'Menu' });
    const menu = document.getElementById('site-menu')!;
    expect(within(menu).getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(within(menu).getByRole('group', { name: 'Colour theme' })).toBeInTheDocument();
  });

  it('closes when a link is followed', async () => {
    open();
    const button = await screen.findByRole('button', { name: 'Menu' });
    await userEvent.click(button);
    await userEvent.click(
      within(document.getElementById('site-menu')!).getByRole('link', { name: 'My deals' }),
    );
    await screen.findByRole('heading', { name: 'My deals', level: 1 });
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes when the link to the page already open is chosen', async () => {
    open();
    const button = await screen.findByRole('button', { name: 'Menu' });
    await userEvent.click(button);
    await userEvent.click(
      within(document.getElementById('site-menu')!).getByRole('link', { name: 'Calculator' }),
    );
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on Escape and puts focus back on the button', async () => {
    open();
    const button = await screen.findByRole('button', { name: 'Menu' });
    await userEvent.click(button);
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
});
