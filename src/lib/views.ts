import type { ColumnKey, Filters, SortDir } from './query.ts'

export interface SavedView {
  id: string
  name: string
  filters: Filters
  sortKey: ColumnKey
  sortDir: SortDir
  hiddenColumns: ColumnKey[]
}

const STORAGE_KEY = 'report-explorer:views:v1'

function looksLikeView(value: unknown): value is SavedView {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.filters === 'object' &&
    v.filters !== null &&
    Array.isArray(v.hiddenColumns)
  )
}

/** Storage can be blocked or full, so every access is guarded. */
export function loadViews(): SavedView[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(looksLikeView) : []
  } catch {
    return []
  }
}

export function persistViews(views: readonly SavedView[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(views))
  } catch {
    // Saved views are a convenience; the report still works without them.
  }
}
