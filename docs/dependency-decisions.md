# Dependency decisions

**Rule:** every dependency, including Node itself (the current LTS), uses its latest stable version. An older version is allowed only when the latest genuinely cannot be used. See [Dependencies](../CONTRIBUTING.md#dependencies) for how exceptions are recorded.

## Current exceptions

| Package      | Held at  | Latest | Why                                                   | Issue                                                       | Revisit when                                                     |
| ------------ | -------- | ------ | ----------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------- |
| `typescript` | `~6.0.3` | 7.0.2  | `typescript-eslint` does not yet support TypeScript 7 | [#1](https://github.com/brandon-martins/randfolio/issues/1) | `typescript-eslint` publishes a release that allows TypeScript 7 |

### typescript held at 6.0.x

- **Blocker:** the latest `typescript-eslint` (8.75.0, checked on 14 December 2026) declares a peer dependency of `typescript >=4.8.4 <6.1.0`. Type-aware linting depends on it, so TypeScript 7 is not supported yet.
- **Cost:** we miss TypeScript 7 features and speed-ups until the lint tooling catches up.
- **Workarounds considered:**
  - _Force TypeScript 7 with an npm `overrides` entry:_ rejected. It is unsupported and could hide lint errors silently.
  - _Drop `typescript-eslint` and lint without type information:_ rejected. It would lose useful checks for a small gain.
  - _Hold at 6.0.x and track the upstream release:_ **chosen.** Dependabot ignores TypeScript major and minor updates meanwhile (see `.github/dependabot.yml`).
- **Exit:** when `typescript-eslint` allows TypeScript 7, upgrade `typescript`, remove the Dependabot ignore entry, delete this section and close the issue, all in one PR.

## Other decisions

- **lucide-react** supplies the icons (decision 39 in the spec). ISC licence. Import icons by name (`import { Wallet } from 'lucide-react'`), never the whole set.
- **Recharts** draws the projection chart (decision 29 in the spec). It is loaded on demand, so it does not add to the first page.
- **Node 26 LTS** is the runtime (`.nvmrc`, `engines`, `@types/node`). Node 22 is in maintenance. Vercel runs Node 26 by default.
- **Dependabot cooldown:** the built-in three-day delay for new releases is kept. A custom cooldown is deliberately not set, because GitHub documents that it can also delay pull requests for security updates.
