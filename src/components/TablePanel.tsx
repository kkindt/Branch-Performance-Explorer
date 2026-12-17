import type { ReportData } from '../hooks/useReportData.ts'
import type { HighlightRule } from '../lib/highlight.ts'
import { monthLabel } from '../lib/format.ts'
import type { ColumnKey, Filters } from '../lib/query.ts'
import type { GroupBy, PageSize } from '../lib/reportState.ts'
import { ColumnPicker } from './ColumnPicker.tsx'
import { HighlightControl } from './HighlightControl.tsx'
import { ReportTable } from './ReportTable.tsx'

interface Props {
  data: ReportData
  filters: Filters
  hidden: readonly ColumnKey[]
  groupBy: GroupBy
  pageSize: PageSize
  canExport: boolean
  canFlag: boolean
  onSort(key: ColumnKey): void
  onToggleColumn(key: ColumnKey): void
  onToggleGroup(): void
  onExport(): void
  onHighlight(rule: HighlightRule | null): void
  onPage(page: number): void
  onPageSize(size: PageSize): void
  onOpenBranch(branchId: string): void
}

/** "All branches": the toolbar, the highlight rule, and the table with its pager. */
export function TablePanel({
  data,
  filters,
  hidden,
  groupBy,
  pageSize,
  canExport,
  canFlag,
  onSort,
  onToggleColumn,
  onToggleGroup,
  onExport,
  onHighlight,
  onPage,
  onPageSize,
  onOpenBranch,
}: Props) {
  const { columns, sort } = data
  const sortLabel = columns.find((c) => c.key === sort.key)?.label ?? 'branch'
  const caption =
    `Branch performance from ${monthLabel(filters.from, 'long')} to ${monthLabel(filters.to, 'long')}, ` +
    `sorted by ${sortLabel}, ${sort.dir === 'asc' ? 'ascending' : 'descending'}.`

  return (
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
            onClick={onToggleGroup}
          >
            Group by region
          </button>
          <ColumnPicker columns={data.allowedColumns} hidden={hidden} onToggle={onToggleColumn} />
          {canExport && (
            <button type="button" className="btn-quiet" onClick={onExport}>
              Export CSV
            </button>
          )}
          {/* The browser's print dialog also offers Save as PDF; print styles do the layout. */}
          <button type="button" className="btn-quiet" onClick={() => window.print()}>
            Print or save PDF
          </button>
        </div>
      </div>
      {/* Roles that can't flag still see the result of a rule that came with a link or view. */}
      {(canFlag || data.activeRule !== null) && (
        <HighlightControl
          rule={data.activeRule}
          metrics={data.ruleMetrics}
          flaggedCount={data.flaggedCount}
          readOnly={!canFlag}
          onChange={onHighlight}
        />
      )}
      <ReportTable
        caption={caption}
        columns={columns}
        slice={data.pageSlice}
        total={data.total}
        totalLabel={`All ${data.branchRows.length} branches`}
        sortKey={sort.key}
        sortDir={sort.dir}
        onSort={onSort}
        pageSize={pageSize}
        rowCount={data.sorted.length}
        onPage={onPage}
        onPageSize={onPageSize}
        onOpenBranch={onOpenBranch}
        groups={data.groups}
        isFlagged={data.isFlagged}
      />
    </section>
  )
}
