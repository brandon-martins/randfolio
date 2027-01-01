# RandFolio: project record

A short account of what was built, how, and what was and was not checked. Written for a portfolio, a job application or a future maintainer. The decisions are in [`spec.md`](../spec.md) (66 of them), the working rules in [`CONTRIBUTING.md`](../CONTRIBUTING.md) and the state of the build in [`handoff.md`](./handoff.md).

## What it is

A South African property-investment analyser. A person enters a price, deposit, bond terms, rent and costs and sees the real cash needed (including transfer duty, bond registration and legal costs), yields, monthly cash flow and a 20-year projection. They can save and compare deals, test what a rising bond rate does, record the properties they own and see a portfolio dashboard, export to Excel or CSV, and print or save a report as PDF. It works with no account, and a guest can register without losing anything.

## The problem it solves

South African deals carry costs that generic calculators miss: a sliding scale of transfer duty, bond registration fees, attorney costs and a prime-linked rate. People either guess these or work them out by hand per property. RandFolio puts the rules in one tested module and shows every assumption beside every result, with its source and date.

## How it is built

| Part                  | What                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `core/`               | The calculations as pure TypeScript: cost tables, analysis, projection, stress test, portfolio totals. No UI and no database.    |
| `server/`             | Express 5 API with Zod validation, guest and registered accounts (scrypt hashes, signed cookie sessions), MongoDB or in-memory.  |
| `client/`             | React 19, Vite and Tailwind 4: calculator, charts (Recharts, loaded on demand), compare, My deals, My properties, dashboard.     |
| `api/`, `vercel.json` | One Vercel project: static client plus one serverless function, with security headers and a content security policy.             |
| Tests and checks      | Vitest across all three packages, a contract suite that runs the same tests on the in-memory and MongoDB stores, CI on every PR. |

The browser and the server import the same `core` package, so a figure on screen is the figure the API would compute.

## Decisions worth explaining

- **Money in whole rands, one tested module for the maths.** A change to a rate or a table is one edit with a test, and a source and date shown to the user.
- **Guests before accounts.** One click makes a temporary account that MongoDB deletes after 24 hours, and registering keeps everything the guest saved.
- **A cookie session and JSON-only writes** rather than a token in the page: script on the page cannot read the cookie, and another site cannot send the header a write needs.
- **Print the page for reports** rather than add a PDF library: one source of truth for layout and figures, nothing added to the bundle. A built PDF is a v2 idea.
- **Same-origin deploy.** Site and API share an address, so there are no cross-site cookie settings.
- **A content security policy with a hash** for the one inline script, so scripts are limited to this site without `unsafe-inline`.
- **Colours as named tokens** (surface, ink, line), checked by tests for contrast in light and dark, and the chart reads the same tokens.

## What was checked

- `npm run verify` (format, lint, build, typecheck, tests) passes: core 55 tests, server 265 (29 of them need a real MongoDB and run in CI), client 281. `npm audit` reports no known vulnerabilities.
- Lighthouse (mobile preset, built client on a local static server, 2026-12-25): performance 91 to 92, accessibility 100, best practices 100, SEO 100. Total blocking time is the weak point at about 360 to 390 ms, mostly the chart's code.
- The live site, checked by hand on 2026-12-27: the health check, guest and registered sign-in, saving and reloading, the page rewrite, the database collections, print, export, dark mode and a clean console all passed, on a computer and a real phone. Lighthouse on the live address, on a slow computer: accessibility 100, SEO 100, best practices 96 to 100, performance 69 to 75 (blocking time of the main script and the chart; see [`deploy.md`](./deploy.md)). PageSpeed Insights, which tests from Google's servers, on 2026-12-29: mobile 97 and desktop 100 for performance, 100 for accessibility and SEO, 96 for best practices.
- Four browser smoke tests (calculator recalculation, a guest saving a deal and finding it after a reload, register then log out then sign in, dark theme kept across a reload) run in Playwright against the built app, in Chromium and in WebKit, in their own CI job.
- Colour contrast is tested in both themes for the pairs that carry text, borders or chart marks. The printed layout was rendered to PDF in headless Chrome from a dark-mode page and read page by page.

## What was not checked

- Safari on an Apple device (WebKit in CI stands in for it) and a screen reader. The pages were checked in headless Chrome at desktop and phone widths and are built with labelled fields, headings and a skip link.
- Load. Rate limits are counted per running function instance on Vercel, so they slow abuse but are not an exact quota.

## Known limits and what comes next

- The prime rate is an input with a labelled default, not a live feed. Results are an illustration, not financial advice, and say so.
- Passwords use scrypt; moving to Argon2id with Node's built-in `crypto.argon2` is planned.
- A Playwright smoke test in CI (sign in, save, reload) and a speed pass on the chart's code are next. Later: a built PDF download, social login and email are outside v1 on purpose.
