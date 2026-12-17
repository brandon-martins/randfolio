# Randfolio spec

Status: draft 6, 2026-12-15. Repo: `brandon-martins/randfolio` (personal account, public, MIT). Planned address: `randfolio.brandonmartins.co.za`.

_Your property. Your numbers. Your wealth._

## Purpose

Randfolio is a South African property-investment analyser: I enter a price, costs and rent, and it shows the real cash needed, yields, monthly cash flow and a 20-year projection, then lets me save and compare deals and track the properties I own.

## Who it is for

- **A property investor** weighing a purchase or reviewing what they own. I am the first user, and I use it for my own decisions.
- **Anyone trying the product**, who can start as a guest in one click with no sign-up.

## Scope boundary

Randfolio answers one question: "does this deal work, and how is my portfolio doing?" It analyses a property the user already has in mind. It does not find, advertise or sell properties.

| Concern                                                                             | In Randfolio | Why                                                                                                                          |
| ----------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Analysing a deal (costs, yield, cash flow, projection)                              | Yes          | The core purpose                                                                                                             |
| Saving and comparing deals                                                          | Yes          | Choosing between deals is the point of analysing them                                                                        |
| Tracking owned properties and totals                                                | Yes          | The same numbers, after purchase                                                                                             |
| Publishing, searching or browsing listings; photos; maps; agent profiles; enquiries | No           | A different product for different users (agents and buyers) with different data and risks. Mixing the two would weaken both. |

Where the two meet, the boundary stays one-way: a deal can be filled in by hand from any listing the user is reading. A later version may import a listing's price, levy and rates from a pasted link, but Randfolio never stores or serves listings.

## User stories (v1)

1. **Analyse a deal.** As an investor, I enter price, deposit, interest rate, term, rent and monthly costs, and I see transfer duty, bond registration, total cash needed, gross and net yield, cash-on-cash return, monthly cash flow, break-even and a 20-year projection chart, so I know whether the deal works.
2. **Save and compare.** As an investor, I save deals with a name, open them again later, and compare two side by side, including what happens if the interest rate rises by 1, 2 or 3 points, so I can choose between them.
3. **Track what I own.** As an owner, I record my properties (value, bond, rent, costs) and see total value, equity, debt, income and net cash flow on one dashboard, so I know where I stand.

## Rules the product must follow

- Money is whole rands. All maths lives in one pure, tested module with no UI or database code in it.
- Every rate, threshold and table shows an "as at" date and a source link. Transfer duty bands are data in code, never typed from memory: confirm the current bands on sars.gov.za before they are coded.
- Cash invested means deposit plus transfer duty, bond registration and legal costs. Cash-on-cash return divides by that, never by the deposit alone. A deposit of zero must not produce infinity or a crash.
- The prime rate is an input with a labelled default, not a live feed.
- Assumptions sit next to every result, with a plain "not financial advice" note. Negative results are shown as plainly as positive ones.
- Guests: one click creates a temporary account whose data is deleted automatically after 24 hours (a MongoDB TTL index on an expiry date). A guest can register to keep their data. Registered users sign in with email and password.
- Each user can only read and change their own records. The server validates every request body (Zod) and never copies a raw body into the database.
- A mock-data mode (`USE_MOCK_DATA=true`) runs the whole app without MongoDB, for tests, CI and screenshots.

## Projection assumptions

Four assumptions are exposed in a collapsible "Assumptions" panel: rent growth, cost inflation, property appreciation and interest-rate change. Each has a sensible default, shown with its source and date, and is labelled "my assumption, not a forecast". The interest-rate change is a stress test (a single rise applied to the whole analysis, so the bond payment is recalculated at the higher rate), not a year-by-year path. Defaults follow the rules in decision 8.

## Assumption defaults

- **Where they live:** one code file (`assumptions`) holding each default, its source link and an "as at" date. The app never fetches them. A change is a normal pull request, reviewed and tested.
- **How they are chosen:** anchored to published long-run figures (inflation from Stats SA or the SARB, house prices from a published index), then rounded in the cautious direction: income assumptions down, cost assumptions up.
- **Built-in rules (tested):** the default cost inflation is never lower than the default rent growth, so margins cannot improve through assumptions alone. The default appreciation equals the default rent growth.
- **Staleness:** a default more than six months old shows a "review these assumptions" notice. The user can override any value for a single analysis, and the override is shown on the result.
- **Values:** chosen in PR 2 from the sources listed in `docs/data-sources.md` (decision 11).

