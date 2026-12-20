import { useState, type Ref } from 'react'
import type { Row } from '../data/types.ts'
import { useReportData } from '../hooks/useReportData.ts'
import type { SavedViewActions } from '../hooks/useReportState.ts'
import { downloadCsv, reportCsv } from '../lib/csv.ts'
import { monthLabel } from '../lib/format.ts'
import { toggleItem } from '../lib/list.ts'
import { ROLE_LABELS, can, type Role } from '../lib/permissions.ts'
import type { ColumnKey, Filters } from '../lib/query.ts'
import { changedFilterCount, defaultReportState, type ReportState } from '../lib/reportState.ts'
import { BranchBarChart } from './BranchBarChart.tsx'
import { BranchDetail } from './BranchDetail.tsx'
import { FilterBar } from './FilterBar.tsx'
import { KpiRow } from './KpiRow.tsx'
import { SavedViews } from './SavedViews.tsx'
import { TablePanel } from './TablePanel.tsx'
import { TrendPanel } from './TrendPanel.tsx'

interface Props {
  rows: readonly Row[]
  /** Every month in the data, oldest first. */
  months: readonly string[]
  role: Role
  report: ReportState
  /** The only way to change the report; it also writes the URL. */
  update(patch: Partial<ReportState>): void
  views: SavedViewActions
  headingRef: Ref<HTMLHeadingElement>
}

/** The report: masthead with saved views, filters, KPIs, charts, the drill-down and the branch table. */
export function ReportPage({ rows, months, role, report, update, views, headingRef }: Props) {
  const data = useReportData(rows, months, report, role)
  const { filters, hidden, groupBy } = report
  const { scope, activeFilters, activeMetric, canSeeRevenue, sort, branchRows } = data

  // On a phone the filters fold away so the numbers come first.
  const [controlsOpen, setControlsOpen] = useState(false)
  // For the printed summary line; read once so rendering stays pure.
  const [openedOn] = useState(() => new Date().toLocaleDateString(undefined, { dateStyle: 'long' }))
  const changedFilters = changedFilterCount(filters, months, scope)

  function updateFilters(next: Filters) {
    update({ filters: next, page: 0 })
  }

  function resetFilters() {
    updateFilters(defaultReportState(months).filters)
  }

  // A new column sorts names A to Z and numbers largest first; the same column flips.
  function handleSort(key: ColumnKey) {
    const dir =
      key === sort.key
        ? sort.dir === 'asc'
          ? 'desc'
          : 'asc'
        : key === 'branch' || key === 'region'
          ? 'asc'
          : 'desc'
    update({ sortKey: key, sortDir: dir, page: 0 })
  }

  return (
    <>
      <div className="masthead">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>
            Branch performance
          </h1>
          <p className="lede">
            {monthLabel(filters.from, 'long')} to {monthLabel(filters.to, 'long')}, across{' '}
            {branchRows.length} of {data.branchTotal} branches.
          </p>
        </div>
        <SavedViews
          views={views.list}
          defaultId={views.defaultId}
          activeId={views.active?.id ?? null}
          changed={views.changed}
          canSave={can(role, 'save-view')}
          canDelete={can(role, 'delete-view')}
          onApply={views.apply}
          onSave={views.saveAs}
          onUpdate={views.updateFromReport}
          onRename={views.rename}
          onSetDefault={views.setDefault}
          onDelete={views.remove}
        />
        {/* Only on paper: what the screen shows in the filter controls, which don't print. */}
        <p className="print-only print-summary">
          Regions: {activeFilters.regions.join(', ') || 'none'}. Categories:{' '}
          {filters.categories.join(', ') || 'none'}.
          {filters.search.trim() !== '' && ` Branch name contains "${filters.search.trim()}".`}{' '}
          Viewing as {ROLE_LABELS[role]}. Opened {openedOn}.
        </p>
      </div>
      {/* On wider screens this button is hidden and the filters always show. */}
      <button
        type="button"
        className="btn-quiet controls-toggle"
        aria-expanded={controlsOpen}
        aria-controls="report-controls"
        onClick={() => setControlsOpen((o) => !o)}
      >
        {controlsOpen ? 'Hide filters' : 'Show filters'}
        {changedFilters > 0 && (
          <span className="muted"> ({changedFilters} on)</span>
        )}
      </button>

      <div id="report-controls" className={`controls${controlsOpen ? ' open' : ''}`}>
        <FilterBar
          filters={filters}
          months={months}
          regionOptions={scope}
          onChange={updateFilters}
          onReset={resetFilters}
        />
      </div>

      <KpiRow items={data.kpis} />

      {branchRows.length === 0 ? (
        <section className="panel empty" aria-live="polite">
          <h2>No branches match these filters</h2>
          <p>
            Widen the date range, turn a region or category back on, or clear the branch search.
          </p>
          <button type="button" className="btn" onClick={resetFilters}>
            Reset filters
          </button>
        </section>
      ) : (
        <>
          <div className="charts">
            <TrendPanel
              months={months}
              chartMonths={data.chartMonths}
              series={data.series}
              metric={activeMetric}
              regions={activeFilters.regions}
              categories={activeFilters.categories}
              canSwitchMetric={canSeeRevenue}
              onMetricChange={(m) => update({ metric: m })}
              canAnnotate={can(role, 'annotate-chart')}
            />

            <section className="panel" aria-labelledby="top-heading">
              <div className="panel-head">
                <h2 id="top-heading">
                  Top {data.topBranches.length} branches by {activeMetric}
                </h2>
              </div>
              <BranchBarChart rows={data.topBranches} metric={activeMetric} />
            </section>
          </div>

          {/* Above the table, so it opens in view however many rows the table shows. */}
          {data.detail !== null && (
            <BranchDetail
              branch={data.detail.row.branch}
              region={data.detail.row.region}
              months={data.detail.months}
              categories={data.detail.categories}
              showRevenue={canSeeRevenue}
              metric={activeMetric}
              onClose={() => {
                update({ branch: null })
                document.getElementById('table-heading')?.focus()
              }}
            />
          )}

          <TablePanel
            data={data}
            filters={filters}
            hidden={hidden}
            groupBy={groupBy}
            pageSize={report.pageSize}
            canExport={can(role, 'export-csv')}
            canFlag={can(role, 'flag-rows')}
            onSort={handleSort}
            onToggleColumn={(key) => update({ hidden: toggleItem(hidden, key) })}
            onToggleGroup={() =>
              update({ groupBy: groupBy === 'region' ? 'none' : 'region', page: 0 })
            }
            onExport={() =>
              downloadCsv('branch-report.csv', reportCsv(data.columns, data.sorted, data.groups))
            }
            onHighlight={(rule) => update({ highlight: rule })}
            onPage={(p) => update({ page: p })}
            onPageSize={(size) => update({ pageSize: size, page: 0 })}
            onOpenBranch={(id) => update({ branch: id })}
          />
        </>
      )}
    </>
  )
}
