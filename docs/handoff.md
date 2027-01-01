# RandFolio handoff

For anyone, human or agent, picking this project up. Read `spec.md` first; this file adds status, working rules and what to do next. Last updated: 2026-12-21. Figures and their sources are in `docs/data-sources.md`.

## Status

| Item | State                                                                                                                                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec | Draft 23, kept in step with the code.                                                                                                                                                                          |
| Name | RandFolio, cleared 2026-12-14 (CIPC, domain). Subdomain `randfolio.brandonmartins.co.za`. Register `randfolio.co.za` before launch.                                                                            |
| Repo | `brandon-martins/randfolio` created (public, MIT), cloned with the personal SSH alias, personal Git identity confirmed (done 2026-12-14).                                                                      |
| Code | `core/` calculations and tests (PR 2); `server/` API foundation (PR 3), guests and accounts (PR 4), saved deals and properties (PR 5); `client/` calculator and charts (PR 6), sign-in and saved deals (PR 8). |

| PR  | Scope                                                                | State     |
| --- | -------------------------------------------------------------------- | --------- |
| 1   | Foundation: tooling, CI, spec, contributing rules                    | Merged    |
| 2   | Calculation module, SA cost tables and tests                         | Merged    |
| 3   | API foundation, validation, mock store                               | Merged    |
| 4   | Guests and accounts                                                  | Merged    |
| 5   | Saved deals and portfolio CRUD                                       | Merged    |
| 6   | Client: calculator and charts                                        | Merged    |
| 7   | Design pass: light theme, result layout, value-bond-equity chart     | Merged    |
| 7b  | Icons (lucide-react) on headings, tiles and buttons                  | Merged    |
| 7c  | Palette, tokens, focus outline, RandFolio name and logo circle       | Merged    |
| 8   | Sign-in screens and saving deals                                     | Merged    |
| 8b  | react-router, show-password button, land on My deals                 | Merged    |
| 8c  | Deal results heading in a card                                       | Merged    |
| 8d  | Dark mode: named colour tokens, theme switch, dark chart palette     | Merged    |
| 8e  | Menu button on phones, shared info notes, left-aligned footer        | Merged    |
| 8f  | Architecture diagrams and API reference                              | Merged    |
| 9   | Compare and rate stress test                                         | Merged    |
| 10  | My properties (list, add, change, delete)                            | Merged    |
| 10b | Portfolio dashboard                                                  | Merged    |
| 10c | Export Excel and CSV on My deals and My properties                   | Merged    |
| 10d | Save panel: no empty saves, warning for a repeated deal              | Merged    |
| 10e | Rand fields grouped in threes as they are typed                      | Merged    |
| 10f | Print or save as PDF report                                          | Merged    |
| 10g | Canonical `wrap-break-word` class                                    | Merged    |
| 11  | Vercel deploy, README, Lighthouse, project record                    | Merged    |
| 11b | Live address, Lighthouse on the live site, failed connections closed | Merged    |
| 12  | README for reviewers, WebP screenshots, stale wording fixed          | Merged    |
| 13  | Playwright smoke tests in CI (Chromium and WebKit)                   | In review |

## Before PR 1

Done: repo created, cloned, identity confirmed. Nothing else is needed before PR 1.

## Working rules

1. Never push to `main`. Branch, open a PR, wait for green CI, squash-merge.
2. One concern per PR. Say so before combining two items, and why.
3. Run `npm run verify` before every delivery.
4. Prettier is authoritative: single quotes, two spaces, print width 100, LF line endings.
5. Dependencies: the latest stable release of every package, caret ranges, no `latest`, no pre-releases. Any exception is recorded in a GitHub issue, `docs/dependency-decisions.md` and a comment in `.github/dependabot.yml`. Run `npm outdated` and `npm audit` before any PR that changes dependencies. Never copy an old `package.json` or lockfile over a newer one.
6. Comments: a one-line `/** */` on every export, `//` comments that explain why, sentence case with a full stop, 100 columns, no commented-out code, no TODO. The same text goes into `CONTRIBUTING.md` in PR 1.
7. Decisions go in the spec's decisions log. Update the README when behaviour or setup changes, and `docs/api.md` or `docs/architecture.md` in the same PR that changes a route, a limit, a field or how the parts connect.
8. Never commit, print or paste secrets. `.env` is ignored and only `.env.example` is tracked. Rotate anything that is exposed.
9. Never backdate commits.
10. No agent attribution in commit messages or PR descriptions: no `Co-Authored-By` or session lines, and no "generated with" footer.
11. Label every claim as verified or unverified, and say where it was verified.

