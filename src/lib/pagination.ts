import type { PageSize } from './reportState.ts'

export interface PageSlice<T> {
  rows: T[]
  /** Zero-based, clamped to the pages that exist. */
  page: number
  pageCount: number
  /** One-based positions of the first and last row shown, for "Showing 9–16 of 40". */
  first: number
  last: number
}

/**
 * The rows on one page. `'all'` shows every row on one page, and so does a grouped table:
 * a control break split across pages is hard to follow. A page past the end (after a
 * filter shrinks the list) shows the last page instead.
 */
export function paginate<T>(
  rows: readonly T[],
  page: number,
  pageSize: PageSize,
  grouped = false,
): PageSlice<T> {
  const perPage = pageSize === 'all' || grouped ? Math.max(1, rows.length) : pageSize
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage))
  const safePage = Math.min(page, pageCount - 1)
  return {
    rows: rows.slice(safePage * perPage, (safePage + 1) * perPage),
    page: safePage,
    pageCount,
    first: rows.length === 0 ? 0 : safePage * perPage + 1,
    last: Math.min(rows.length, (safePage + 1) * perPage),
  }
}
