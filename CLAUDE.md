# Branch Performance Explorer: notes for Claude

## What this is
An interactive report (filters, KPIs, charts, sortable table, saved views, role-based permissions) built with React 19, TypeScript and Vite. The README is the short case study; `docs/design-notes.md` has the full reasoning.

## Ground rules
- **Synthetic data only.** Never use or imply real company data, code, schemas, names or screenshots.
- Keep the README and design notes accurate, and update them when behavior or decisions change.
- Keep the stack small: Vitest for unit tests; the only other check is `scripts/smoke.mjs` (Playwright library + axe-core, no test runner) run in CI; no chart library, no CSS framework, no state library. One hand-written stylesheet (`src/index.css`) with CSS variables, system font stack.

## Commands
```bash
npm install
npm run dev      # dev server
npm run build    # tsc -b + vite build (output: dist/)
npm run lint     # oxlint
npm test         # vitest run (tests sit next to the code, e.g. src/lib/query.test.ts)
npm run smoke    # axe + console + phone-overflow check; needs build + `npx vite preview --port 4173` running
```
Keep changes small. Run build, lint and tests after each change; all must stay clean.

## Architecture (where things go)
- `src/data/`: row type, seeded generator, mock REST call (`mockApi.ts`), `DataSource` seam (the only place data enters). Data patterns and their events are in `DATA_EVENTS` in `generate.ts`.
- `src/lib/`: pure functions, each with a test next to it: query (filter, aggregate, sort, series), report state and URL (`reportState.ts`), KPIs, pagination, columns, permissions, highlight rules, chart events, session (`appMode.ts`), theme, formats, CSV, saved views, and `storage.ts` (all localStorage access).
- `src/hooks/`, `src/components/`, `src/App.tsx` (shell: session, theme, page switch, `TopBar`).
- `useReportState` (report state, saved view actions, URL) sits in the shell so Settings round trips keep it. `useReportData` derives everything the report shows from rows + state + role. `ReportPage` lays it out with `TrendPanel` and `TablePanel`.
- A role is a list of grants plus a region scope (row-level), in `src/lib/permissions.ts`.
- Report state changes go through `update()` from `useReportState`, which also writes the URL. The role never goes in the URL.
- The page comes from the URL hash (`usePage`); focus moves to the page `h1` on a switch.

## Design rules to keep
- Permissions shape the data, not just the buttons (Viewer never sees revenue anywhere).
- Rates are weighted by units; totals re-weight, never average percentages.
- The report opens on the last 12 months, so KPIs have a full earlier period to compare with.
- Derived state over synced state; no effects to derive state.
- Live mode shows no demo wording and no link to the source.
- Charts: keep the validated palette (light `#257de0 #f47230 #00b894 #f2a600`, dark `#338ced #e76624 #00a888 #d28e05`), a region keeps its color, 2px lines, bars rounded only at the data end, and always keep the legend, tooltip and table text alternatives.
- Accessibility target WCAG 2.2 AA: semantic table with caption, scope and aria-sort; full keyboard use; visible focus; reduced motion; no horizontal page scroll at phone width.
- Copy: plain verbs, sentence case, empty states say what to do next.

## Deployment
Netlify builds `main` with `npm run build` and serves `dist` at https://branch-performance-explorer.netlify.app.
