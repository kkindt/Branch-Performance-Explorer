import { useDeferredValue, useMemo } from 'react'
import type { Row } from '../data/types.ts'
import { COLUMNS } from '../lib/columns.ts'
import { ruleInEffect, ruleMetricsFor, matchesRule } from '../lib/highlight.ts'
import { buildKpis } from '../lib/kpis.ts'
import { paginate } from '../lib/pagination.ts'
import { can, regionScope, type Role } from '../lib/permissions.ts'
import {
  aggregateByBranch,
  branchDetail,
  filterRows,
  groupByRegion,
  monthlyByRegion,
  monthsInRange,
  previousPeriod,
  resolveSort,
  sortBranchRows,
  totalRow,
  type BranchRow,
  type Filters,
  type Metric,
} from '../lib/query.ts'
import type { ReportState } from '../lib/reportState.ts'

const TOP_BRANCHES = 8

/**
 * Everything the report page shows, derived from the rows, the report state and the role.
 * Nothing here is stored: it's recomputed from those three, so it can't drift out of step.
 * The order follows the data: role scope, filters, branch rows, then each view of them.
 */
export function useReportData(
  rows: readonly Row[],
  months: readonly string[],
  report: ReportState,
  role: Role,
) {
  const { filters, sortKey, sortDir, hidden, metric, page, pageSize, groupBy, highlight } = report

  // Row-level permissions: rows outside the role's regions never reach the rest of the page.
  const scope = regionScope(role)
  const scopedRows = useMemo(() => rows.filter((r) => scope.includes(r.region)), [rows, scope])
  const branchTotal = useMemo(() => new Set(scopedRows.map((r) => r.branchId)).size, [scopedRows])

  // Column-level permissions: a role without revenue gets units everywhere instead.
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
  const kpis = buildKpis({
    total,
    previous: prevTotal,
    previousMonths: prev?.length ?? 0,
    branchCount: branchRows.length,
    showRevenue: canSeeRevenue,
  })

  // Table: allowed columns, minus hidden ones, sorted, then grouped or paged.
  const allowedColumns = COLUMNS.filter((c) => c.requires === undefined || can(role, c.requires))
  const columns = allowedColumns.filter((c) => !hidden.includes(c.key))
  // If the sorted column disappears (role change or hidden), fall back rather than sort by something unseen.
  const sort = resolveSort(
    columns.map((c) => c.key),
    sortKey,
    sortDir,
  )
  const sorted = useMemo(
    () => sortBranchRows(branchRows, sort.key, sort.dir),
    [branchRows, sort.key, sort.dir],
  )
  const groups = useMemo(
    () => (groupBy === 'region' ? groupByRegion(sorted, scope) : null),
    [groupBy, sorted, scope],
  )
  const pageSlice = paginate(sorted, page, pageSize, groups !== null)

  // Highlight rule: ignored when it tests a metric the role can't see.
  const ruleMetrics = ruleMetricsFor(canSeeRevenue)
  const activeRule = ruleInEffect(highlight, ruleMetrics)
  const isFlagged = (row: BranchRow) => activeRule !== null && matchesRule(row, activeRule)
  const flaggedCount = activeRule === null ? 0 : sorted.filter(isFlagged).length

  // Charts.
  const chartMonths = useMemo(
    () => monthsInRange(months, filters.from, filters.to),
    [months, filters.from, filters.to],
  )
  const series = useMemo(
    () => monthlyByRegion(filtered, chartMonths, activeFilters.regions, activeMetric),
    [filtered, chartMonths, activeFilters.regions, activeMetric],
  )
  const topBranches = useMemo(
    () => [...branchRows].sort((a, b) => b[activeMetric] - a[activeMetric]).slice(0, TOP_BRANCHES),
    [branchRows, activeMetric],
  )

  // Drill-down: only for a branch that's still in view (filters or role scope can remove it).
  const detailRow =
    report.branch === null ? undefined : branchRows.find((b) => b.branchId === report.branch)
  const detailSlices = useMemo(
    () => (detailRow === undefined ? null : branchDetail(filtered, detailRow.branchId)),
    [filtered, detailRow],
  )
  const detail =
    detailRow === undefined || detailSlices === null ? null : { row: detailRow, ...detailSlices }

  return {
    scope,
    branchTotal,
    canSeeRevenue,
    activeMetric,
    activeFilters,
    branchRows,
    total,
    kpis,
    allowedColumns,
    columns,
    sort,
    sorted,
    groups,
    pageSlice,
    ruleMetrics,
    activeRule,
    isFlagged,
    flaggedCount,
    chartMonths,
    series,
    topBranches,
    detail,
  }
}

export type ReportData = ReturnType<typeof useReportData>