## How work is delivered

- An agent that cannot push builds each PR in its own workspace and hands over a zip plus a `STEPS.md`.
- The zip's root holds only the changed files at their repo paths, with no wrapper folder. Extract with right-click, Extract All to `C:\Users\brandon\Downloads\<zip name>\`, then from the repo root run `Copy-Item -Path 'C:\Users\brandon\Downloads\<zip name>\*' -Destination . -Recurse -Force`.
- `STEPS.md` gives, per PR: the branch, the PR title, a clean `main`, the branch, the copy, `git add -A`, `git --no-pager diff --cached --stat` and `git status --short` with the exact expected output, then a stop for confirmation. After that: the commit (a here-string with `$OutputEncoding = [System.Text.UTF8Encoding]::new($false)`), `npm ci` if dependencies changed, `npm run verify`, the push, the GitHub steps (title, green CI, **Squash and merge**, read the box), and cleanup (`git checkout main`, `git pull`, `git fetch --prune`, `git status`, `git branch -D <branch>`).
- **GitHub steps for every PR** (put them in every `STEPS.md`, after the push and before cleanup):
  1. Open the PR. GitHub uses the commit title as the PR title when the branch has one commit, and the branch name when it has more, which fails the title check. Set the title to the Conventional Commit title given in `STEPS.md`.
  2. Fill in the PR description. It starts as `.github/pull_request_template.md`. Delete every `<!-- ... -->` comment, write real text under Summary, Why and How to verify, and tick every box in the Checklist. `STEPS.md` supplies the text to paste. To edit it later: Conversation tab, the three dots at the top right of the description, Edit, then Update comment.
  3. Wait for `verify`, open its log and read the server test summary. It must show the expected count with nothing skipped, because the MongoDB tests run only in CI.
  4. If `verify` fails, paste the first failing test and do not merge.
  5. Choose **Squash and merge**. In the merge box keep the title and replace the pre-filled extended description (a list of every commit message) with the commit body only, the one or two sentences after the title. The PR description is not the commit message.
  6. After the merge, delete the branch on GitHub, then run the local cleanup.
- PowerShell 5.1: one command per line, no `&&`. A zip cannot delete files, so deletions are separate `Remove-Item` lines before the copy.
- The user's machine runs tests six to eight times slower than a cloud sandbox, so avoid tight timeouts.
- Batch only independent PRs.

## Calculation notes (read before PR 2)

- **Monthly repayment:** the standard amortisation formula, `M = P·r(1+r)^n / ((1+r)^n − 1)`, with a zero-rate branch. Check: R1,000,000 at 11.75% over 20 years is about R10,837 a month.
- **Transfer duty:** verified on sars.gov.za on 2026-12-14 (a stored copy of the page): 0% to R1,210,000, then 3%, 6%, 8%, 11% and 13% bands, effective 1 April 2025 and unchanged on 1 April 2026. SARS changes it in most Budgets, so re-check each February or March. The figures live in `core/src/tables.ts` with their dates.
- **Bond registration and legal costs:** estimates only. Label them as estimates and source the scale.
- **Cash invested:** deposit + transfer duty + bond registration + legal costs. Cash-on-cash = annual net cash flow ÷ cash invested.
- **Guard cases:** deposit of 0, zero rent, zero rate, a term shorter than the projection, and a bond that is paid off during the projection.
- **Projection:** apply rent growth, cost inflation, appreciation and the stress-test rate rise. Cumulative cash flow is income minus costs minus bond payments, never rent alone.
- **Break-even:** cumulative net cash flow (including growth) first covers cash invested, in months, or "never within 20 years".

