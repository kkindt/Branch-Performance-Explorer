# Branch Performance Explorer

An interactive report for a multi-branch operation, built with React 19 and TypeScript. It is a modern take on the kind of Interactive Report I built in Oracle APEX against a production Oracle database: pick a date range, slice by region and category, see the trend and the leaders, and drill into every branch in a sortable table.

**Live demo:** [branch-performance-explorer.netlify.app](https://branch-performance-explorer.netlify.app)

**All data is synthetic.** The 24 branches, regions and figures are invented and generated in the browser from a fixed seed. No company data or code is used anywhere in this project.

## What it shows

- **Filters:** branch search, date range, region and product category. Selections apply to every number on the page.
- **KPIs, trend and leaders:** headline totals, a monthly line chart by region, and the top branches as bars.
- **Report table:** sortable, column-toggleable, paginated, with a totals row and CSV export.
- **Saved views:** name a combination of filters, sort and columns, and reapply it later (stored in the browser).
- **Roles:** switch between Viewer, Analyst and Admin to see permissions change what is visible and allowed.

## Design decisions worth talking about

**Permissions shape the data, not just the buttons.** A Viewer never sees revenue anywhere: the KPI, the revenue columns, the revenue chart and the revenue sort all disappear, and the chart falls back to units. Saving, exporting and deleting views are separate permissions. If a role change removes the column you were sorting by, the table falls back to a visible column instead of sorting by something you can't see. Permissions live in one small file (`src/lib/permissions.ts`), so adding a role is one entry.

**One seam for data.** The UI only knows about `DataSource` in `src/data/source.ts`. Swapping the placeholder for a REST endpoint, a CSV import or a database view means returning `Row[]` from one function. Everything downstream (filtering, aggregation, charts) is pure functions in `src/lib/query.ts`.

**Rates are weighted, not averaged.** On-time and return rates are weighted by units, so a busy month counts for more than a quiet one, and the totals row re-weights instead of averaging branch percentages.

**The query logic is tested.** `src/lib/query.test.ts` covers filtering (inclusive and empty date ranges, search, no regions selected), unit-weighted rates in both the branch rows and the totals row, zero-unit branches that would otherwise divide by zero, sorting with its tie-break by branch name, the chart series, and the sort fallback when a role or a hidden column removes the sorted column. The fallback rule lives in `resolveSort` so it can be tested without rendering the app.

**React 19 where it earns its place.** Data loads through `use()` inside `Suspense`, and the search box uses `useDeferredValue` so typing stays responsive while the table recomputes.

**Charts are hand-built SVG.** No chart library, so every mark, scale and label is a deliberate choice. Lines are 2px, bars are rounded only at the data end, and a region keeps its color no matter which regions are filtered. The four series colors were checked with a color-vision-deficiency validator in both light and dark mode. Because three of the four light-mode colors are below 3:1 contrast on white, the charts also carry a legend, a hover and keyboard tooltip, and the full table as a text alternative.

## Accessibility

- Semantic table with a caption, `scope`, and `aria-sort` on sortable headers.
- Everything works from the keyboard. The line chart takes focus and reads one month at a time with the arrow keys, announced through a live region.
- Visible focus rings, labelled form controls, and grouped checkboxes with legends.
- Light and dark themes follow the system setting. Reduced-motion is respected.
- Layout holds at phone width with no horizontal page scroll (the table scrolls inside its own region).

## Run it

```bash
npm install
npm run dev      # development server
npm run build    # typecheck and production build
npm run lint
npm test         # unit tests (Vitest)
```

## Project layout

```
src/
  data/        row type, seeded generator, DataSource seam
  lib/         query (filter, aggregate, sort), columns, permissions, formats, CSV, saved views
  hooks/       saved views state
  components/  filters, KPIs, charts, table, role switcher, column picker, saved views
  App.tsx      state and layout
```

## Ideas for next steps

- Add Interactive Grid-style inline editing for a role that can annotate branches.
- Replace the generator with a small mock REST API to show loading and error states.
