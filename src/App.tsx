import { Suspense, use, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { BranchBarChart } from './components/BranchBarChart.tsx'
import { ColumnPicker } from './components/ColumnPicker.tsx'
import { FilterBar } from './components/FilterBar.tsx'
import { KpiRow, type Kpi } from './components/KpiRow.tsx'
import { RegionLineChart } from './components/RegionLineChart.tsx'
import { ReportTable } from './components/ReportTable.tsx'
import { BranchDetail } from './components/BranchDetail.tsx'
import { HighlightControl } from './components/HighlightControl.tsx'
import { RULE_METRICS, matchesRule } from './lib/highlight.ts'
import { SettingsPage } from './components/SettingsPage.tsx'
import { usePage } from './hooks/usePage.ts'
import { useTheme } from './hooks/useTheme.ts'
import { SavedViews } from './components/SavedViews.tsx'
import { dataSource, getRows, retryRows } from './data/source.ts'
import { LoadErrorBoundary } from './components/LoadErrorBoundary.tsx'
import { useSavedViews } from './hooks/useSavedViews.ts'
import { useCompanyEvents } from './hooks/useCompanyEvents.ts'
import { EventEditor } from './components/EventEditor.tsx'
import { chartEvents } from './lib/annotations.ts'
import { COLUMNS } from './lib/columns.ts'
import { downloadCsv, toCsv } from './lib/csv.ts'
import { formatCompact, formatCurrencyCompact, formatPercent, monthLabel } from './lib/format.ts'
import { ROLE_LABELS, can, regionScope } from './lib/permissions.ts'
import { clearLive, loadSession, persistLive, type Session } from './lib/appMode.ts'
import {
  aggregateByBranch,
  filterRows,
  monthlyByRegion,
  monthsInRange,
  previousPeriod,
  describeChange,
  branchDetail,
  groupByRegion,
  resolveSort,
  sortBranchRows,
  totalRow,
  type BranchRow,
  type ColumnKey,
  type Filters,
  type Metric,
} from './lib/query.ts'
import {
  defaultReportState,
  parseReportState,
  sameView,
  serializeReportState,
  viewStateOf,
  type PageSize,
  type ReportState,
} from './lib/reportState.ts'
import { toSavedView, viewStateOfSaved, type SavedView } from './lib/views.ts'

const TOP_BRANCHES = 8

function newId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  )
}

export default function App() {
  return (
    <LoadErrorBoundary onRetry={retryRows}>
      <Suspense
        fallback={
          <p className="loading" role="status">
            Loading report data…
          </p>
        }
      >
        <Explorer />
      </Suspense>
    </LoadErrorBoundary>
  )
}

