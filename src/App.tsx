import { Suspense, use, useDeferredValue, useMemo, useState } from 'react'
import { BranchBarChart } from './components/BranchBarChart.tsx'
import { ColumnPicker } from './components/ColumnPicker.tsx'
import { FilterBar } from './components/FilterBar.tsx'
import { KpiRow, type Kpi } from './components/KpiRow.tsx'
import { RegionLineChart } from './components/RegionLineChart.tsx'
import { ReportTable } from './components/ReportTable.tsx'
import { RoleSwitcher } from './components/RoleSwitcher.tsx'
import { SavedViews } from './components/SavedViews.tsx'
import { dataSource, getRows } from './data/source.ts'
import { CATEGORIES, REGIONS } from './data/types.ts'
import { useSavedViews } from './hooks/useSavedViews.ts'
import { COLUMNS } from './lib/columns.ts'
import { downloadCsv, toCsv } from './lib/csv.ts'
import {
  formatCompact,
  formatCurrencyCompact,
  formatPercent,
  monthLabel,
} from './lib/format.ts'
import { can, type Role } from './lib/permissions.ts'
import {
  aggregateByBranch,
  filterRows,
  monthlyByRegion,
  monthsInRange,
  sortBranchRows,
  totalRow,
  type ColumnKey,
  type Filters,
  type Metric,
  type SortDir,
} from './lib/query.ts'
import type { SavedView } from './lib/views.ts'

const PAGE_SIZE = 8
const TOP_BRANCHES = 8

function defaultFilters(months: readonly string[]): Filters {
  return {
    search: '',
    regions: [...REGIONS],
    categories: [...CATEGORIES],
    from: months[0],
    to: months[months.length - 1],
  }
}

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export default function App() {
  return (
    <Suspense fallback={<p className="loading" role="status">Loading report data…</p>}>
      <Explorer />
    </Suspense>
  )
}