## Stack

`core/` pure TypeScript calculations. `client/` React 19, Vite, Tailwind 4. `server/` Express 5, Mongoose, Zod, jose. `api/` Vercel serverless entry. `e2e/` Playwright. One Vercel project from the repo root. Node 26 LTS, latest stable dependencies with caret ranges, Prettier authoritative, CI jobs `verify` and `e2e`.

## Not in v1

- Social login of any kind
- Email of any kind (reports, alerts, welcome mail)
- An admin area or user management
- Capital sourcing guidance (home equity, personal loans, joint ventures, REITs, seller finance)
- Billing, plans, usage limits, lead capture for bond originators
- Property listings, search, photos, maps, agent features and enquiry handling (see scope boundary)
- Importing a listing from a link
- A live prime-rate feed or any scraped data
- Income tax, capital gains tax, wear-and-tear or other tax modelling
- Short-let modelling, and countries other than South Africa
- PDF reports (CSV export only, after the dashboard)
- CSV import, bank sync or document uploads
- Sharing, teams or multiple portfolios per person
- Notifications, a mobile app, offline mode, internationalisation
- Dark mode (decide after launch)

## Build plan

PR 1 foundation (tooling, CI, spec). PR 2 calculation module and tests. PR 3 API foundation and mock store. PR 4 accounts and guests. PR 5 saved deals and portfolio CRUD. PR 6 client: calculator and charts. PR 7 compare, rate stress test, dashboard, CSV export. PR 8 Vercel deploy, screenshots, README, Lighthouse, project record.

## Decisions log

