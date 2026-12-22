# Branch Performance Explorer

[![CI](https://github.com/kkindt/Branch-Performance-Explorer/actions/workflows/ci.yml/badge.svg)](https://github.com/kkindt/Branch-Performance-Explorer/actions/workflows/ci.yml)

An interactive report for a multi-branch operation, built with React 19 and TypeScript. It is a modern take on the kind of Interactive Report I built in Oracle APEX against a production Oracle database: pick a date range, slice by region and category, see the trend and the leaders, and compare every branch in a sortable table, then drill into one.

**Live demo:** [branch-performance-explorer.netlify.app](https://branch-performance-explorer.netlify.app)

**All data is synthetic.** The 25 branches, regions and figures are invented and generated in the browser from a fixed seed. No company data or code is used anywhere in this project.

![The report for 2025: saved views menu, filters, KPIs with change against the previous year, trend chart by region and top branches](docs/screenshot.png)

## Try it in 30 seconds

1. **Switch to Viewer** (in Settings, or Change role in the note at the top). Revenue disappears from the KPIs, charts, table and CSV, not just the buttons. Then try **Regional**: every number shrinks to the South.
2. **Save a view.** As Analyst, filter to one region, sort a column, then open **Saved views** next to the title and save it with a name. Change a filter and the view is marked "Changed"; update or revert it.
3. **Export CSV or share the link.** The URL holds the whole report, so a reload or a pasted link opens the same view.

## The problem

People who run many branches ask the same questions every month: how are we doing against last year, which branches lead, and which need attention? Classic report builders can answer them, but the first screen is usually a grid, roles are enforced by hiding buttons, and sharing "what I'm looking at" means a screenshot.

This report puts the answer first (KPIs with their change, trend, leaders), keeps the full table one scroll away, and makes the current view something you can save, link, print or export.

## Three decisions worth a look

**Permissions shape the data, not just the buttons.** A Viewer never sees revenue in a KPI, chart, column, sort or CSV, and a Regional manager's rows are dropped before any total is computed. A shared link can't reveal more than the reader's role allows. In this demo the role is chosen in the browser, so it shows the behavior; it isn't security.

**Rates are weighted, never averaged.** On-time and return rates are weighted by units in every row, subtotal and total, so a quiet month can't swing a branch's score. KPI changes compare like with like, and are left out when there is no full earlier period.

**The URL is the report.** Filters, sort, columns, grouping, flag rule and the open branch live in the query string. Only what differs from the default is written, and invalid values fall back instead of breaking the page.

The other decisions, the full feature list and the accessibility detail are in the [design notes](docs/design-notes.md).

## How it is checked

- Unit tests (Vitest) on the query, permission-related sorting, URL, CSV and saved-view logic.
- A browser check in CI: axe-core (WCAG 2.2 AA rules plus best practices) for every role at desktop, 390px and 320px widths, plus console errors, sideways scroll and menus that run off the screen.
- Not done yet: a screen reader pass by a person.

## How it was built

React 19, TypeScript and Vite, with hand-built SVG charts and no chart, CSS or state library. Most of the code was written by Claude Code under my direction; the commit history shows which commits.

## Run it

```bash
npm install
npm run dev      # development server
npm run build    # typecheck and production build
npm run lint
npm test         # unit tests (Vitest)
npm run smoke    # browser smoke check: axe-core, console errors, phone overflow
                 # (needs `npm run build` and `npx vite preview --port 4173` running)
```

GitHub Actions runs lint, tests and build, then the smoke check, on every pull request and push to `main`.

## Ideas for next steps

- Add Interactive Grid-style inline editing for a role that can annotate branches.
- Store company events on a server so they're shared between people, not kept per browser.
- Replace the browser role lock in live mode with sign-in, so the role comes from an identity provider.

## License

MIT. See [LICENSE](LICENSE).
