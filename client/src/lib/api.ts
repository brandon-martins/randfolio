import type { Assumptions, DealInputs, OwnedProperty } from '@randfolio/core';

/** The part of a user the API shares. A guest has no email. */
export interface PublicUser {
  /** The user's id. */
  id: string;
  /** The email address; null for a guest. */
  email: string | null;
  /** True for a temporary guest. */
  isGuest: boolean;
  /** When a guest's data is deleted, as an ISO 8601 string; null for an account. */
  expiresAt: string | null;
}

/** A deal the user chose to keep, as the API returns it. */
export interface SavedDeal {
  /** The deal's id. */
  id: string;
  /** The user's name for it. */
  name: string;
  /** The deal's inputs. */
  inputs: DealInputs;
  /** The assumptions used. */
  assumptions: Assumptions;
  /** When it was first saved, as an ISO 8601 string. */
  createdAt: string;
  /** When it last changed, as an ISO 8601 string. */
  updatedAt: string;
}

/** What the person sends to save a deal. */
export interface DealDraft {
  /** The user's name for the deal. */
  name: string;
  /** The deal's inputs. */
  inputs: DealInputs;
  /** The assumptions used. */
  assumptions: Assumptions;
}

/** What the person sends to record a property they own. */
export interface PropertyDraft extends OwnedProperty {
  /** The user's name for the property. */
  name: string;
}

/** A property the user owns, as the API returns it. */
export interface SavedProperty extends PropertyDraft {
  /** The property's id. */
  id: string;
  /** When it was first recorded, as an ISO 8601 string. */
  createdAt: string;
  /** When it last changed, as an ISO 8601 string. */
  updatedAt: string;
}

/** One problem the API found with a field. */
export interface FieldProblem {
  /** The field's path, such as `inputs.deposit`; empty when it is about the whole request. */
  path: string;
  /** What is wrong, in plain words. */
  message: string;
}

/** An answer from the API that was not a success. */
export class ApiError extends Error {
  /** The HTTP status. */
  readonly status: number;
  /** The API's error code, such as `LIMIT_REACHED`; `NETWORK` when the API was not reached. */
  readonly code: string;
  /** Problems with single fields, when the API listed them. */
  readonly details: readonly FieldProblem[];

  /** Builds an error from the status, code, message and any field problems. */
  constructor(
    status: number,
    code: string,
    message: string,
    details: readonly FieldProblem[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const JSON_TYPE = 'application/json';

/** Reads the error body the API sends, or makes a plain one when the body is not ours. */
async function errorFrom(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string; details?: FieldProblem[] };
    };
    const { code, message, details } = body.error ?? {};
    if (code && message) return new ApiError(response.status, code, message, details ?? []);
  } catch {
    // Not JSON: fall through to the generic message.
  }
  return new ApiError(response.status, 'UNEXPECTED', 'Something went wrong. Try again.');
}

/**
 * Calls the API and returns the parsed JSON, or null for an empty answer. Every write sends
 * `Content-Type: application/json`, even with no body, because the server refuses anything else
 * as its defence against cross-site requests.
 */
async function request<T>(method: string, path: string, body?: unknown): Promise<T | null> {
  const write = method !== 'GET';
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      ...(write
        ? { headers: { 'Content-Type': JSON_TYPE }, body: JSON.stringify(body ?? {}) }
        : { headers: { Accept: JSON_TYPE } }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Could not reach the server. Check your connection.');
  }
  if (!response.ok) throw await errorFrom(response);
  if (response.status === 204) return null;
  return (await response.json()) as T;
}

/** Like `request`, for answers that always have a body. */
async function requestJson<T>(method: string, path: string, body?: unknown): Promise<T> {
  const result = await request<T>(method, path, body);
  if (result === null) throw new ApiError(500, 'UNEXPECTED', 'Something went wrong. Try again.');
  return result;
}

/** An email and password. */
export interface Credentials {
  /** The email address. */
  email: string;
  /** The password. */
  password: string;
}

/** Who is signed in, or null when nobody is. */
export async function fetchCurrentUser(): Promise<PublicUser | null> {
  try {
    return (await requestJson<{ user: PublicUser }>('GET', '/auth/me')).user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/** Starts a temporary guest session. */
export async function startGuest(): Promise<PublicUser> {
  return (await requestJson<{ user: PublicUser }>('POST', '/auth/guest')).user;
}

/** Registers an account. A signed-in guest is upgraded and keeps their saved deals. */
export async function register(credentials: Credentials): Promise<PublicUser> {
  return (await requestJson<{ user: PublicUser }>('POST', '/auth/register', credentials)).user;
}

/** Signs in to an existing account. */
export async function login(credentials: Credentials): Promise<PublicUser> {
  return (await requestJson<{ user: PublicUser }>('POST', '/auth/login', credentials)).user;
}

/** Signs out. */
export async function logout(): Promise<void> {
  await request('POST', '/auth/logout');
}

/** Lists the signed-in user's saved deals, newest change first. */
export async function listDeals(): Promise<SavedDeal[]> {
  const { deals } = await requestJson<{ deals: SavedDeal[] }>('GET', '/deals');
  return [...deals].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Fetches one saved deal; a deal that does not exist (or is not yours) is a 404 ApiError. */
export async function getDeal(id: string): Promise<SavedDeal> {
  return (await requestJson<{ deal: SavedDeal }>('GET', `/deals/${encodeURIComponent(id)}`)).deal;
}

/** Saves a new deal. */
export async function createDeal(draft: DealDraft): Promise<SavedDeal> {
  return (await requestJson<{ deal: SavedDeal }>('POST', '/deals', draft)).deal;
}

/** Replaces the name, inputs and assumptions of a saved deal. */
export async function updateDeal(id: string, draft: DealDraft): Promise<SavedDeal> {
  return (
    await requestJson<{ deal: SavedDeal }>('PATCH', `/deals/${encodeURIComponent(id)}`, draft)
  ).deal;
}

/** Deletes a saved deal. */
export async function deleteDeal(id: string): Promise<void> {
  await request('DELETE', `/deals/${encodeURIComponent(id)}`);
}

/** Lists the signed-in user's properties, by name. */
export async function listProperties(): Promise<SavedProperty[]> {
  const { properties } = await requestJson<{ properties: SavedProperty[] }>('GET', '/properties');
  return [...properties].sort((a, b) => a.name.localeCompare(b.name));
}

/** Records a new property. */
export async function createProperty(draft: PropertyDraft): Promise<SavedProperty> {
  return (await requestJson<{ property: SavedProperty }>('POST', '/properties', draft)).property;
}

/** Replaces every figure of a recorded property. */
export async function updateProperty(id: string, draft: PropertyDraft): Promise<SavedProperty> {
  return (
    await requestJson<{ property: SavedProperty }>(
      'PATCH',
      `/properties/${encodeURIComponent(id)}`,
      draft,
    )
  ).property;
}

/** Deletes a recorded property. */
export async function deleteProperty(id: string): Promise<void> {
  await request('DELETE', `/properties/${encodeURIComponent(id)}`);
}

/** Finds one problem's message for a field path, for showing next to that field. */
export function problemFor(error: unknown, path: string): string | undefined {
  return error instanceof ApiError
    ? error.details.find((d) => d.path === path)?.message
    : undefined;
}