| #   | Decision                                                                                                                                                                                                                                                                                                                  | Reason                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Product is a deal analyser, not a listings product                                                                                                                                                                                                                                                                        | One clear purpose and one kind of user; listing concerns (photos, search, enquiries) are a different product                                                                                                                       |
| 2   | Guest plus registered accounts, guests expire after 24 hours                                                                                                                                                                                                                                                              | A visitor can try it at once, and demo data does not pile up                                                                                                                                                                       |
| 3   | v1 is calculator, saved deals and portfolio dashboard                                                                                                                                                                                                                                                                     | The smallest set that delivers all three user stories                                                                                                                                                                              |
| 4   | Cash invested includes transfer duty, bond costs and legal fees                                                                                                                                                                                                                                                           | The deposit alone flatters the return                                                                                                                                                                                              |
| 5   | Calculation tables are code with "as at" dates, not database rows                                                                                                                                                                                                                                                         | Reviewable in a pull request, versioned and testable                                                                                                                                                                               |
| 6   | Projection assumptions: all four exposed with defaults, interest rate as a stress test                                                                                                                                                                                                                                    | Honest results without an overwhelming form                                                                                                                                                                                        |
| 7   | Name: Randfolio (a South African currency plus "portfolio"), subdomain `randfolio.brandonmartins.co.za`                                                                                                                                                                                                                   | Local identity without limiting the product to one property type. The first working name conflicted with an existing business.                                                                                                     |
| 8   | Assumption defaults are conservative, sourced, dated and stored in one data file                                                                                                                                                                                                                                          | See "Assumption defaults"                                                                                                                                                                                                          |
| 9   | Name cleared on 2026-12-14: CIPC shows no listed company named Randfolio and `randfolio.co.za` is unregistered                                                                                                                                                                                                            | Checked by me on the CIPC search and a domain search                                                                                                                                                                               |
| 10  | Calculations live in a `core` workspace (`@randfolio/core`), built to `dist` with declarations                                                                                                                                                                                                                            | The browser and the server use the same tested maths, with no UI or database code in it                                                                                                                                            |
| 11  | Defaults: rent growth 4.5%, cost inflation 5.5%, appreciation 4.5%, rate stress 0 points                                                                                                                                                                                                                                  | Rent 4.7% (PayProp, Q1 2026) rounded down, inflation 5.2% (October 2026) rounded up, appreciation set equal to rent growth (FNB house prices 5.1%, July 2026). Sources and dates in `docs/data-sources.md`                         |
| 12  | Buying costs: SARS transfer duty, LSSA attorney fees plus 15% VAT, Deeds Office fees, lodgement fees and the user's own extras                                                                                                                                                                                            | The deposit alone understates the cash needed. Postage and petties have no published amount, so they are an input, not a guess                                                                                                     |
| 13  | Transfer duty table verified on sars.gov.za on 2026-12-14: unchanged since 1 April 2025                                                                                                                                                                                                                                   | Replaces the unverified table noted earlier                                                                                                                                                                                        |
| 14  | The server uses `@randfolio/core` through its built `dist`, as an npm workspace dependency. `npm run verify` builds before it typechecks and tests                                                                                                                                                                        | The server and the browser run the same tested maths with no path aliases, exactly as the client will consume it. Running a server script alone needs `npm run build -w core` first                                                |
| 15  | Every API error has one JSON shape, `{ error: { code, message, details? } }`. Request bodies are checked with strict Zod schemas that reject unknown fields, and an unexpected failure returns a generic 500 and is logged                                                                                                | A client handles one shape. A body can never carry an extra field into storage, and no internals leak                                                                                                                              |
| 16  | Repositories are scoped by owner: every method takes the owner id, `update` cannot change the id or owner, and another user's record is reported as missing                                                                                                                                                               | Enforces "each user can only read and change their own records" in the type signature, not in each route                                                                                                                           |
| 17  | `jose` and `mongoose` are added in the pull request that first uses them (PR 4). Until then the server starts only with `USE_MOCK_DATA=true`                                                                                                                                                                              | No unused dependencies, and a deploy cannot silently run on a store that forgets everything                                                                                                                                        |
| 18  | The rate limiter counts in the server process                                                                                                                                                                                                                                                                             | Simple and free. On serverless hosting each instance counts separately, so it is a brake on abuse, not an exact quota                                                                                                              |
| 19  | The session is a signed token (HS256, `jose`) in an HttpOnly, SameSite=Lax cookie, Secure in production. A registered user stays signed in for 7 days and a guest until its expiry. The user is loaded from the store on every request. Logging out clears the cookie; a copied token cannot be revoked before it expires | The page's scripts can never read the token, and one origin serves the client and the API. Revoking early would need a session table, which v1 does not need                                                                       |
| 20  | Every request that changes something must send `Content-Type: application/json`, even with no body                                                                                                                                                                                                                        | A page on another site cannot send that header without a CORS preflight, which the server never approves, so forged forms cannot act with a visitor's cookie                                                                       |
| 21  | Passwords are hashed with scrypt from Node's `crypto` (N=2^16, r=8, p=2, random salt, settings stored in each hash), after NFKC normalisation. A new password is 10 to 128 characters with no composition rules                                                                                                           | OWASP lists these settings. Argon2 and bcrypt packages need compiled binaries, a risk on Windows and Vercel, and the built-in module adds no dependency. Hash cost is about 0.3 s in the cloud and can be slower on a weak machine |
| 22  | A guest is a user with an `expiresAt` 24 hours ahead, removed by a MongoDB TTL index. The server also checks the date, because the sweep runs about once a minute. Registering upgrades the guest in place, keeping its id                                                                                                | The spec's 24-hour rule holds even while the database lags, and a guest's saved data stays theirs. PR 5 must give a guest's records an expiry too and clear it on registration                                                     |
| 23  | A wrong password and an unknown email give the same error, and an unknown email still costs one hash. Registering an email that exists says so (409). Failed sign-ins, registrations and guest creation have their own, tighter rate limits                                                                               | Stops guessing and timing from revealing accounts. Without email verification (not in v1) the 409 cannot be hidden, so it is rate-limited instead                                                                                  |
| 24  | The MongoDB repository runs the same contract tests as the in-memory one, against a real MongoDB: in CI through a service container, and locally when `MONGODB_URI_TEST` is set. They skip otherwise                                                                                                                      | Memory and MongoDB stay interchangeable without making every developer run a database                                                                                                                                              |

## Open questions

None blocking. Register `randfolio.co.za` (available on 14 December 2026) before launch.
