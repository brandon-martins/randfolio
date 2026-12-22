# API reference

The HTTP API the client uses. It was written from the route code in `server/src`; a test suite in `server/tests` exercises every route listed here. Examples use `curl` against the dev server (`http://localhost:3001`, in-memory data, see the README).

## Conventions

- **JSON only.** Responses are JSON (except `204`, which has no body). Every request that changes something (`POST`, `PATCH`, `DELETE`) must send `Content-Type: application/json`, even with no body, or it is refused with `415`.
- **Session cookie.** Signing in sets an `HttpOnly`, `SameSite=Lax` cookie called `randfolio_session` (`Secure` in production). Send it back on every request; the browser does this on its own. There is no token to copy.
- **No caching.** Every `/api` response carries `Cache-Control: no-store`.
- **Limits.** The body can be up to 100 kb. Each client gets 300 requests per 15 minutes in all, and tighter limits on guests (20 per hour) and on registering and failed sign-ins (10 per 15 minutes). A request over a limit gets `429`.
- **Money** is a whole number of rands. **Percentages** are plain numbers (`10.75` means 10.75 percent). **Dates** are ISO 8601 strings.

## Errors

Every error has this shape, and only these codes occur.

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The request is not valid.",
    "details": [{ "path": "inputs.deposit", "message": "Deposit cannot exceed the price." }]
  }
}
```

`details` is present only for `VALIDATION_FAILED`. `path` is dot-separated and empty when the whole body is wrong.

| Status | Code                     | When                                                               |
| ------ | ------------------------ | ------------------------------------------------------------------ |
| 400    | `VALIDATION_FAILED`      | The body breaks a rule. `details` lists each problem.              |
| 400    | `INVALID_JSON`           | The body is not valid JSON.                                        |
| 400    | `BAD_REQUEST`            | Any other malformed request.                                       |
| 401    | `UNAUTHORIZED`           | No valid session. Sign in or start a guest.                        |
| 401    | `INVALID_CREDENTIALS`    | Wrong email or password (the two are never told apart).            |
| 404    | `NOT_FOUND`              | No such route, or no such record belonging to you.                 |
| 409    | `EMAIL_TAKEN`            | That email is already registered.                                  |
| 409    | `LIMIT_REACHED`          | You already keep the most deals (50) or properties (50) allowed.   |
| 413    | `PAYLOAD_TOO_LARGE`      | The body is over 100 kb.                                           |
| 415    | `UNSUPPORTED_MEDIA_TYPE` | A write without `Content-Type: application/json`.                  |
| 429    | `RATE_LIMITED`           | Too many requests. Rate-limit headers (draft-8 standard) say when. |
| 500    | `INTERNAL_ERROR`         | Something failed on the server. The message never says what.       |

## Health

### `GET /api/health`

No sign-in. `200 {"status":"ok","store":"memory"}` when the store answers; `503 {"status":"unavailable","store":"..."}` when it does not. `store` is `memory` or `mongodb`.

## Sign-in

A **user** in responses looks like this. A guest has `email: null` and an `expiresAt`; an account has the reverse.

```json
{
  "id": "016cb15e-0b10-476f-8daf-6a264cc478a8",
  "email": "ann@example.com",
  "isGuest": false,
  "expiresAt": null
}
```

### `POST /api/auth/guest`

Starts a guest session lasting 24 hours; the guest and everything they save are then deleted. No body. `201 {"user": …}` and sets the cookie.

```bash
curl -i -c jar.txt -X POST -H 'Content-Type: application/json' http://localhost:3001/api/auth/guest
```

### `POST /api/auth/register`

Body: `{"email": "ann@example.com", "password": "at-least-10-characters"}`. The email is trimmed and lower-cased. The password is 10 to 128 characters, with no other rules. If the request carries a guest's cookie, that guest becomes the account and keeps everything they saved. `201 {"user": …}`, new cookie (7 days). Errors: `VALIDATION_FAILED`, `EMAIL_TAKEN`, `RATE_LIMITED`.

### `POST /api/auth/login`

Body: `{"email": …, "password": …}`. `200 {"user": …}`, cookie (7 days). Errors: `VALIDATION_FAILED`, `INVALID_CREDENTIALS`, `RATE_LIMITED`. Only failed attempts count towards the limit.

### `POST /api/auth/logout`

No body. `204`. Clears the cookie. A copied token still works until it expires; there is no server-side session list.

### `GET /api/auth/me`

Needs a session. `200 {"user": …}`, or `401 UNAUTHORIZED`. The client calls it once on load.

## Saved deals

All routes need a session (guest or account) and only ever see the caller's own deals. A deal made by a guest expires with the guest.

A **deal** looks like this:

```json
{
  "id": "1eb7b348-f339-4253-a076-c912b8bc1281",
  "name": "Sea Point flat",
  "inputs": {
    "purchasePrice": 1500000,
    "deposit": 150000,
    "interestRate": 10.75,
    "termYears": 20,
    "monthlyRent": 13500,
    "monthlyCosts": 3000,
    "otherBuyingCosts": 0
  },
  "assumptions": {
    "rentGrowth": 4.5,
    "costInflation": 5.5,
    "appreciation": 4.5,
    "rateRisePoints": 0
  },
  "createdAt": "2026-12-21T11:26:06.583Z",
  "updatedAt": "2026-12-21T11:26:06.583Z",
  "expiresAt": null
}
```

The assumptions shown are the defaults. Ids are UUIDs on the in-memory store and MongoDB ids on MongoDB; treat them as opaque text. The server never sends `ownerId`.

Rules for the body: `name` is 1 to 80 characters after trimming, with no control characters. Rand amounts are whole numbers from 0 to 1 000 000 000 (the price at least 1, the deposit no more than the price). `interestRate` 0 to 50. `termYears` a whole number 1 to 30. `rentGrowth`, `costInflation` and `appreciation` -10 to 30. `rateRisePoints` 0 to 10. **Unknown fields are rejected**, not ignored.

| Method and path         | Does                                                                                                                  | Success                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `GET /api/deals`        | Lists the caller's deals, oldest first.                                                                               | `200 {"deals": [...]}` |
| `POST /api/deals`       | Saves a deal. Body: `name`, `inputs`, `assumptions`, all required. `409 LIMIT_REACHED` at 50.                         | `201 {"deal": …}`      |
| `GET /api/deals/:id`    | Reads one.                                                                                                            | `200 {"deal": …}`      |
| `PATCH /api/deals/:id`  | Changes one. Send at least one of `name`, `inputs`, `assumptions`; each part sent **replaces the stored part whole**. | `200 {"deal": …}`      |
| `DELETE /api/deals/:id` | Deletes one.                                                                                                          | `204`                  |

An id is 1 to 64 letters, digits, hyphens or underscores. Any other id, or an id that is not yours, is `404 NOT_FOUND`.

```bash
curl -b jar.txt -H 'Content-Type: application/json' -X POST http://localhost:3001/api/deals \
  -d '{"name":"Sea Point flat","inputs":{"purchasePrice":1500000,"deposit":150000,"interestRate":10.75,"termYears":20,"monthlyRent":13500,"monthlyCosts":3000,"otherBuyingCosts":0},"assumptions":{"rentGrowth":4.5,"costInflation":5.5,"appreciation":4.5,"rateRisePoints":0}}'
```

## Properties

A property is something the person already owns. The routes work exactly like the deals routes (`GET`, `POST` on `/api/properties`; `GET`, `PATCH`, `DELETE` on `/api/properties/:id`), with the JSON key `property` or `properties`, the same limit of 50 and the same expiry for guests. The My properties page uses them.

Body for `POST`, all required, unknown fields rejected:

```json
{
  "name": "Parkhurst townhouse",
  "value": 2100000,
  "bondBalance": 900000,
  "monthlyBondPayment": 9800,
  "monthlyRent": 16500,
  "monthlyCosts": 3200
}
```

`value` is at least 1; every other amount is a whole number from 0 to 1 000 000 000. `PATCH` takes any non-empty subset.

## Keeping this page right

When a route, a field or a limit changes, change this page in the same pull request. Limits come from `core/src/validation.ts` (`LIMITS`) and `server/src/recordSchemas.ts`; the rate limits from `server/src/app.ts` and `server/src/middleware/rateLimit.ts`.
