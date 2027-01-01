# Contributing

RandFolio is a solo project, but it is run the way a team project would be: every change goes through a branch, a pull request and green CI. The pull requests double as a readable changelog, and the checks protect `main`.

## Quick start

Requires **Node 26 (the current LTS)** and npm.

```bash
npm install
npm run verify
```

To run the API locally, copy `server/.env.example` to `server/.env`, then:

```bash
npm run build -w core
npm run dev -w server
```

The tests that need a real MongoDB skip themselves unless `MONGODB_URI_TEST` is set; CI sets it. To run them locally, start MongoDB with `docker run -d -p 27017:27017 mongo:8`, then in PowerShell set `$env:MONGODB_URI_TEST = 'mongodb://localhost:27017'` and run `npm test -w server`.

## Workflow

1. Start from an up-to-date `main`.
2. Create a branch: `feat/...`, `fix/...`, `perf/...`, `refactor/...`, `docs/...`, `test/...`, `build/...`, `ci/...` or `chore/...`.
3. Make **one concern per branch**. Commit as often as you like on the branch: the pull request is squash-merged, so only its title and description reach `main`.
4. Run `npm run verify` and fix anything it reports.
5. Open a pull request. Replace the template's comments with real text under Summary, Why and How to verify, and tick the Checklist boxes that apply.
6. Wait for CI to pass, then **squash and merge**. In the merge box keep the title and use only the commit body as the extended description, not the pre-filled list of commit messages. Delete the branch.

Nothing is pushed directly to `main`; a repository ruleset enforces it.

## Commit and PR titles

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): subject`

- **Types:** `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`
- **Scopes:** `core`, `client`, `server`, `e2e` and `deps`, as those parts exist. Leave the scope out when a change spans the repo.
- **Subject:** imperative mood ("add", not "added"), lower-case, no trailing full stop, 72 characters or fewer for the whole title.
- **Breaking changes:** add `!` after the type or scope, and a `BREAKING CHANGE:` footer in the description.
- **Body:** explain _why_, not what. Reference issues with `Closes #N`.

A workflow checks the title of every pull request. Examples:

```
feat(client): add the deal calculator form
fix(server): reject a property update that changes its owner
test: cover transfer duty band edges
chore(deps): update dependencies to the latest versions
```

## Checks

```bash
npm run verify
```

This runs the same checks as CI. Today that is format check, lint, build, typecheck and tests for every workspace (`core` and `server`), in that order, because the server needs the built `core`. A pull request that adds a workspace gives it `build`, `typecheck` and `test` scripts and `verify` picks them up; end-to-end checks are added with the e2e pull request. Run `npm run format` to fix formatting.

The browser smoke tests are separate, because they need real browsers. They run in CI as the `e2e` job. To run them yourself, once: `npx playwright install chromium webkit` (on Linux add `--with-deps`). Then, each time: `npm run build` and `npm run test:e2e`. They start the API on port 3001 and the built client on port 4173 with in-memory data, and they refuse to reuse a server that is already running, so stop `npm run dev` first.

## Code style

Prettier is authoritative (single quotes, two-space indent, 100 columns, LF line endings), and `.editorconfig` and `.gitattributes` back it up. ESLint covers the rest. TypeScript is strict.

## Code comments

Comments explain _why_, not what. Keep them short, plain and consistent.

- **Doc comments:** every exported function, component, hook, class, type, interface and constant has a one-line `/** ... */` comment saying what it is for. Add detail only when the name and types cannot say it, such as units, side effects or errors thrown. ESLint enforces this.
- **Inline comments:** use `//` only for the reason behind something non-obvious: a constraint, a trade-off, a browser quirk or a security decision. Do not narrate what the next line does.
- **Wording:** complete sentences in plain English, sentence case, present tense, ending with a full stop. No first person and no jargon without a link.
- **Placement:** above the code it describes, never trailing at the end of a line. Keep lines to 100 characters.
- **Dead code and to-dos:** never commit commented-out code (Git remembers it). Never leave `TODO` or `FIXME` comments; open a GitHub issue instead. ESLint enforces this.
- **Tests:** describe behaviour in the test name (`it('rejects a duplicate email')`) and comment only unusual setup.
- **Upkeep:** if a comment and the code disagree, fix the comment in the same PR.

## Dependencies

**Rule: use the latest stable version of every dependency, including Node itself (the current LTS).**

- Install from the repository root (`npm install <package> -w <workspace>`) and commit `package-lock.json`. Use caret ranges, never `latest`, and no pre-releases.
- Dependabot opens grouped pull requests weekly. Review them like any other change.
- An older version is allowed only when the latest genuinely cannot be used: a documented incompatibility, a bug or security advisory with no fix, or a licence change. "It still works" or "upgrading is effort" is not enough.
- Record every exception in three places:
  1. a GitHub issue using the **Dependency pin** form, covering the blocker, the workarounds considered and why each was or was not used, the decision, and when to revisit;
  2. an entry in [`docs/dependency-decisions.md`](./docs/dependency-decisions.md) that links the issue;
  3. a comment beside the pin in `.github/dependabot.yml`, because `package.json` cannot hold comments.
- Remove the pin, the entry and the Dependabot ignore, and close the issue, in the same PR that lifts it.

## Secrets

Never commit secrets. `.env` files are ignored and only `.env.example` files are tracked. Never paste real credentials into issues, pull requests or chats. If one is exposed, rotate it immediately.

## Releases

[Semantic Versioning](https://semver.org/). The version stays `0.x` until the first public launch, which is tagged `v1.0.0`. Release notes are generated from the squash-merged pull request titles.