## Known pitfalls to avoid

- Passing a request body straight into a database update lets a user overwrite fields such as the owner. Pick fields through a Zod schema.
- Async route handlers in Express 4 do not catch rejected promises. Express 5 does; keep it and still validate IDs.
- A peer-dependency conflict between ESLint and its TypeScript plugins breaks a plain `npm install`. Use matching major versions rather than `--legacy-peer-deps`.
- Do not label a number with a meaning it does not have (for example, counting new sign-ups as "active users").

## Server notes (read before PR 8)

- **Run it:** copy `server/.env.example` to `server/.env`, then `npm run build -w core` and `npm run dev -w server`. With `USE_MOCK_DATA=true` no database or secret is needed. Without it, `MONGODB_URI` and a `JWT_SECRET` of 32 or more characters are required and the server refuses to start without them. The health check is `GET /api/health`.
- **Core is consumed through `dist`.** Build it first when running a server script alone. `npm run verify` already builds before it typechecks and tests.
- **Errors:** throw `HttpError` or let a `ZodError` escape; the error handler turns both into `{ error: { code, message, details? } }`. Express 5 catches rejected promises in async handlers.
- **Validation:** schemas in `server/src/schemas.ts` are strict. A test keeps the deal and assumption schemas in step with `checkDealInputs` and `checkAssumptions`. Use `idSchema` for ids in URLs. Never spread `req.body` into a store call.
- **Auth (PR 4):** `POST /api/auth/guest`, `register`, `login`, `logout` and `GET /api/auth/me`. The session is an HttpOnly cookie holding a signed token. Put `createRequireUser(auth)` in front of any route that needs a user and read the user with `currentUser(res)`. Registering while signed in as a guest upgrades that user in place, so the id, and anything owned by it, is kept.
- **Writes must be JSON.** Every POST, PUT, PATCH and DELETE needs `Content-Type: application/json`, even with no body. The client must send it (for example `fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })`). It is the cross-site request defence.
- **Saved records (PR 5):** `/api/deals` and `/api/properties` each give GET list, POST, GET, PATCH and DELETE by id, all behind `createRequireUser`. Both come from one `createRecordRouter` in `routes/records.ts`. A deal is `{ name, inputs, assumptions }` and a property is `{ name, value, bondBalance, monthlyBondPayment, monthlyRent, monthlyCosts }`; the schemas are in `recordSchemas.ts`. Responses carry `id`, `createdAt`, `updatedAt` and `expiresAt` but never `ownerId`. The cap is 50 of each kind per user (409 `LIMIT_REACHED`). The cap check is not atomic.
- **Guest data:** every record has `expiresAt`, a date for guest-owned records and `null` otherwise, with a TTL index. Reads treat an expired record as missing. Registering a guest runs `keepAllOwnedBy` on both kinds through `onGuestUpgrade` in `createApp`, which clears `expiresAt`. If that works but the user update then fails, the records stay permanent but orphaned.
- **Stores:** `Repository<T>` is the owner-scoped interface. `MemoryRepository` and `MongoRepository` (`store/mongoRepository.ts`, built with `createOwnedModel`) share one contract test (`tests/support/repositoryContract.ts`). `UserRepository` has its own memory and MongoDB pair and contract test. A new record kind needs a type in `store/records.ts`, a field list in `store/mongo.ts`, schemas, and one `createRecordRouter` call.
- **MongoDB tests** run only when `MONGODB_URI_TEST` is set (CI sets it). Locally: `docker run -d -p 27017:27017 mongo:8`, then in PowerShell `$env:MONGODB_URI_TEST = 'mongodb://localhost:27017'`. Each run uses its own database and drops it afterwards.
- **Rate limits** are per process: a general one, and tighter ones for guests (20 an hour), registrations and failed sign-ins (10 per 15 minutes).
- **Deploy (PR 11):** `vercel.json` (build, rewrites, headers), `api/index.js` (one line) and `server/src/vercel.ts` (the handler: app and MongoDB connection made on the first request and kept while the instance is warm; a failed start is retried; `trust proxy` is 1). `docs/deploy.md` has the Atlas, secret and Vercel steps. `server/tests/deploy.test.ts` keeps `vercel.json` honest, including the hash of the inline theme script in the content security policy: if you edit that script in `client/index.html`, the test fails until the hash in `vercel.json` is updated (it prints the expected one).
- **Browser tests (PR 13):** `e2e/` is a fourth workspace (`@randfolio/e2e`) with Playwright. `npm run test:e2e` needs `npm run build` first and the browsers installed once (`npx playwright install chromium webkit`). `playwright.config.ts` starts the API (`node server/dist/index.js` on port 3001, in-memory data) and the client (`vite preview` on 4173, which forwards `/api`; see `client/vite.config.ts`) and refuses to reuse a server already running. The workspace has a `test:e2e` script and no `test` script on purpose, so `npm run verify` needs no browsers. CI runs it as the `e2e` job and keeps the report for a failure. Guests are limited to 20 a hour per address, so keep the number of tests that start a guest small.

