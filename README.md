<p align="center"><img src="docs/brand/randfolio-mark.svg" alt="RandFolio logo" width="72"></p>

# RandFolio

> Your property. Your numbers. Your wealth.

A South African property-investment analyser. Enter a price, costs and rent to see the real cash needed, yields, monthly cash flow and a 20-year projection, then save and compare deals and track the properties you own.

**Status:** feature complete for v1: the calculator with charts and a rate stress test, guest and registered accounts, saved deals, compare, My properties, a portfolio dashboard, Excel and CSV export, print or save as PDF, and light and dark themes. Deployment to Vercel is set up and described in [`docs/deploy.md`](./docs/deploy.md).

![The calculator on a desktop screen, light](docs/screenshots/calculator-desktop.png)

![The calculator on a desktop screen, dark](docs/screenshots/calculator-desktop-dark.png)

Planned address: [randfolio.brandonmartins.co.za](https://randfolio.brandonmartins.co.za/). It goes live when the steps in [`docs/deploy.md`](./docs/deploy.md) are done.

## Documents

| File                                                             | What it holds                                                           |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [`docs/features.md`](./docs/features.md)                         | The planned v1.0 features, each with its user flow and screen overview  |
| [`spec.md`](./spec.md)                                           | Purpose, scope, rules, build plan and the decisions log                 |
| [`docs/handoff.md`](./docs/handoff.md)                           | Status, working rules and what to do next                               |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md)                           | Workflow, commit titles, code style, comments, dependencies             |
| [`docs/architecture.md`](./docs/architecture.md)                 | How the packages, server layers and data fit together, with diagrams    |
| [`docs/api.md`](./docs/api.md)                                   | Every API route, its rules and its errors                               |
| [`docs/deploy.md`](./docs/deploy.md)                             | Putting it online: MongoDB Atlas, the secrets, Vercel and what to check |
| [`docs/project-record.md`](./docs/project-record.md)             | What was built, how, the main decisions and what was checked            |
| [`docs/dependency-decisions.md`](./docs/dependency-decisions.md) | Dependencies held back from their latest version                        |
| [`AGENTS.md`](./AGENTS.md)                                       | Rules for AI assistants                                                 |

## Development

Requires Node 26 (the current LTS).

```bash
npm install
npm run verify
```

To run the calculator in the browser, run `npm run build -w core` and then `npm run dev -w client`, and open the address Vite prints. The calculator needs no server. Signing in and saving deals need the API: start it as described below in a second terminal, and the dev server forwards `/api` to it.

To run the API with in-memory data (no database needed), copy `server/.env.example` to `server/.env`, then `npm run build -w core` and `npm run dev -w server`. Check `http://localhost:3001/api/health`. To run it on MongoDB, set `MONGODB_URI` and `JWT_SECRET` as described in `server/.env.example` and in [`docs/deploy.md`](./docs/deploy.md).

## Deployment

One Vercel project from the repository root: the client is served as static files and the API runs as a single serverless function (`api/index.js`), with MongoDB Atlas for data. All the Vercel settings are in [`vercel.json`](./vercel.json). `docs/deploy.md` has the click-by-click steps, the two secrets, a checklist for the first deploy and the known limits.

## Licence

[MIT](./LICENSE)
