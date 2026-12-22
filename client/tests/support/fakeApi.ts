import { DEFAULT_ASSUMPTIONS } from '@randfolio/core';
import { vi } from 'vitest';
import type { PropertyDraft, PublicUser, SavedDeal, SavedProperty } from '../../src/lib/api';

/** How the fake API starts. */
export interface FakeApiOptions {
  /** Who is signed in at the start; nobody by default. */
  user?: PublicUser | null;
  /** Deals already saved. */
  deals?: SavedDeal[];
  /** Properties already recorded. */
  properties?: SavedProperty[];
  /** How many deals one user may keep. */
  limit?: number;
  /** Accounts that already exist, as email to password. */
  accounts?: Record<string, string>;
  /** Make every request fail as if the network were down. */
  offline?: boolean;
}

/** A request the fake API saw. */
export interface RecordedCall {
  /** The HTTP method. */
  method: string;
  /** The path, such as /api/deals. */
  path: string;
  /** The Content-Type header sent, if any. */
  contentType: string | null;
  /** The parsed JSON body, if any. */
  body: unknown;
}

/** What a test can look at and change. */
export interface FakeApi {
  /** The user signed in now. */
  user: PublicUser | null;
  /** The saved deals now. */
  deals: SavedDeal[];
  /** The recorded properties now. */
  properties: SavedProperty[];
  /** Every request, in order. */
  calls: RecordedCall[];
  /** Make later requests fail as if the network were down. */
  offline: boolean;
}

/** A guest, as the API describes one. */
export const GUEST: PublicUser = {
  id: 'guest-1',
  email: null,
  isGuest: true,
  expiresAt: '2026-12-21T10:00:00.000Z',
};

/** A registered user. */
export const MEMBER: PublicUser = {
  id: 'user-1',
  email: 'ann@example.com',
  isGuest: false,
  expiresAt: null,
};

const reply = (status: number, body?: unknown): Response =>
  status === 204
    ? new Response(null, { status })
    : new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

const failure = (status: number, code: string, message: string, details?: unknown): Response =>
  reply(status, { error: { code, message, ...(details ? { details } : {}) } });

/**
 * Replaces `fetch` with an in-memory copy of the API's behaviour that matters to the client:
 * the same routes, status codes and error shapes, and the same refusal of a write that is not
 * sent as JSON.
 */