function Explorer() {
  const rows = use(getRows())
  const months = useMemo(() => [...new Set(rows.map((r) => r.month))].sort(), [rows])
  const { views, defaultId, add, replace, remove, setDefault } = useSavedViews()
  const companyEvents = useCompanyEvents()

  // A link opens exactly what it describes. With no link state, the default saved view opens.
  const [initial] = useState(() => {
    const fromUrl = window.location.search !== ''
    const preferred = views.find((v) => v.id === defaultId)
    if (fromUrl || !preferred) {
      return { report: parseReportState(window.location.search, months), viewId: null }
    }
    const report: ReportState = { ...defaultReportState(months), ...viewStateOfSaved(preferred) }
    return { report, viewId: preferred.id }
  })
  const [report, setReport] = useState<ReportState>(initial.report)
  const [activeViewId, setActiveViewId] = useState<string | null>(initial.viewId)
  const [session, setSession] = useState<Session>(loadSession)
  const { role } = session
  const isLive = session.mode === 'live'
  const { theme, setTheme } = useTheme()
  const tab = usePage()

  // Moving between Report and Settings swaps the whole page, so focus goes to the new heading
  // and the tab title follows. Both talk to the DOM, outside React, so this is an effect.
  const pageHeadingRef = useRef<HTMLHeadingElement>(null)
  const shownPage = useRef(tab)
  useEffect(() => {
    document.title =
      tab === 'settings' ? 'Settings · Branch Performance Explorer' : 'Branch Performance Explorer'
    if (shownPage.current !== tab) pageHeadingRef.current?.focus()
    shownPage.current = tab
  }, [tab])
  const [controlsOpen, setControlsOpen] = useState(false)
  // For the printed summary line; read once so rendering stays pure.
  const [openedOn] = useState(() => new Date().toLocaleDateString(undefined, { dateStyle: 'long' }))
  const { filters, sortKey, sortDir, hidden, metric, page, pageSize, groupBy, highlight } = report

  /** Every change goes through here, so the URL always matches the report on screen. */
  function update(patch: Partial<ReportState>) {
    const next = { ...report, ...patch }
    setReport(next)
    const { pathname, hash } = window.location
    window.history.replaceState(null, '', `${pathname}${serializeReportState(next, months)}${hash}`)
  }

  // Row-level permissions: rows outside the role's regions never reach the rest of the page.
  const scope = regionScope(role)
  const scopedRows = useMemo(() => rows.filter((r) => scope.includes(r.region)), [rows, scope])
  const branchTotal = useMemo(() => new Set(scopedRows.map((r) => r.branchId)).size, [scopedRows])

  const canSeeRevenue = can(role, 'view-revenue')
  const activeMetric: Metric = canSeeRevenue ? metric : 'units'

  // Typing in the search box stays responsive while the heavier recompute catches up.
  const deferredSearch = useDeferredValue(filters.search)
  const activeFilters = useMemo<Filters>(
    () => ({
      ...filters,
      search: deferredSearch,
      regions: scope.filter((r) => filters.regions.includes(r)),
    }),
    [filters, deferredSearch, scope],
  )

  const filtered = useMemo(() => filterRows(scopedRows, activeFilters), [scopedRows, activeFilters])
  const branchRows = useMemo(() => aggregateByBranch(filtered), [filtered])
  const total = useMemo(() => totalRow(branchRows), [branchRows])

  // KPI comparison: same filters over the same number of months just before the range.
  const prev = useMemo(
    () => previousPeriod(months, filters.from, filters.to),
    [months, filters.from, filters.to],
  )
  const prevTotal = useMemo(
    () =>
      prev === null
        ? null
        : totalRow(
            aggregateByBranch(
              filterRows(scopedRows, { ...activeFilters, from: prev.from, to: prev.to }),
            ),
          ),
    [scopedRows, activeFilters, prev],
  )
  const prevLabel =
    prev === null ? '' : prev.length === 1 ? 'previous month' : `previous ${prev.length} months`
  const change = (
    key: 'revenue' | 'units' | 'onTimeRate' | 'returnRate',
    kind: 'amount' | 'rate',
  ) =>
    prevTotal === null || prevTotal.units === 0
      ? undefined
      : (describeChange(total[key], prevTotal[key], kind, prevLabel) ?? undefined)

  const allowedColumns = COLUMNS.filter((c) => c.requires === undefined || can(role, c.requires))
  const columns = allowedColumns.filter((c) => !hidden.includes(c.key))

  // If the sorted column disappears (role change or hidden), fall back rather than sort by something unseen.
  const { key: activeSortKey, dir: activeSortDir } = resolveSort(
    columns.map((c) => c.key),
    sortKey,
    sortDir,
  )

  const sorted = useMemo(
    () => sortBranchRows(branchRows, activeSortKey, activeSortDir),
    [branchRows, activeSortKey, activeSortDir],
  )

  // Grouped tables show every row: a control break split across pages is hard to follow.
  const groups = useMemo(
    () => (groupBy === 'region' ? groupByRegion(sorted, scope) : null),
    [groupBy, sorted, scope],
  )
  const perPage = pageSize === 'all' || groups !== null ? Math.max(1, sorted.length) : pageSize
  const pageCount = Math.max(1, Math.ceil(sorted.length / perPage))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = sorted.slice(safePage * perPage, (safePage + 1) * perPage)

  const chartMonths = useMemo(
    () => monthsInRange(months, filters.from, filters.to),
    [months, filters.from, filters.to],
  )
  const series = useMemo(
    () => monthlyByRegion(filtered, chartMonths, activeFilters.regions, activeMetric),
    [filtered, chartMonths, activeFilters.regions, activeMetric],
  )
  const events = chartEvents(dataSource.events, companyEvents.events).filter(
    (e) =>
      (e.region === undefined || activeFilters.regions.includes(e.region)) &&
      (e.category === undefined || activeFilters.categories.includes(e.category)),
  )
  const topBranches = useMemo(
    () => [...branchRows].sort((a, b) => b[activeMetric] - a[activeMetric]).slice(0, TOP_BRANCHES),
    [branchRows, activeMetric],
  )

  const activeView = views.find((v) => v.id === activeViewId) ?? null
  const viewChanged =
    activeView !== null && !sameView(viewStateOfSaved(activeView), viewStateOf(report))

  // Only show detail for a branch that's still in view (filters or role scope can remove it).
  const detailId = report.branch
  const detailRow = detailId === null ? undefined : branchRows.find((b) => b.branchId === detailId)
  const detail = useMemo(
    () => (detailRow === undefined ? null : branchDetail(filtered, detailRow.branchId)),
    [filtered, detailRow],
  )

  // A rule on revenue is ignored for roles that can't see revenue, so a link can't reveal it.
  const ruleMetrics = RULE_METRICS.filter((m) => m !== 'revenue' || canSeeRevenue)
  const activeRule = highlight !== null && ruleMetrics.includes(highlight.metric) ? highlight : null
  const isFlagged = (row: BranchRow) => activeRule !== null && matchesRule(row, activeRule)
  const flaggedCount = activeRule === null ? 0 : sorted.filter(isFlagged).length

  const kpis: Kpi[] = [
    ...(canSeeRevenue
      ? [
          {
            label: 'Revenue',
            value: formatCurrencyCompact(total.revenue),
            change: change('revenue', 'amount'),
          },
        ]
      : []),
    { label: 'Units', value: formatCompact(total.units), change: change('units', 'amount') },
    {
      label: 'On-time delivery',
      value: formatPercent(total.onTimeRate),
      change: change('onTimeRate', 'rate'),
    },
    {
      label: 'Return rate',
      value: formatPercent(total.returnRate),
      change: change('returnRate', 'rate'),
    },
    { label: 'Branches in view', value: String(branchRows.length) },
  ]

  function setLive(on: boolean) {
    if (on) persistLive(role)
    else clearLive()
    setSession({ mode: on ? 'live' : 'demo', role, fixed: false })
  }

  function updateFilters(next: Filters) {
    update({ filters: next, page: 0 })
  }

  function resetFilters() {
    updateFilters(defaultReportState(months).filters)
  }

  function handleSort(key: ColumnKey) {
    if (key === activeSortKey) {
      update({ sortKey: key, sortDir: activeSortDir === 'asc' ? 'desc' : 'asc', page: 0 })
    } else {
      update({
        sortKey: key,
        sortDir: key === 'branch' || key === 'region' ? 'asc' : 'desc',
        page: 0,
      })
    }
  }

  function toggleColumn(key: ColumnKey) {
    update({ hidden: hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key] })
  }

  function applyView(view: SavedView) {
    update({ ...viewStateOfSaved(view), page: 0 })
    setActiveViewId(view.id)
  }

  function saveView(name: string) {
    const view = toSavedView(newId(), name, viewStateOf(report))
    add(view)
    setActiveViewId(view.id)
  }

  function exportCsv() {
    const header = columns.map((c) => c.label)
    const line = (r: BranchRow, label?: string) =>
      columns.map((c) => (c.key === 'branch' && label !== undefined ? label : c.csv(r)))
    const body =
      groups === null
        ? sorted.map((r) => line(r))
        : groups.flatMap((g) => [
            ...g.rows.map((r) => line(r)),
            line(g.subtotal, `${g.region} subtotal`),
          ])
    downloadCsv('branch-report.csv', toCsv(header, body))
  }

  const isEmpty = branchRows.length === 0
  const defaults = defaultReportState(months).filters
  const changedFilters = [
    filters.search.trim() !== '',
    filters.from !== defaults.from || filters.to !== defaults.to,
    activeFilters.regions.length < scope.length,
    filters.categories.length < defaults.categories.length,
  ].filter(Boolean).length
  const measureLabel = activeMetric === 'revenue' ? 'revenue' : 'units'

  return (
    <div className="shell">
      {tab === 'report' && (
        <a className="skip-link" href="#table-heading">
          Skip to branch table
        </a>
      )}
      <header className="topbar">
        <div className="topbar-row">
          <span className="brand">Branch Performance Explorer</span>
          <nav aria-label="Pages">
            <ul className="tabs">
              <li>
                <a href="#report" aria-current={tab === 'report' ? 'page' : undefined}>
                  Report
                </a>
              </li>
              <li>
                <a href="#settings" aria-current={tab === 'settings' ? 'page' : undefined}>
                  Settings
                </a>
              </li>
            </ul>
          </nav>
        </div>
        {dataSource.isSynthetic && !isLive && (
          <p className="data-note">
            Placeholder data: invented branches and figures, generated in your browser. None of it
            is real. Viewing as <strong>{ROLE_LABELS[role]}</strong>.
            {tab === 'report' && (
              <>
                {' '}
                <a href="#settings">Change role</a>
              </>
            )}
          </p>
        )}
      </header>

      {tab === 'settings' ? (
        <main className="shell-main">
          <SettingsPage
            session={session}
            theme={theme}
            onRoleChange={(r) => setSession({ mode: 'demo', role: r, fixed: false })}
            onLiveChange={setLive}
            onThemeChange={setTheme}
            headingRef={pageHeadingRef}
          />
        </main>
      ) : (
        <main className="shell-main">
          <div className="masthead">
            <div>
              <h1 ref={pageHeadingRef} tabIndex={-1}>
                Branch performance
              </h1>
              <p className="lede">
                {monthLabel(filters.from, 'long')} to {monthLabel(filters.to, 'long')}, across{' '}
                {branchRows.length} of {branchTotal} branches.
              </p>
            </div>
            {/* Only on paper: what the screen shows in the filter controls, which don't print. */}
            <p className="print-only print-summary">
              Regions: {activeFilters.regions.join(', ') || 'none'}. Categories:{' '}
              {filters.categories.join(', ') || 'none'}.
              {filters.search.trim() !== '' && ` Branch name contains "${filters.search.trim()}".`}{' '}
              Viewing as {ROLE_LABELS[role]}. Opened {openedOn}.
            </p>
          </div>
          {/* On a phone the filters fold away so the numbers come first; on wider screens this button is hidden. */}
          <button
            type="button"
            className="btn-quiet controls-toggle"
            aria-expanded={controlsOpen}
            aria-controls="report-controls"
            onClick={() => setControlsOpen((o) => !o)}
          >
            {controlsOpen ? 'Hide filters and saved views' : 'Show filters and saved views'}
            {changedFilters > 0 && (
              <span className="muted">
                {' '}
                ({changedFilters} {changedFilters === 1 ? 'filter' : 'filters'} on)
              </span>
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
            <SavedViews
              views={views}
              defaultId={defaultId}
              activeId={activeView?.id ?? null}
              changed={viewChanged}
              canSave={can(role, 'save-view')}
              canDelete={can(role, 'delete-view')}
              onApply={applyView}
              onSave={saveView}
              onUpdate={(view) => replace(toSavedView(view.id, view.name, viewStateOf(report)))}
              onRename={(view, name) => replace({ ...view, name })}
              onSetDefault={setDefault}
              onDelete={(view) => remove(view.id)}
            />
          </div>

          <KpiRow items={kpis} />

          {isEmpty ? (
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
                              onChange={() => update({ metric: m })}
                            />
                            <span>{m === 'revenue' ? 'Revenue' : 'Units'}</span>
                          </label>
                        ))}
                      </fieldset>
                    )}
                  </div>
                  <RegionLineChart
                    months={chartMonths}
                    series={series}
                    metric={activeMetric}
                    events={events}
                  />
                  {can(role, 'annotate-chart') && (
                    <EventEditor
                      events={companyEvents.events}
                      months={months}
                      inRange={chartMonths}
                      onAdd={(month, label) => companyEvents.add({ id: newId(), month, label })}
                      onRemove={(e) => companyEvents.remove(e.id)}
                    />
                  )}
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
                  <h2 id="table-heading" tabIndex={-1}>
                    All branches
                  </h2>
                  <div className="toolbar">
                    <button
                      type="button"
                      className="btn-quiet"
                      aria-pressed={groupBy === 'region'}
                      onClick={() =>
                        update({ groupBy: groupBy === 'region' ? 'none' : 'region', page: 0 })
                      }
                    >
                      Group by region
                    </button>
                    <ColumnPicker
                      columns={allowedColumns}
                      hidden={hidden}
                      onToggle={toggleColumn}
                    />
                    {can(role, 'export-csv') && (
                      <button type="button" className="btn-quiet" onClick={exportCsv}>
                        Export CSV
                      </button>
                    )}
                    {/* The browser's print dialog also offers Save as PDF; print styles do the layout. */}
                    <button type="button" className="btn-quiet" onClick={() => window.print()}>
                      Print or save PDF
                    </button>
                  </div>
                </div>
                {(can(role, 'flag-rows') || activeRule !== null) && (
                  <HighlightControl
                    rule={activeRule}
                    metrics={ruleMetrics}
                    flaggedCount={flaggedCount}
                    readOnly={!can(role, 'flag-rows')}
                    onChange={(rule) => update({ highlight: rule })}
                  />
                )}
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
                  pageSize={pageSize}
                  rowCount={sorted.length}
                  onPage={(p) => update({ page: p })}
                  onPageSize={(size: PageSize) => update({ pageSize: size, page: 0 })}
                  onOpenBranch={(id) => update({ branch: id })}
                  groups={groups}
                  isFlagged={isFlagged}
                />
              </section>

              {detailRow !== undefined && detail !== null && (
                <BranchDetail
                  branch={detailRow.branch}
                  region={detailRow.region}
                  months={detail.months}
                  categories={detail.categories}
                  showRevenue={canSeeRevenue}
                  metric={activeMetric}
                  onClose={() => {
                    update({ branch: null })
                    document.getElementById('table-heading')?.focus()
                  }}
                />
              )}
            </>
          )}
        </main>
      )}

      {/* Live pages drop the demo banner but never pass invented figures off as real. */}
      {dataSource.isSynthetic && isLive && (
        <footer className="site-footer">
          <p>Sample data: invented branches and figures.</p>
        </footer>
      )}
    </div>
  )
}
