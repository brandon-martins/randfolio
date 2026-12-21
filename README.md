<p align="center"><img src="docs/brand/randfolio-mark.svg" alt="RandFolio logo" width="72"></p>

# RandFolio

> Your property. Your numbers. Your wealth.

A South African property-investment analyser. Enter a price, costs and rent to see the real cash needed, yields, monthly cash flow and a 20-year projection, then save and compare deals and track the properties you own.

**Status:** early build. The specification, the calculation module, the API (guests, accounts, saved deals and properties) and the calculator page are in place; the rest of the application arrives in the pull requests listed in the build plan.

![The calculator on a desktop screen, light](docs/screenshots/calculator-desktop.png)

![The calculator on a desktop screen, dark](docs/screenshots/calculator-desktop-dark.png)

Planned address: [randfolio.brandonmartins.co.za](https://randfolio.brandonmartins.co.za/)

## Documents

| File                                                             | What it holds                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [`docs/features.md`](./docs/features.md)                         | The planned v1.0 features, each with its user flow and screen overview |
| [`spec.md`](./spec.md)                                           | Purpose, scope, rules, build plan and the decisions log                |
| [`docs/handoff.md`](./docs/handoff.md)                           | Status, working rules and what to do next                              |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md)                           | Workflow, commit titles, code style, comments, dependencies            |
| [`docs/architecture.md`](./docs/architecture.md)                 | How the packages, server layers and data fit together, with diagrams   |
| [`docs/api.md`](./docs/api.md)                                   | Every API route, its rules and its errors                              |
| [`docs/dependency-decisions.md`](./docs/dependency-decisions.md) | Dependencies held back from their latest version                       |
| [`AGENTS.md`](./AGENTS.md)                                       | Rules for AI assistants                                                |

## Development

Requires Node 26 (the current LTS).

```bash
npm install
npm run verify
```

To run the calculator in the browser, run `npm run build -w core` and then `npm run dev -w client`, and open the address Vite prints. The calculator needs no server. Signing in and saving deals need the API: start it as described below in a second terminal, and the dev server forwards `/api` to it.

To run the API with in-memory data (no database needed), copy `server/.env.example` to `server/.env`, then `npm run build -w core` and `npm run dev -w server`. Check `http://localhost:3001/api/health`. To run it on MongoDB, set `MONGODB_URI` and `JWT_SECRET` as described in `server/.env.example`.

## Licence

[MIT](./LICENSE)
