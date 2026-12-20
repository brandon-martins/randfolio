# Notes for AI assistants and contributors

Read `README.md`, `CONTRIBUTING.md`, `spec.md` and `docs/handoff.md` first. `spec.md` is the specification and decisions log: record any new decision there. `docs/handoff.md` holds the status and how work is delivered. `docs/dependency-decisions.md` records dependency exceptions.

## Rules

- Never push to `main`. One concern per branch and pull request; the PR title is a Conventional Commit. Squash-merge only.
- Run `npm run verify` before handing anything over, and say which checks you could not run.
- Deliver only the files that changed, at their repository paths. Never hand back a whole project to copy over the repo.
- Use the latest stable version of every dependency and of Node (the current LTS). A pin needs a documented reason: a GitHub issue, an entry in `docs/dependency-decisions.md` and a comment in `.github/dependabot.yml`. Never copy an old `package.json` or lockfile over a newer one.
- Follow the comment standard in `CONTRIBUTING.md`: one-line doc comments on exports, comments that explain why, no commented-out code, no `TODO` (open an issue).
- Never commit, print or ask for real secrets. `.env` files are ignored; only `.env.example` files are tracked.
- Never add agent attribution to commit messages or pull request descriptions: no `Co-Authored-By` or session lines, no "generated with" footer.
- Say plainly what was and was not verified.

## Project facts

- RandFolio is a South African property-investment analyser. See `spec.md` for purpose, scope and the "Not in v1" list.
- Node 26 LTS is the runtime. `typescript` is held at 6.0.x (see `docs/dependency-decisions.md`).
- `core/` (`@randfolio/core`) holds the pure calculations and cost tables; `server/` (`@randfolio/server`) is the Express 5 API with guests, accounts, saved deals and properties; `client/` (`@randfolio/client`) is the React 19, Vite and Tailwind 4 app, so far the calculator page. The build plan is in `spec.md`.
- Every rate and table has a source and an "as at" date in code and in `docs/data-sources.md`. Never type one from memory; update both together.

## Windows (PowerShell 5.1)

- `&&` does not work in PowerShell, so give commands one per line. (It does work inside `package.json` scripts.)
- Commit messages containing double quotes break `-m '...'`. Use a here-string: set `$OutputEncoding = [System.Text.UTF8Encoding]::new($false)`, then pipe the message into `git commit -F -`.
- Use `git --no-pager diff --stat`. After a squash-merge, delete the local branch with `git branch -D <branch>`.