export function installFakeApi(options: FakeApiOptions = {}): FakeApi {
  const accounts = new Map(Object.entries(options.accounts ?? {}));
  let nextId = 1;
  const state: FakeApi = {
    user: options.user ?? null,
    deals: options.deals ?? [],
    properties: options.properties ?? [],
    calls: [],
    offline: options.offline ?? false,
  };
  const limit = options.limit ?? 50;

  /** The properties routes, with the same checks the server makes that the client relies on. */
  function handleProperties(method: string, path: string, body: unknown): Response {
    if (!state.user) return failure(401, 'UNAUTHORIZED', 'Sign in to continue.');
    const id = path.split('/')[3];
    const index = state.properties.findIndex((property) => property.id === id);
    const draft = body as PropertyDraft;
    const now = '2026-12-20T12:00:00.000Z';
    if (method === 'GET' && !id) return reply(200, { properties: state.properties });
    if (method === 'POST' || method === 'PATCH') {
      const details = [
        ...(draft.name.trim() ? [] : [{ path: 'name', message: 'Give it a name.' }]),
        ...(draft.value >= 1 ? [] : [{ path: 'value', message: 'Value must be at least R1.' }]),
      ];
      if (details.length) {
        return failure(400, 'VALIDATION_FAILED', 'The request is not valid.', details);
      }
    }
    if (method === 'POST' && !id) {
      if (state.properties.length >= limit) {
        return failure(
          409,
          'LIMIT_REACHED',
          `You can keep up to ${String(limit)} properties. Delete one to add another.`,
        );
      }
      const property: SavedProperty = {
        id: `property-${String(nextId++)}`,
        ...draft,
        name: draft.name.trim(),
        createdAt: now,
        updatedAt: now,
      };
      state.properties.push(property);
      return reply(201, { property });
    }
    const found = state.properties[index];
    if (!found) return failure(404, 'NOT_FOUND', 'No such property.');
    if (method === 'GET') return reply(200, { property: found });
    if (method === 'PATCH') {
      const changed: SavedProperty = {
        ...found,
        ...draft,
        name: draft.name.trim(),
        updatedAt: now,
      };
      state.properties[index] = changed;
      return reply(200, { property: changed });
    }
    state.properties.splice(index, 1);
    return reply(204);
  }

  function handle(method: string, path: string, body: unknown): Response {
    if (path === '/api/auth/me') {
      return state.user
        ? reply(200, { user: state.user })
        : failure(401, 'UNAUTHORIZED', 'Sign in to continue.');
    }
    if (path === '/api/auth/guest') {
      state.user = GUEST;
      return reply(201, { user: state.user });
    }
    if (path === '/api/auth/logout') {
      state.user = null;
      return reply(204);
    }
    if (path === '/api/auth/register' || path === '/api/auth/login') {
      const { email, password } = body as { email: string; password: string };
      if (path === '/api/auth/register') {
        const details = [
          ...(email.includes('@')
            ? []
            : [{ path: 'email', message: 'Enter a valid email address.' }]),
          ...(password.length >= 10
            ? []
            : [{ path: 'password', message: 'Password must be at least 10 characters.' }]),
        ];
        if (details.length)
          return failure(400, 'VALIDATION_FAILED', 'The request is not valid.', details);
        if (accounts.has(email))
          return failure(409, 'EMAIL_TAKEN', 'That email address is already registered.');
        accounts.set(email, password);
        // A signed-in guest is upgraded in place, so their deals stay theirs.
        const id = state.user?.isGuest ? state.user.id : `user-${String(nextId++)}`;
        state.user = { id, email, isGuest: false, expiresAt: null };
        return reply(201, { user: state.user });
      }
      if (accounts.get(email) !== password) {
        return failure(401, 'INVALID_CREDENTIALS', 'Email or password is not right.');
      }
      state.user = { id: 'user-1', email, isGuest: false, expiresAt: null };
      return reply(200, { user: state.user });
    }

    if (path.startsWith('/api/properties')) return handleProperties(method, path, body);
    if (!path.startsWith('/api/deals')) return failure(404, 'NOT_FOUND', 'No such route.');
    if (!state.user) return failure(401, 'UNAUTHORIZED', 'Sign in to continue.');
    const id = path.split('/')[3];
    const index = state.deals.findIndex((deal) => deal.id === id);
    const draft = body as {
      name: string;
      inputs: SavedDeal['inputs'];
      assumptions: SavedDeal['assumptions'];
    };
    const now = '2026-12-20T12:00:00.000Z';

    if (method === 'GET' && !id) return reply(200, { deals: state.deals });
    if (method === 'POST' && !id) {
      if (!draft.name.trim()) {
        return failure(400, 'VALIDATION_FAILED', 'The request is not valid.', [
          { path: 'name', message: 'Give it a name.' },
        ]);
      }
      if (state.deals.length >= limit) {
        return failure(
          409,
          'LIMIT_REACHED',
          `You can keep up to ${String(limit)} deals. Delete one to add another.`,
        );
      }
      const deal: SavedDeal = {
        id: `deal-${String(nextId++)}`,
        ...draft,
        name: draft.name.trim(),
        createdAt: now,
        updatedAt: now,
      };
      state.deals.push(deal);
      return reply(201, { deal });
    }
    const found = state.deals[index];
    if (!found) return failure(404, 'NOT_FOUND', 'No such deal.');
    if (method === 'GET') return reply(200, { deal: found });
    if (method === 'PATCH') {
      const changed: SavedDeal = { ...found, ...draft, name: draft.name.trim(), updatedAt: now };
      state.deals[index] = changed;
      return reply(200, { deal: changed });
    }
    state.deals.splice(index, 1);
    return reply(204);
  }

  vi.stubGlobal('fetch', (input: RequestInfo | URL, init: RequestInit = {}) => {
    if (state.offline) return Promise.reject(new TypeError('Failed to fetch'));
    const path = String(input);
    const method = init.method ?? 'GET';
    const headers = new Headers(init.headers);
    const contentType = headers.get('Content-Type');
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    state.calls.push({ method, path, contentType, body });
    // The server's cross-site defence: a write that is not JSON is refused.
    if (method !== 'GET' && contentType !== 'application/json') {
      return Promise.resolve(failure(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send JSON.'));
    }
    return Promise.resolve(handle(method, path, body));
  });
  return state;
}

/** A saved deal for tests that need one in the list. */
export function savedDeal(overrides: Partial<SavedDeal> = {}): SavedDeal {
  return {
    id: 'deal-a',
    name: '12 Oak Street',
    inputs: {
      purchasePrice: 1_500_000,
      deposit: 150_000,
      interestRate: 10.75,
      termYears: 20,
      monthlyRent: 13_500,
      monthlyCosts: 3_000,
      otherBuyingCosts: 0,
    },
    assumptions: { ...DEFAULT_ASSUMPTIONS },
    createdAt: '2026-12-19T09:00:00.000Z',
    updatedAt: '2026-12-19T09:00:00.000Z',
    ...overrides,
  };
}

/** A recorded property for tests that need one in the list. */
export function savedProperty(overrides: Partial<SavedProperty> = {}): SavedProperty {
  return {
    id: 'property-a',
    name: '14 Jacaranda Road',
    value: 2_000_000,
    bondBalance: 1_200_000,
    monthlyBondPayment: 11_000,
    monthlyRent: 16_000,
    monthlyCosts: 3_500,
    createdAt: '2026-12-19T09:00:00.000Z',
    updatedAt: '2026-12-19T09:00:00.000Z',
    ...overrides,
  };
}
