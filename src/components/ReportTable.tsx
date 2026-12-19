import { useId } from 'react'
import type { Column } from '../lib/columns.ts'
import type { BranchRow, ColumnKey, RegionGroup, SortDir } from '../lib/query.ts'
import { countOf } from '../lib/format.ts'
import type { PageSlice } from '../lib/pagination.ts'
import { PAGE_SIZES, type PageSize } from '../lib/reportState.ts'

interface Props {
  caption: string
  columns: readonly Column[]
  /** The rows on this page, with its position (see `paginate`). */
  slice: PageSlice<BranchRow>
  total: BranchRow
  totalLabel: string
  sortKey: ColumnKey
  sortDir: SortDir
  onSort(key: ColumnKey): void
  pageSize: PageSize
  /** Rows across every page. */
  rowCount: number
  onPage(page: number): void
  onPageSize(size: PageSize): void
  /** Opens the drill-down for a branch. */
  onOpenBranch?(branchId: string): void
  /** When set, rows render as one body per region with a subtotal, and pagination is off. */
  groups?: readonly RegionGroup[] | null
  /** Rows the highlight rule flags; marked with an icon and text, not only color. */
  isFlagged?(row: BranchRow): boolean
}

export function ReportTable({
  caption,
  columns,
  slice,
  total,
  totalLabel,
  sortKey,
  sortDir,
  onSort,
  pageSize,
  rowCount,
  onPage,
  onPageSize,
  onOpenBranch,
  groups = null,
  isFlagged = () => false,
}: Props) {
  const branchRowEl = (row: BranchRow) => (
    <tr key={row.branchId} className={isFlagged(row) ? 'flagged' : undefined}>
      {columns.map((c) =>
        c.key === 'branch' ? (
          <th key={c.key} scope="row">
            {onOpenBranch ? (
              <button
                type="button"
                className="link-button"
                onClick={() => onOpenBranch(row.branchId)}
                aria-label={`${row.branch}: show detail`}
              >
                {c.render(row)}
              </button>
            ) : (
              c.render(row)
            )}
            {isFlagged(row) && (
              <span className="flag">
                <span aria-hidden="true">⚑ </span>Flagged
              </span>
            )}
          </th>
        ) : (
          <td key={c.key} className={c.numeric ? 'num' : undefined}>
            {c.render(row)}
          </td>
        ),
      )}
    </tr>
  )
  // Subtotal and total lines: a row header plus numbers only.
  const summaryRowEl = (row: BranchRow, label: string, className?: string) => (
    <tr className={className}>
      {columns.map((c) =>
        c.key === 'branch' ? (
          <th key={c.key} scope="row">
            {label}
          </th>
        ) : c.numeric ? (
          <td key={c.key} className="num">
            {c.render(row)}
          </td>
        ) : (
          <td key={c.key} />
        ),
      )}
    </tr>
  )

  const sizeId = useId()
  const { page, pageCount, first, last } = slice

  return (
    <>
      <div className="table-scroll" role="region" aria-label="Branch report table" tabIndex={0}>
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = c.key === sortKey
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className={c.numeric ? 'num' : undefined}
                    aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button type="button" className="sort" onClick={() => onSort(c.key)}>
                      {c.label}
                      <span className="sort-ind" aria-hidden="true">
                        {active ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                      </span>
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          {groups === null ? (
            <tbody>{slice.rows.map(branchRowEl)}</tbody>
          ) : (
            groups.map((g) => (
              <tbody key={g.region} className="group">
                <tr className="group-head">
                  <th scope="rowgroup" colSpan={columns.length}>
                    {g.region} ({countOf(g.rows.length, 'branch', 'branches')})
                  </th>
                </tr>
                {g.rows.map(branchRowEl)}
                {summaryRowEl(g.subtotal, `${g.region} subtotal`, 'subtotal')}
              </tbody>
            ))
          )}
          <tfoot>{summaryRowEl(total, totalLabel)}</tfoot>
        </table>
      </div>

      <nav className="pager" aria-label="Table pages">
        <p role="status">
          {groups === null
            ? `Showing ${first}–${last} of ${rowCount} branches`
            : `Showing all ${rowCount} branches, grouped by region`}
        </p>
        <div className="pager-buttons">
          {groups === null && <label htmlFor={sizeId}>Rows per page</label>}
          {groups === null && (
            <select
              id={sizeId}
              value={String(pageSize)}
              onChange={(e) => {
                const next = PAGE_SIZES.find((s) => String(s) === e.target.value)
                if (next !== undefined) onPageSize(next)
              }}
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={String(s)}>
                  {s === 'all' ? 'All' : s}
                </option>
              ))}
            </select>
          )}
          {groups === null && pageCount > 1 && (
            <div className="pager-nav">
              <button
                type="button"
                className="btn-quiet"
                disabled={page === 0}
                onClick={() => onPage(page - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-quiet"
                disabled={page >= pageCount - 1}
                onClick={() => onPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </nav>
    </>
  )
}
