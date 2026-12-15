# Branch Performance Explorer: notes for Claude

Read this first in every session. The Project Brief (.docx in the project files) has the full background. This file is the short working version.

## What this is
Project 1 of 3 portfolio projects for Kristopher Kindt, aimed at design-engineer roles. It is an interactive report (filters, KPIs, charts, sortable table, saved views, role-based permissions) built with React 19, TypeScript and Vite. It reimagines an Oracle APEX Interactive Report in general terms only.

## Ground rules
- **Synthetic data only.** Never use or imply real data, code, schemas, customer names or screenshots from any past employer. Describe past work in general terms.
- **No overclaiming.** README and resume text must stay accurate. Don't claim experience Kristopher doesn't have.
- Kristopher will outline any custom synthetic data. `src/data/generate.ts` is a placeholder.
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
- `src/data/` row type, seeded generator, mock REST call (`mockApi.ts`), `DataSource` seam (the only place data enters).
- `src/lib/` pure functions: query (filter, aggregate, sort, series), report state and URL (`reportState.ts`), columns, permissions, formats, CSV, saved views.
- `src/hooks/`, `src/components/`, `src/App.tsx` (state and layout).
- Permissions live in `src/lib/permissions.ts`; a role is a list of grants plus a region scope (row-level).
- Report state changes go through `update()` in `App.tsx`, which also writes the URL. The role never goes in the URL.

## Design rules to keep
- Permissions shape the data, not just the buttons (Viewer never sees revenue anywhere).
- Rates are weighted by units; totals re-weight, never average percentages.
- Derived state over synced state; no effects to derive state.
- Charts: keep the validated palette (light `#257de0 #f47230 #00b894 #f2a600`, dark `#338ced #e76624 #00a888 #d28e05`), a region keeps its color, 2px lines, bars rounded only at the data end, and always keep the legend, tooltip and table text alternatives.
- Accessibility target WCAG 2.2 AA: semantic table with caption, scope and aria-sort; full keyboard use; visible focus; reduced motion; no horizontal page scroll at phone width.
- Copy: plain verbs, sentence case, empty states say what to do next.
- Update `README.md` whenever behavior or decisions change; it doubles as the portfolio case study.

## Deployment
GitHub: `kkindt/Branch-Performance-Explorer` (app lives at the repo root). Deployed on Netlify at https://branch-performance-explorer.netlify.app (build `npm run build`, output `dist`). Pushes to `main` redeploy.

## Session log
Write to `claude/session-logs/YYYY-MM-DD.md` in the project files (create if missing). Write after every finished piece of work, every decision, and every task switch; don't wait for the session to end. Each entry has four headings: What was done, Decisions made, Open threads, Errors.

## Data patterns (outlined by Kristopher)
Summer bell curve for every product line; a new branch (Willow Creek, West) opens 2024-09 with no earlier rows; a new flavor launches in Novelty in 2025-03 with a spike then a lasting lift. Events are in `DATA_EVENTS` in `src/data/generate.ts` and drawn on the trend chart.

## Next steps
Site review (Claude Doc https://claude.ai/artifact/6jxZYjXtZTLLcqgYkAFsqp) status after PR 5. Done: 1–11, 13–22. Left: 12's optional mini chart, 23 (Kristopher).
1. **Item 12, branch drill-down (mostly done).** Done: `branchDetail()` in `query.ts` (tested), `BranchDetail.tsx` panel with category and month tables, opened from the branch name in the table, focus moves in and back, Escape closes, hides revenue for Viewer, open branch in the URL as `branch=<id>` (`ReportState.branch`, not part of saved views). Remaining (optional): a small line chart of the branch's months above the month table, reusing the chart styles; keep the table as the text alternative.
2. **Item 14, group by region: done** (PR 5). `groupBy` in `ViewState`, URL `group=region`, saved views, toolbar toggle (`aria-pressed`), one `<tbody>` per region with `scope="rowgroup"` heading and subtotal, pagination off while grouped, CSV includes subtotal lines.
3. **Item 15, highlight rules: done** (PR 5). `src/lib/highlight.ts` (tested), `HighlightControl.tsx`, `flag-rows` grant (Analyst, Admin), `ViewState.highlight`, URL `flag=metric:op:value`, saved views. Revenue rules ignored without `view-revenue`. Possible polish: style the number input to match the selects; add a `%` suffix for rate metrics.
4. **Item 19, mock REST API: done** (PR 5). `src/data/mockApi.ts` (`fetchRows`, tested), `DataSource.loadRows` uses it, `LoadErrorBoundary.tsx` with Try again (`retryRows()`), `?demo=slow` / `?demo=error`. Note: `update()` rewrites the query string, so the demo param drops after the first change; that's fine for a demo.
5. **Item 23, screen reader pass** (Kristopher, VoiceOver).
Other ideas: inline annotations for an editing role.
