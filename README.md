<p align="center"><img src="docs/brand/randfolio-mark.svg" alt="RandFolio logo" width="72"></p>

# RandFolio

> Your property. Your numbers. Your wealth.
> A South African property-investment analyser: enter a price, costs and rent to see the real cash needed, the yields, the monthly cash flow and a 20-year projection, then save and compare deals and track the properties you own.

[![CI](https://github.com/brandon-martins/randfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/brandon-martins/randfolio/actions/workflows/ci.yml)

**Live demo:** [randfolio.brandonmartins.co.za](https://randfolio.brandonmartins.co.za/) · No sign-up needed: press **Continue as guest** when you save a deal.

|                                                                    |                                                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| ![The calculator, light](docs/screenshots/calculator-desktop.webp) | ![The calculator, dark](docs/screenshots/calculator-desktop-dark.webp) |
| ![Comparing deals](docs/screenshots/compare-desktop.webp)          | ![The portfolio dashboard](docs/screenshots/dashboard-desktop.webp)    |

<p align="center">
  <img src="docs/screenshots/calculator-mobile.webp" alt="The calculator on a phone" width="200" />
  <img src="docs/screenshots/calculator-mobile-dark.webp" alt="The calculator on a phone, dark" width="200" />
  <img src="docs/screenshots/menu-mobile-open.webp" alt="The menu on a phone" width="200" />
</p>

_Screenshots show the app with sample figures._

## What this demonstrates

- **Domain logic that is tested and dated.** The maths lives in a pure `core` package with no network, clock or DOM: SARS transfer duty bands, attorney fees with VAT, Deeds Office fees, bond repayment, yields and a 20-year projection. Every table carries its source and an "as at" date.
- **Full-stack TypeScript** in an npm-workspaces monorepo: a React client, an Express API and the shared `core`. The calculator runs in the browser and works with no server at all.
- **Secure accounts**: scrypt password hashing, signed `HttpOnly` session cookies, `SameSite=Lax`, JSON-only writes, strict request schemas, rate limits, and owner-scoped queries so one user can never reach another's record.
- **Guest accounts** that expire after 24 hours, so a reviewer can try every feature without signing up.
- **Quality you can check**: 605 automated tests, a real MongoDB in CI for the repository tests, a colour-contrast test on both themes, and a CI gate on every pull request.
- **A real delivery workflow**: one concern per branch, Conventional Commit titles enforced by CI, squash merges, weekly Dependabot, and a written spec with a numbered decisions log.
- **Accessible, responsive UI** with Tailwind CSS: labelled fields, a skip link, words as well as colour for good and bad numbers, light and dark themes, and a print layout.

## Features

| Feature             | Details                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Deal calculator     | Price, deposit, bond rate and term, rent and costs. Results update as you type, with rand fields grouped in threes |
| Results             | Cash needed, bond payment, gross and net yield, cash-on-cash return, monthly cash flow and payback time            |
| Assumptions         | Rent growth, cost inflation and appreciation, each with a cautious default, its source and its date                |
| 20-year projection  | A chart and a year-by-year table of cash flow, property value, bond balance and equity                             |
| Rate stress test    | The deal again at 1, 2 and 3 percentage points higher, with the weak spots marked in words                         |
| Saved deals         | Save, rename, open and delete deals; a warning when you save the same deal twice                                   |
| Compare             | Two saved deals side by side, with the rate stress applied to both                                                 |
| My properties       | Track what you own: value, bond, rent and costs                                                                    |
| Portfolio dashboard | Total value, equity, debt, income and cash flow across all properties                                              |
| Export and print    | Excel and CSV export, and a print layout that also saves as PDF                                                    |
| Accounts            | Register, sign in, sign out, or continue as a guest                                                                |
| Everywhere          | Loading, empty and error states, light and dark themes, phone to desktop layouts                                   |

## Architecture

```mermaid
flowchart LR
  subgraph browser [Browser]
    C["client<br/>React 19 + Vite + Tailwind<br/>runs the calculator"]
  end
  subgraph vercel [Vercel]
    A["server<br/>Express 5 API<br/>(one serverless function)"]
  end
  K["core<br/>pure calculations"]
  D[("MongoDB Atlas<br/>users · deals · properties")]

  C -- "/api/*, JSON, HttpOnly cookie" --> A
  A --> D
  C -. imports .-> K
  A -. imports .-> K
```

### Key decisions

- **Calculations in their own package.** `core` has no I/O, so it is easy to test, the browser can run it directly, and the API can reuse its limits and types.
- **The calculator never calls the API.** The API only stores what a person chooses to save, so the calculator works for someone who is signed out.
- **Guests before accounts.** A person can save and come back without handing over an email first.
- **Cookie sessions, not a stored token.** Script on the page cannot read the cookie, so an injected script cannot steal the session.
- **One Vercel project** serves the client and the API on one address, so the cookie is first-party and needs no cross-site settings.
- **scrypt from Node itself** for passwords, with no native module to build.
- **Tables are code, not database rows**, each with a source and an "as at" date, so a rate change is a reviewed pull request.

Every decision, with its reasons, is in the [decisions log](./spec.md#decisions-log) and explained in [`docs/architecture.md`](./docs/architecture.md).

## Tech stack

| Layer   | Choices                                                                              |
| ------- | ------------------------------------------------------------------------------------ |
| Client  | React 19, Vite 8, Tailwind CSS 4, React Router, Recharts, Vitest and Testing Library |
| Server  | Node 26, Express 5, MongoDB (Mongoose 9), Zod 4, jose, Helmet, rate limiting         |
| Core    | Plain TypeScript, no dependencies                                                    |
| Tooling | TypeScript 6, ESLint, Prettier, GitHub Actions, Dependabot                           |
| Hosting | Vercel (client and API in one project), MongoDB Atlas                                |

## Getting started

Requires Node 26 (see `.nvmrc`) and npm.

```bash
npm install
npm run verify
```

To run the calculator in the browser, build the core and start the client, then open the address Vite prints:

```bash
npm run build -w core
npm run dev -w client
```

The calculator needs no server. Signing in and saving deals need the API, which can run with in-memory data and no database. In a second terminal:

```bash
cp server/.env.example server/.env   # ships with in-memory data switched on
npm run dev -w server                # API on :3001, and the client forwards /api to it
```

Check `http://localhost:3001/api/health`. To run the API on MongoDB, set `MONGODB_URI` and `JWT_SECRET` (32 or more characters) as described in `server/.env.example` and [`docs/deploy.md`](./docs/deploy.md).

## Scripts

| Command             | What it does                                                           |
| ------------------- | ---------------------------------------------------------------------- |
| `npm run verify`    | Format check, lint, build, typecheck and tests: the same as CI         |
| `npm run build`     | Build `core`, then `server`, then `client`                             |
| `npm run lint`      | ESLint across the repo                                                 |
| `npm run typecheck` | TypeScript checks for all three packages                               |
| `npm test`          | Tests for all three packages                                           |
| `npm run test:e2e`  | Browser smoke tests in Chromium and WebKit (run `npm run build` first) |
| `npm run format`    | Prettier                                                               |

The 29 repository tests that need a real MongoDB skip themselves unless `MONGODB_URI_TEST` is set. CI sets it, against a MongoDB 8 service. The browser tests need browsers once (`npx playwright install chromium webkit`); see [`CONTRIBUTING.md`](./CONTRIBUTING.md).

## Quality

- **Tests: 605.** Core 55, server 269 and client 281. The server tests include the sign-in flows, ownership rules, error shapes, rate limits and the serverless handler. The 29 repository tests run against a real MongoDB in CI.
- **Browser tests:** Playwright drives the built app in Chromium and in WebKit, Safari's engine. They check that the calculator recalculates as you type, that a guest can save a deal and still find it after a reload, that registering, logging out and signing in again works, and that the dark theme survives a reload.
- **CI on every pull request:** `npm run verify` on Node 26 with a MongoDB service, the browser tests in their own job, and a check that the pull request title is a valid Conventional Commit. Every change reaches `main` as a squash-merged pull request.
- **Accessibility:** a test reads the colour tokens and enforces WCAG AA contrast for every pair that carries text, a border or a chart mark, in both themes. A markup test keeps list structures valid. Lighthouse accessibility is 100. A manual screen-reader pass has not been done yet.
- **Security headers:** a Content-Security-Policy, HSTS and related headers are set in [`vercel.json`](./vercel.json), and a test recomputes the hash of the one inline script so the policy cannot drift from the page.
- **Lighthouse** (29 December 2026, PageSpeed Insights on the [live site](https://randfolio.brandonmartins.co.za/)):

  | Device  | Performance | Accessibility | Best practices | SEO |
  | ------- | ----------: | ------------: | -------------: | --: |
  | Mobile  |          97 |           100 |             96 | 100 |
  | Desktop |         100 |           100 |             96 | 100 |

  Mobile blocking time is 200 ms and desktop 80 ms. The 4 points off best practices are one `401` that the browser logs when a signed-out visitor's page asks the API who they are.

- **Verified live:** the health check, guest and registered sign-in, saving and reloading, reloading a deep link, the data appearing in MongoDB Atlas, print, Excel export, dark mode and a phone.
- **Not yet verified:** Safari itself on an Apple device (WebKit stands in for it in CI), a manual screen-reader pass, and behaviour under load.

## Deployment

One Vercel project from the repository root: the client is served as static files and the API runs as a single serverless function (`api/index.js`), with MongoDB Atlas for data. All the Vercel settings are in [`vercel.json`](./vercel.json), and every merge to `main` deploys by itself. [`docs/deploy.md`](./docs/deploy.md) has the click-by-click steps, the two secrets, a checklist and the troubleshooting table.

## Project structure

```
core/     Pure calculations: costs, repayment, projection, portfolio, validation
server/   Express API: auth, sessions, routes, repositories, memory and MongoDB stores
client/   React + Vite + Tailwind app
api/      Vercel serverless entry point
docs/     Features, architecture, API reference, deployment, decisions, screenshots
spec.md   The specification and the decisions log
```

## Documentation

| File                                                             | What it holds                                                           |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [`spec.md`](./spec.md)                                           | Purpose, scope, rules, build plan and the decisions log                 |
| [`docs/features.md`](./docs/features.md)                         | The v1.0 features, each with its user flow and screen overview          |
| [`docs/architecture.md`](./docs/architecture.md)                 | How the packages, server layers and data fit together, with diagrams    |
| [`docs/api.md`](./docs/api.md)                                   | Every API route, its rules and its errors                               |
| [`docs/deploy.md`](./docs/deploy.md)                             | Putting it online: MongoDB Atlas, the secrets, Vercel and what to check |
| [`docs/project-record.md`](./docs/project-record.md)             | What was built, how, the main decisions and what was checked            |
| [`docs/data-sources.md`](./docs/data-sources.md)                 | Where each rate and table comes from                                    |
| [`docs/dependency-decisions.md`](./docs/dependency-decisions.md) | Dependencies held back from their latest version                        |
| [`docs/handoff.md`](./docs/handoff.md)                           | Status, working rules and what to do next                               |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md)                           | Workflow, commit titles, code style, comments, dependencies             |
| [`AGENTS.md`](./AGENTS.md)                                       | Rules for AI coding assistants working in this repository               |

## Notes

- RandFolio is a calculator, not financial advice. Transfer duty follows the SARS tables; attorney and Deeds Office costs are estimates, and the projection assumptions are labelled as assumptions, not forecasts.
- TypeScript is pinned to 6.0.x until `typescript-eslint` supports TypeScript 7 (see [`docs/dependency-decisions.md`](./docs/dependency-decisions.md)).
- A personal portfolio project.

## Licence

[MIT](./LICENSE)