## Client notes (PR 6)

- **Run it:** `npm run build -w core`, then `npm run dev -w client` (Vite, usually `http://localhost:5173`). The calculator needs no server. Sign-in and saved deals need the API on port 3001 (see the server notes); Vite forwards `/api` to it.
- **Layout:** `client/src/lib` holds `parse.ts` (typed text to numbers), `format.ts` (rands, percent, months, dates) and `form.ts` (reads the form and maps the core's problem messages to fields). `client/src/components` holds the page, the results, the assumptions panel, the projection and its lazy-loaded chart.
- **Shared rules:** the form calls `checkDealInputs` and `checkAssumptions` from core, and a test checks that every message they can produce lands on a field. If core adds a check or changes a message, update `MESSAGE_FIELDS` in `form.ts`.
- **Tests:** Vitest with jsdom and Testing Library. Testing Library turns no-break spaces into plain ones before matching, so tests that look for rand amounts do the same. Anything that depends on today's date takes a `today` prop; never rely on the real clock in a test.
- **Charts:** Recharts, lazy-loaded (`Projection.tsx`). Keep what both files need (such as `chartViews.ts`) out of `ProjectionChart.tsx`, or the chart stops being a separate download.
- **Look and feel (PR 7, 8d):** colours are named for their job (`canvas`, `surface`, `ink`, `ink-soft`, `line`, `brand`, `brand-link`, `danger`, `good-soft` and so on) and defined twice in `client/src/index.css`: light in `:root`, dark in `.dark`. Components use the names (`bg-surface`, `text-ink`, `ring-line`) and never a fixed colour such as `slate-900` or `bg-white`, so a screen cannot be left half-converted. `lib/theme.tsx` holds the choice (light, dark or match the device, kept in `localStorage` under `randfolio-theme`) and puts the `dark` class on `<html>`; a small script in `index.html` does the same before the first paint. The chart is SVG and cannot read CSS variables, so `components/chartColors.ts` repeats the colours for both themes. `tests/tokens.test.ts` reads both blocks of `index.css` and fails if a pair of colours that must be readable drops under its limit (4.5:1 for text, 3:1 for outlines, chart lines and bars), if the two themes do not define the same tokens, or if `chartColors.ts` drifts from the CSS, so change them together. Add a new colour as a token in both blocks and in `@theme inline`. Panels use the `Card` component. Chart views are in `components/chartViews.ts`. Screenshots (light and dark, WebP) are in `docs/screenshots/` and should be retaken when the layout changes. Notes use `InfoNote` (`inline` or `box`) from `components/InfoNote.tsx`, never a bare paragraph with its own icon.
- **Icons (7b):** `SectionTitle` (card headings) and `SummaryLabel` (collapsible panels) wrap the icon and the words. For a new icon, import it by name from `lucide-react`; keep the words next to it, and use `aria-label` only on a button that has no text. A test fails if any icon is announced to screen readers.
- **Logo:** `components/Logo.tsx` draws a white mark on a circle (`variant` black or brand, size by class). The favicon and touch icon are in `client/public/`, and the standalone mark is `docs/brand/randfolio-mark.svg`. The owner holds the original artwork.
- **Checked visually** on 2026-12-19 in headless Chrome at 1280 and 500 pixels wide. Not yet checked: a real phone, Safari, a screen reader, and Lighthouse (PR 8).

## Client notes (PR 8)

- **Run it with the API:** two terminals. `npm run dev -w server` (with `USE_MOCK_DATA=true` in `server/.env`) and `npm run dev -w client`. Open the address Vite prints, not port 3001, so the session cookie works.
- **API client:** `client/src/lib/api.ts` is the only place that calls `fetch`. It sends `Content-Type: application/json` on every write (the server refuses anything else), turns every failure into an `ApiError` with `status`, `code`, `message` and field `details`, and reports a dead network as code `NETWORK`. Use `problemFor(error, 'name')` to show a field problem next to its field.
- **Session:** `lib/auth.tsx` (`AuthProvider`, `useAuth`) asks `GET /api/auth/me` once on load. The token is an HttpOnly cookie the page cannot read.
- **Routing:** `react-router` in declarative mode (decision 42). Add a page by adding a `<Route>` in `App.tsx` and a link in `Header.tsx`. The calculator's draft lives in `App`, above the routes, so it survives a visit to another page. Hosting must serve `index.html` for every path (PR 11: a Vercel rewrite).
- **Pages:** `AccountPage` (sign in and register, one component, `mode`), `DealsPage` (list, open, two-step delete), `DealRoute` (`/deals/:id`, opens a saved deal in `CalculatorPage`), and `SaveDealPanel` (inside the calculator). `CalculatorPage` takes `initial`, `savedDeal` and `onDraftChange`; `App` keeps the draft so a visit to the sign-in page loses nothing.
- **Tests:** `tests/support/fakeApi.ts` replaces `fetch` with an in-memory copy of the API's routes, status codes and error shapes, including the refusal of a write that is not JSON. `setup.ts` installs it before every test, so no test touches a network. Render a single page inside `tests/support/providers.tsx`. The fake can drift from the real API, so after changing a route run both servers and try it by hand; this PR did that with `curl` through the Vite proxy.
- **Checked on 2026-12-20:** the real API in memory mode through the Vite proxy (guest, save, list, register keeps the deals, a write without JSON gets 415, a wrong password gets the one generic error). Not checked: a real browser end to end, a screen reader, MongoDB with this client.

## Next action

RandFolio is live at `https://randfolio.brandonmartins.co.za`, the part 5 checklist in `docs/deploy.md` has passed, and PageSpeed Insights on the live address (2026-12-29) gave mobile 97 and desktop 100 for performance, 100 for accessibility and SEO, and 96 for best practices (the one `401` from `/api/auth/me` on a signed-out visit). Safari could not be tested by hand (no Apple device), so the Playwright smoke tests (PR 13) also run on WebKit, Safari's engine, as the nearest check.

Then, in this order of value to a reviewer: after PR 13 merges, add the `e2e` job to the `main` ruleset's required checks, then automated axe accessibility checks on every screen, answering `/api/auth/me` with `200 {"user": null}` for a signed-out visitor so the console is clean, and switching password hashing from scrypt to Argon2id with Node's built-in `crypto.argon2` (no package; old scrypt hashes keep working and are upgraded at the next sign-in; its own PR because it is security code). A PDF download button built by the app is a v2 idea (see decision 61).

## Keeping this file current

Update the status tables in the same PR that changes the state. Review the whole file after each phase. Anything verified is dated; anything unverified says so.
