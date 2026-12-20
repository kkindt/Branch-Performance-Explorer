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

## What it shows

- **Filters:** branch search, date range, region and product category. Selections apply to every number on the page. On a wide screen they fit in two rows, so the KPIs and charts start on the first screen. On a phone they fold behind one button (which says how many are on), so the numbers come first.
- **KPIs, trend and leaders:** headline totals with the change against the previous period (rates say "No data" when nothing matches, not 0.0%), a monthly line chart by region with event labels above the plot, and the top branches as bars. On a phone the line chart switches to a narrower, taller layout so its text stays readable.
- **Report table:** sortable, column-toggleable, paginated (8, 25 or all rows), with a totals row and CSV export. **Group by region** adds a heading and a subtotal for each region (in the table and the CSV) and shows every row, so a group is never split across pages. **Flag rows** (Analyst and Admin) marks branches that match a rule such as "On-time delivery below 90%" with a flag icon and the word Flagged, not only a tint, and says how many matched. The branch name stays in view when the table scrolls sideways on a phone.
- **Branch drill-down:** select a branch name in the table and its detail opens above the table, in view however many rows are showing: its monthly trend line (same chart, keyboard and tooltip as the main trend, colored by the branch's region) and product category mix, beside its month-by-month figures (a long date range scrolls inside that table), with the same filters, role and permissions. Focus moves to the detail and back to the table when you close it (Escape works too), and the open branch is part of the link.
- **Shareable links:** filters, sort, columns, page, rows per page, grouping, the flag rule and the open branch live in the URL, so a reload keeps your place and a link opens the same report.
- **Saved views:** name a combination of filters, sort, columns, rows per page, grouping and the flag rule. They live in a menu next to the page title; its button names the applied view and shows when you've changed it. A view can be updated, reverted, renamed or set to open by default (stored in the browser).
- **Print or save PDF:** prints the current view through the browser's print dialog, which also offers Save as PDF. Print styles drop the controls, switch to light colors, stack the charts on the first page and put the table after them, and add a line listing the filters and role in effect.
- **Company events (Admin):** an Admin can mark events such as a promotion or a price change on the trend chart, by month, and remove them. Every role sees them. They're kept in the browser, like saved views.
- **Settings:** a Settings tab next to Report holds the role picker (Viewer, Regional, Analyst or Admin, to see permissions change what is visible and allowed), a dark theme switch, and the Live mode switch. The theme starts from the system setting and a choice is kept in the browser. The placeholder-data note under the tabs names the current role and links to Settings.
- **Live mode:** a switch in Settings turns the demo into the page a client would use. The role picker locks to the current role, the placeholder-data note and the `?demo=` switches go away, and the page stays that way after a reload. Turning the switch off brings the demo back. A build can also start live with no switch at all (see below).
- **Data with a story:** demand peaks every summer, a new branch opens in September 2024, and a new flavor launches in March 2025. The two events are marked on the trend chart, next to any company events an Admin adds.

## Design decisions worth talking about

**Permissions shape the data, not just the buttons.** A Viewer never sees revenue anywhere: the KPI, the revenue columns, the revenue chart and the revenue sort all disappear, and the chart falls back to units. Saving, exporting and deleting views are separate permissions. If a role change removes the column you were sorting by, the table falls back to a visible column instead of sorting by something you can't see. Permissions live in one small file (`src/lib/permissions.ts`), so adding a role is one entry.

**Permissions filter rows too.** The Regional role manages the South only. Rows from other regions are dropped before anything else runs, so the KPIs, both charts, the totals row, the branch count and the CSV all cover the South alone, and the region filter only offers the South. Switching back to Analyst restores the region selection you had, because the scope is applied when the page computes the report rather than written into your filters.

**The URL is the report.** Every change goes through one `update` function (`src/hooks/useReportState.ts`) that sets state and rewrites the query string, and the page reads the query string on load. Only values that differ from the default are written, so the plain report keeps a clean URL. Invalid or outdated values fall back to defaults instead of breaking the page. The role is left out on purpose: a link can't grant access. Parsing and writing live in `src/lib/reportState.ts` and are unit tested.

**Saved views behave like a product feature.** Whether the applied view has changed is derived by comparing it with what's on screen, not tracked with flags, so undoing a change by hand clears the "Changed" tag on its own. Names are checked for duplicates ignoring case and spacing. A link always wins over the default view, so a shared link opens what the sender saw.

**KPIs compare like with like.** Each KPI shows its change against the same number of months just before the range, with the same filters and role scope, in words as well as an arrow ("Up 4.2% on previous 12 months"). Rates change in percentage points, not percent. When the data doesn't reach back a full period, the comparison is left out rather than shown against a partial one.

**Subtotals re-weight, too.** Grouping by region reuses the same total function per region, so each subtotal's on-time and return rates are weighted by units, not an average of the branch percentages. Each region is its own `<tbody>` with a `scope="rowgroup"` heading, so screen readers announce which group a row belongs to.

**A link can't reveal what a role can't see.** A flag rule on revenue is ignored for a Viewer, so a shared link can't show which branches pass a revenue threshold. Roles without the flag grant see the result of a rule in a link, but can't change it.

**Printing without a PDF library.** The print button calls `window.print()` and a `@media print` block does the layout, so the PDF keeps vector charts and selectable text, and the stack stays small. The page prints what's on screen, including the current page of the table, and a print-only summary line records the filters and role so the paper copy explains itself.

**Annotations are a permission, too.** Adding chart events is its own grant (`annotate-chart`, Admin only), checked the same way as saving or exporting. Event logic (validation, duplicates, storage parsing) is pure and unit tested in `src/lib/annotations.ts`; a hand-edited store with bad entries is filtered rather than breaking the chart.

**Loading and errors are real states.** Data comes through a mock REST call (`src/data/mockApi.ts`) that waits like a network request and returns rows through a JSON round-trip. In the demo, add `?demo=slow` to the URL to see the loading state, or `?demo=error` to see the error state with a Try again button (an error boundary that clears the failed request).

**Live mode is a seam, not security.** Everything that decides who is using the page and how lives in `src/lib/appMode.ts` as a `Session` (mode, role, and whether the build fixed it). In the browser the lock is a demonstration: it's kept in local storage, like saved views, and the switch in Settings turns it off, so it shows how the page behaves for one role rather than stopping anyone. A build with `VITE_APP_MODE=live` and `VITE_APP_ROLE=viewer` (or any role) starts live and leaves the Live mode switch out of Settings, and a missing or unknown role falls back to Viewer, the least access. In a real client setup, the role would come from sign-in through the same `Session` seam, and the server would enforce the row and column limits too. The live page keeps a one-line "Sample data" footer while the data is placeholder data, so invented figures never look real; it goes away when a real `DataSource` is plugged in. Session parsing is unit tested, and the smoke check goes live as a Viewer and checks the page no longer says "demo" or shows revenue, that the role picker is locked, and that turning the switch off unlocks it.

**Readable layers.** The page reads top to bottom: `App.tsx` holds who is looking (session, theme, page); `useReportState` holds what they asked for (report state, saved views, URL); `useReportData` derives everything shown from the rows, that state and the role, in data order (scope, filters, branch rows, then KPIs, table, charts, drill-down); `ReportPage` lays it out. Logic that can be a pure function is one, in `src/lib/`, with a test next to it. A refactor pass (PR 9) checked this split against the previous build: the page HTML, title, URL and focus matched in 16 scenarios across roles, live mode, grouping, flags, drill-down and phone width, and CSV exports matched byte for byte.

**One seam for data.** The UI only knows about `DataSource` in `src/data/source.ts`. Swapping the placeholder for a REST endpoint, a CSV import or a database view means returning `Row[]` from one function. Everything downstream (filtering, aggregation, charts) is pure functions in `src/lib/query.ts`.

**Rates are weighted, not averaged.** On-time and return rates are weighted by units, so a busy month counts for more than a quiet one, and the totals row re-weights instead of averaging branch percentages.

**The query logic is tested.** `src/lib/query.test.ts` covers filtering (inclusive and empty date ranges, search, no regions selected), unit-weighted rates in both the branch rows and the totals row, zero-unit branches that would otherwise divide by zero, sorting with its tie-break by branch name, the chart series, and the sort fallback when a role or a hidden column removes the sorted column. The fallback rule lives in `resolveSort` so it can be tested without rendering the app.

**React 19 where it earns its place.** Data loads through `use()` inside `Suspense`, and the search box uses `useDeferredValue` so typing stays responsive while the table recomputes.

**Synthetic data with deliberate patterns.** The generator gives every product line a summer bell curve (the Seasonal line swings hardest), opens a new branch in September 2024 with no rows before it and a three-month ramp-up, and launches a new flavor in the Novelty line in March 2025 with a launch-month spike that settles into a lasting lift. The new branch also exercises the "no data before this month" case. Both events are drawn as dashed markers on the trend chart, appear in the tooltip and keyboard readout, and are listed in the chart's text description. A marker only shows while its region or category is in view.

**Charts are hand-built SVG.** No chart library, so every mark, scale and label is a deliberate choice. Lines are 2px, bars are rounded only at the data end, and a region keeps its color no matter which regions are filtered. The four series colors were checked with a color-vision-deficiency validator in both light and dark mode. Because three of the four light-mode colors are below 3:1 contrast on white, the charts also carry a legend, a hover and keyboard tooltip, and the full table as a text alternative. On wider screens each line is also labelled at its right end (in ink, not the series color, so the text passes contrast); labels are nudged apart so they never overlap, and they're hidden on phones where the legend does the job.

## Accessibility

- A `main` landmark and a skip link to the branch table. An axe-core scan (WCAG 2.2 AA plus best practices) reports no issues at desktop width and at 390px and 320px phone widths, for every role. CI repeats that scan on every pull request (`scripts/smoke.mjs`), along with the open saved views menu and drill-down, console errors, horizontal scroll at phone width, and menus that run off the screen.
- Semantic table with a caption, `scope`, and `aria-sort` on sortable headers.
- Everything works from the keyboard. The line chart takes focus and reads one month at a time with the arrow keys, announced through a live region.
- Visible focus rings, labelled form controls, and grouped checkboxes with legends. Selected filter chips carry a check mark, so their state doesn't rest on color alone.
- The Columns and Saved views menus close with Escape or a click outside, and Escape returns focus to the button.
- Light and dark themes follow the system setting until a choice is made in Settings; a tiny inline script applies the theme before the first paint, so a dark page never flashes light. The theme switch is a checkbox with `role="switch"`, so keyboard and screen reader support come from the browser. Reduced-motion is respected.
- Report and Settings are pages in the URL hash (`#settings`), so links, Back and reload work. Moving between them moves focus to the new page heading and updates the tab title. The smoke check scans Settings and the dark theme too.
- Field and filter chip borders have at least 3:1 contrast in both themes (their own `--field` token, so chart axes can stay light).
- Layout holds down to 320px with no horizontal page scroll. The table scrolls inside its own region, with a sticky branch column and an edge shadow that shows there's more to the right.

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

## Project layout

```
src/
  data/        row type, seeded generator, mock REST call, DataSource seam
  lib/         pure, unit-tested logic: query (filter, aggregate, sort), report state and URL,
               KPIs, pagination, columns, permissions, highlight rules, chart events,
               demo or live session, theme, formats, CSV, saved views, guarded local storage
  hooks/       report state and saved views (the one `update`), derived report data,
               company events, theme, page, media query
  components/  ReportPage (with TrendPanel and TablePanel), SettingsPage, TopBar, filters,
               KPIs, charts, table, drill-down, column picker, saved views
  App.tsx      shell: session, theme, page switch, top bar
```

## Ideas for next steps

- Add Interactive Grid-style inline editing for a role that can annotate branches.
- Store company events on a server so they're shared between people, not kept per browser.
- Replace the browser role lock in live mode with sign-in, so the role comes from an identity provider.
