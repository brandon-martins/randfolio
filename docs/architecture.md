# Architecture

How RandFolio fits together. Every statement here was read from the code at the time of writing; where the code and this page disagree, the code is right and this page needs a fix. The diagrams are [Mermaid](https://mermaid.js.org/), which GitHub draws in the browser.

## The three packages

RandFolio is one repository with three npm workspaces. The arrows show what may import what.

```mermaid
flowchart LR
  subgraph browser [Browser]
    client["client<br/>React 19, Vite, Tailwind"]
  end
  subgraph host [Node host]
    server["server<br/>Express 5, Zod"]
    store[("Store<br/>memory or MongoDB")]
  end
  core["core<br/>pure calculations<br/>no I/O"]

  client -- "/api, JSON over HTTPS,<br/>HttpOnly session cookie" --> server
  server --> store
  client -. imports .-> core
  server -. imports .-> core
```

| Package  | Job                                                                                                                  | Knows about               |
| -------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `core`   | The maths: buying costs, bond repayment, yields, the 20-year projection, input checks. No network, no clock, no DOM. | Nothing else              |
| `server` | Sign-in, sessions, and storage of saved deals and properties. Checks every request body.                             | `core` (limits, types)    |
| `client` | The pages. Runs the calculator in the browser with `core`, so it works with no server.                               | `core`, the `/api` routes |

The calculator never calls the API to calculate. The API only stores what a person chooses to save, which is why the calculator page works for someone who is not signed in.

## Inside the server

A request passes these layers in order. Anything that fails on the way becomes the same JSON error shape (see [`api.md`](./api.md)).

```mermaid
flowchart TD
  req([Request to /api]) --> helmet[helmet: security headers]
  helmet --> limit[Rate limit: 300 per 15 minutes per client]
  limit --> nocache[Cache-Control: no-store]
  nocache --> json[requireJsonWrites: 415 unless a write sends application/json]
  json --> body[express.json: 100 kb limit]
  body --> routes{Route}
  routes --> health["/api/health"]
  routes --> auth["/api/auth/*"]
  routes --> records["/api/deals and /api/properties<br/>requireUser, then Zod check, then repository"]
  routes --> nf[404 not found]
  health --> out([JSON response])
  auth --> out
  records --> out
  nf --> out
  records -. any thrown error .-> err[Error handler]
  auth -. any thrown error .-> err
  err --> out
```

- **One record router, two kinds of record.** `createRecordRouter` builds list, create, read, change and delete for any owned record. Deals and properties differ only in the schema, the limit (50 each) and the names used for JSON keys.
- **Ownership is in the query.** Every repository call takes the signed-in user's id, so a user cannot reach another user's record even by guessing its id; a record that is not theirs is a plain 404.
- **The store is an interface.** `createStore` returns the in-memory store when `USE_MOCK_DATA=true` and MongoDB otherwise. The same tests describe both.

## Sign-in and sessions

There are two kinds of user. A **guest** is made with one click, has no email, and is deleted after 24 hours along with everything they saved. An **account** has an email and password and a session of 7 days. A guest who registers is upgraded in place, so their saved deals stay.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  participant D as Store

  B->>S: POST /api/auth/guest
  S->>D: create guest, expires in 24 h
  S-->>B: 201 {user} + Set-Cookie randfolio_session (HttpOnly)
  B->>S: POST /api/deals {name, inputs, assumptions}
  S->>D: save deal, expires with the guest
  S-->>B: 201 {deal}
  B->>S: POST /api/auth/register {email, password} (guest cookie sent)
  S->>D: turn the guest into an account
  S->>D: set expiresAt to null on the guest's deals and properties
  S-->>B: 201 {user} + new cookie
```

The session is a signed token (the `jose` library) in a cookie that JavaScript cannot read. The client never stores a token. On load it asks `GET /api/auth/me` once to learn who is signed in.

## Data

```mermaid
erDiagram
  USER ||--o{ SAVED_DEAL : owns
  USER ||--o{ PROPERTY : owns
  USER {
    string id
    string email "null for a guest"
    string passwordHash "scrypt"
    boolean isGuest
    string expiresAt "null for an account"
  }
  SAVED_DEAL {
    string id
    string name
    object inputs "7 numbers"
    object assumptions "4 percentages"
    string createdAt
    string updatedAt
    string expiresAt "null when kept"
  }
  PROPERTY {
    string id
    string name
    number value
    number bondBalance
    number monthlyBondPayment
    number monthlyRent
    number monthlyCosts
    string createdAt
    string updatedAt
    string expiresAt "null when kept"
  }
```

In MongoDB a TTL index on `expiresAt` deletes expired guests and their records. Until the database sweeps them (it runs about once a minute), the store already treats an expired record as gone, so nothing depends on the sweep being on time.

## Client

`App.tsx` holds the calculator's draft above the routes, so a visit to another page and back keeps what was typed. Routes: `/` (calculator), `/sign-in`, `/register`, `/deals`, `/deals/:id`, `/compare/:a/:b`, `/properties`, `/dashboard`, and a not-found page. `lib/api.ts` is the only code that calls `fetch`; `lib/auth.tsx` holds who is signed in; `lib/theme.tsx` holds light, dark or system. Colours are named tokens in `index.css`, never fixed colours in components.

## Deployment

```mermaid
flowchart LR
  B[Browser] --> V[Vercel]
  V -->|any address that is not a file or /api| S[client/dist: index.html and assets]
  V -->|/api/...| F[api/index.js]
  F --> H[server/dist/vercel.js]
  H --> A[createApp: Express app]
  A --> M[(MongoDB Atlas)]
```

One Vercel project serves both halves from one address, so the session cookie is first-party. `vercel.json` builds every workspace (`npm run build`), serves `client/dist`, rewrites `/api/...` to the function and every other non-file address to `index.html`, and adds the security headers, including a content security policy that allows the one inline theme script by its hash.

`server/src/vercel.ts` makes the app and the database connection on a function instance's first request and keeps them while the instance stays warm, so most requests reuse an open connection. A start-up that fails is not kept; the next request tries again. The function tells Express that one proxy sits in front (`trust proxy`), so the rate limits see each visitor's address and not Vercel's. See [`deploy.md`](./deploy.md) for the steps.

## Why it is shaped this way

| Choice                                 | Reason                                                                                                  | Spec decision    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------- |
| Calculations in a package of their own | The browser and the server use the same rules, and the maths is tested with no network or database.     | Stack, `spec.md` |
| Guests before accounts                 | A person can save and come back without handing over an email first.                                    | 22               |
| Cookie session, not a stored token     | Script on the page cannot read the cookie, so a script injected into the page cannot steal the session. | 19               |
| JSON-only writes                       | A form or image on another site cannot send that header, so it cannot act with a visitor's cookie.      | 20               |

## Not built yet

Nothing planned for v1 is missing. Later ideas are in `handoff.md`.