function Explorer() {
  const rows = use(getRows())
  const months = useMemo(() => [...new Set(rows.map((r) => r.month))].sort(), [rows])
  const branchTotal = useMemo(() => new Set(rows.map((r) => r.branchId)).size, [rows])

  const [role, setRole] = useState<Role>('analyst')
  const [filters, setFilters] = useState<Filters>(() => defaultFilters(months))
  const [sortKey, setSortKey] = useState<ColumnKey>('revenue')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [hidden, setHidden] = useState<ColumnKey[]>([])
  const [metric, setMetric] = useState<Metric>('revenue')
  const [page, setPage] = useState(0)
  const { views, add, remove } = useSavedViews()

  const canSeeRevenue = can(role, 'view-revenue')
  const activeMetric: Metric = canSeeRevenue ? metric : 'units'

  // Typing in the search box stays responsive while the heavier recompute catches up.
  const deferredSearch = useDeferredValue(filters.search)
  const activeFilters = useMemo(() => ({ ...filters, search: deferredSearch }), [filters, deferredSearch])

  const filtered = useMemo(() => filterRows(rows, activeFilters), [rows, activeFilters])
  const branchRows = useMemo(() => aggregateByBranch(filtered), [filtered])
  const total = useMemo(() => totalRow(branchRows), [branchRows])

  const allowedColumns = COLUMNS.filter((c) => c.requires === undefined || can(role, c.requires))
  const columns = allowedColumns.filter((c) => !hidden.includes(c.key))

  // If the sorted column disappears (role change or hidden), fall back rather than sort by something unseen.
  const sortIsVisible = columns.some((c) => c.key === sortKey)
  const fallbackKey: ColumnKey = columns.some((c) => c.key === 'units') ? 'units' : 'branch'
  const activeSortKey = sortIsVisible ? sortKey : fallbackKey
  const activeSortDir: SortDir = sortIsVisible ? sortDir : fallbackKey === 'units' ? 'desc' : 'asc'

  const sorted = useMemo(
    () => sortBranchRows(branchRows, activeSortKey, activeSortDir),
    [branchRows, activeSortKey, activeSortDir],
  )

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = sorted.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)

  const chartMonths = useMemo(
    () => monthsInRange(months, filters.from, filters.to),
    [months, filters.from, filters.to],
  )
  const selectedRegions = useMemo(
    () => REGIONS.filter((r) => filters.regions.includes(r)),
    [filters.regions],
  )
  const series = useMemo(
    () => monthlyByRegion(filtered, chartMonths, selectedRegions, activeMetric),
    [filtered, chartMonths, selectedRegions, activeMetric],
  )
  const topBranches = useMemo(
    () => [...branchRows].sort((a, b) => b[activeMetric] - a[activeMetric]).slice(0, TOP_BRANCHES),
    [branchRows, activeMetric],
  )

  const kpis: Kpi[] = [
    ...(canSeeRevenue ? [{ label: 'Revenue', value: formatCurrencyCompact(total.revenue) }] : []),
    { label: 'Units', value: formatCompact(total.units) },
    { label: 'On-time delivery', value: formatPercent(total.onTimeRate) },
    { label: 'Return rate', value: formatPercent(total.returnRate) },
    { label: 'Branches in view', value: String(branchRows.length) },
  ]

  function updateFilters(next: Filters) {
    setFilters(next)
    setPage(0)
  }

  function handleSort(key: ColumnKey) {
    if (key === activeSortKey) {
      setSortKey(key)
      setSortDir(activeSortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir(key === 'branch' || key === 'region' ? 'asc' : 'desc')
    }
    setPage(0)
  }

  function toggleColumn(key: ColumnKey) {
    setHidden((h) => (h.includes(key) ? h.filter((k) => k !== key) : [...h, key]))
  }

  function applyView(view: SavedView) {
    setFilters(view.filters)
    setSortKey(view.sortKey)
    setSortDir(view.sortDir)
    setHidden(view.hiddenColumns)
    setPage(0)
  }

  function saveView(name: string) {
    add({
      id: newId(),
      name,
      filters,
      sortKey: activeSortKey,
      sortDir: activeSortDir,
      hiddenColumns: hidden,
    })
  }

  function exportCsv() {
    const header = columns.map((c) => c.label)
    const body = sorted.map((r) => columns.map((c) => c.csv(r)))
    downloadCsv('branch-report.csv', toCsv(header, body))
  }

  const isEmpty = branchRows.length === 0
  const measureLabel = activeMetric === 'revenue' ? 'revenue' : 'units'

  return (
    <div className="shell">
      <header className="masthead">
        <div>
          <h1>Branch performance</h1>
          <p className="lede">
            {monthLabel(filters.from, 'long')} to {monthLabel(filters.to, 'long')}, across{' '}
            {branchRows.length} of {branchTotal} branches.
          </p>
        </div>
        <RoleSwitcher role={role} onChange={setRole} />
      </header>

      {dataSource.isSynthetic && (
        <p className="data-note">
          Placeholder data: {branchTotal} invented branches, generated in your browser. None of it is
          real.
        </p>
      )}

      {!canSeeRevenue && (
        <p className="notice" role="note">
          Revenue is hidden for the Viewer role. Switch to Analyst to see revenue columns and charts.
        </p>
      )}

      <div className="controls">
        <FilterBar
          filters={filters}
          months={months}
          onChange={updateFilters}
          onReset={() => updateFilters(defaultFilters(months))}
        />
        <SavedViews
          views={views}
          canSave={can(role, 'save-view')}
          canDelete={can(role, 'delete-view')}
          onApply={applyView}
          onSave={saveView}
          onDelete={(view) => remove(view.id)}
        />
      </div>

      <KpiRow items={kpis} />

      {isEmpty ? (
        <section className="panel empty" aria-live="polite">
          <h2>No branches match these filters</h2>
          <p>Widen the date range, turn a region or category back on, or clear the branch search.</p>
          <button type="button" className="btn" onClick={() => updateFilters(defaultFilters(months))}>
            Reset filters
          </button>
        </section>
      ) : (
        <>
          <div className="charts">
            <section className="panel" aria-labelledby="trend-heading">
              <div className="panel-head">
                <h2 id="trend-heading">Monthly {measureLabel} by region</h2>
                {canSeeRevenue && (
                  <fieldset className="segmented small">
                    <legend className="sr-only">Chart measure</legend>
                    {(['revenue', 'units'] as const).map((m) => (
                      <label key={m}>
                        <input
                          type="radio"
                          name="measure"
                          value={m}
                          checked={metric === m}
                          onChange={() => setMetric(m)}
                        />
                        <span>{m === 'revenue' ? 'Revenue' : 'Units'}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>
              <RegionLineChart months={chartMonths} series={series} metric={activeMetric} />
            </section>

            <section className="panel" aria-labelledby="top-heading">
              <div className="panel-head">
                <h2 id="top-heading">
                  Top {topBranches.length} branches by {measureLabel}
                </h2>
              </div>
              <BranchBarChart rows={topBranches} metric={activeMetric} />
            </section>
          </div>

          <section className="panel table-panel" aria-labelledby="table-heading">
            <div className="panel-head">
              <h2 id="table-heading">All branches</h2>
              <div className="toolbar">
                <ColumnPicker columns={allowedColumns} hidden={hidden} onToggle={toggleColumn} />
                {can(role, 'export-csv') && (
                  <button type="button" className="btn-quiet" onClick={exportCsv}>
                    Export CSV
                  </button>
                )}
              </div>
            </div>
            <ReportTable
              caption={`Branch performance from ${monthLabel(filters.from, 'long')} to ${monthLabel(filters.to, 'long')}, sorted by ${columns.find((c) => c.key === activeSortKey)?.label ?? 'branch'}, ${activeSortDir === 'asc' ? 'ascending' : 'descending'}.`}
              columns={columns}
              rows={pageRows}
              total={total}
              totalLabel={`All ${branchRows.length} branches`}
              sortKey={activeSortKey}
              sortDir={activeSortDir}
              onSort={handleSort}
              page={safePage}
              pageCount={pageCount}
              pageSize={PAGE_SIZE}
              rowCount={sorted.length}
              onPage={setPage}
            />
          </section>
        </>
      )}
    </div>
  )
}
