# Randfolio handoff

For anyone, human or agent, picking this project up. Read `spec.md` first; this file adds status, working rules and what to do next. Last updated: 2026-12-14.

## Status

| Item | State                                                                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Spec | Draft 4, committed to the repo in PR 1.                                                                                                   |
| Name | Randfolio, cleared 2026-12-14 (CIPC, domain). Subdomain `randfolio.brandonmartins.co.za`. Register `randfolio.co.za` before launch.       |
| Repo | `brandon-martins/randfolio` created (public, MIT), cloned with the personal SSH alias, personal Git identity confirmed (done 2026-12-14). |
| Code | None. The build starts at PR 1.                                                                                                           |

| PR  | Scope                                                          | State     |
| --- | -------------------------------------------------------------- | --------- |
| 1   | Foundation: tooling, CI, spec, contributing rules              | In review |
| 2   | Calculation module, SA cost tables and tests                   | Planned   |
| 3   | API foundation, validation, mock store                         | Planned   |
| 4   | Guests and accounts                                            | Planned   |
| 5   | Saved deals and portfolio CRUD                                 | Planned   |
| 6   | Client: calculator and charts                                  | Planned   |
| 7   | Compare, rate stress test, dashboard, CSV export               | Planned   |
| 8   | Vercel deploy, screenshots, README, Lighthouse, project record | Planned   |

## Before PR 1

Done: repo created, cloned, identity confirmed. Nothing else is needed before PR 1.

## Working rules

1. Never push to `main`. Branch, open a PR, wait for green CI, squash-merge.
2. One concern per PR. Say so before combining two items, and why.
3. Run `npm run verify` before every delivery.
4. Prettier is authoritative: single quotes, two spaces, print width 100, LF line endings.
5. Dependencies: the latest stable release of every package, caret ranges, no `latest`, no pre-releases. Any exception is recorded in a GitHub issue, `docs/dependency-decisions.md` and a comment in `.github/dependabot.yml`. Run `npm outdated` and `npm audit` before any PR that changes dependencies. Never copy an old `package.json` or lockfile over a newer one.
6. Comments: a one-line `/** */` on every export, `//` comments that explain why, sentence case with a full stop, 100 columns, no commented-out code, no TODO. The same text goes into `CONTRIBUTING.md` in PR 1.
7. Decisions go in the spec's decisions log. Update the README when behaviour or setup changes.
8. Never commit, print or paste secrets. `.env` is ignored and only `.env.example` is tracked. Rotate anything that is exposed.
9. Never backdate commits.
10. No agent attribution in commit messages or PR descriptions: no `Co-Authored-By` or session lines, and no "generated with" footer.
11. Label every claim as verified or unverified, and say where it was verified.

## How work is delivered

- An agent that cannot push builds each PR in its own workspace and hands over a zip plus a `STEPS.md`.
- The zip's root holds only the changed files at their repo paths, with no wrapper folder. Extract with right-click, Extract All to `C:\Users\brandon\Downloads\<zip name>\`, then from the repo root run `Copy-Item -Path 'C:\Users\brandon\Downloads\<zip name>\*' -Destination . -Recurse -Force`.
- `STEPS.md` gives, per PR: the branch, the PR title, a clean `main`, the branch, the copy, `git add -A`, `git --no-pager diff --cached --stat` and `git status --short` with the exact expected output, then a stop for confirmation. After that: the commit (a here-string with `$OutputEncoding = [System.Text.UTF8Encoding]::new($false)`), `npm ci` if dependencies changed, `npm run verify`, the push, the GitHub steps (title, green CI, **Squash and merge**, read the box), and cleanup (`git checkout main`, `git pull`, `git fetch --prune`, `git status`, `git branch -D <branch>`).
- PowerShell 5.1: one command per line, no `&&`. A zip cannot delete files, so deletions are separate `Remove-Item` lines before the copy.
- The user's machine runs tests six to eight times slower than a cloud sandbox, so avoid tight timeouts.
- Batch only independent PRs.

## Calculation notes (read before PR 2)

- **Monthly repayment:** the standard amortisation formula, `M = P·r(1+r)^n / ((1+r)^n − 1)`, with a zero-rate branch. Check: R1,000,000 at 11.75% over 20 years is about R10,837 a month.
- **Transfer duty:** a sliding scale that SARS changes in most Budgets. One published table (a bond originator's page that attributes it to SARS) shows 0% to R1,210,000, then 3%, 6%, 8%, 11% and 13% bands, effective April 2025. That is unverified here and may have changed for 2026. Take the current table from sars.gov.za, store it with its effective date, and test the band edges.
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

## Next action

Build PR 2: the calculation module and its tests (monthly repayment, transfer duty from the current SARS table, bond and legal cost estimates, cash invested, yields, cash-on-cash, break-even and the 20-year projection with the four assumptions and the rate stress test), plus the assumptions data file with sourced, dated defaults. Confirm the transfer duty bands on sars.gov.za first. This PR also adds the first workspace and extends `npm run verify` with typecheck and tests.

## Keeping this file current

Update the status tables in the same PR that changes the state. Review the whole file after each phase. Anything verified is dated; anything unverified says so.
