import type { ColumnKey, Filters, SortDir } from './query.ts'
import { parseRule, serializeRule } from './highlight.ts'
import { PAGE_SIZES, type GroupBy, type PageSize, type ViewState } from './reportState.ts'

export interface SavedView {
  id: string
  name: string
  filters: Filters
  sortKey: ColumnKey
  sortDir: SortDir
  hiddenColumns: ColumnKey[]
  /** Added after the first release, so older saved views may not have it. */
  pageSize?: PageSize
  /** Added later still; missing means not grouped. */
  groupBy?: GroupBy
  /** Highlight rule in its URL form, e.g. "onTimeRate:below:0.9". */
  highlight?: string
}

const STORAGE_KEY = 'report-explorer:views:v1'
const DEFAULT_KEY = 'report-explorer:default-view:v1'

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

export function viewStateOfSaved(view: SavedView): ViewState {
  return {
    filters: view.filters,
    sortKey: view.sortKey,
    sortDir: view.sortDir,
    hidden: view.hiddenColumns,
    pageSize: PAGE_SIZES.find((s) => s === view.pageSize) ?? 8,
    groupBy: view.groupBy === 'region' ? 'region' : 'none',
    highlight: parseRule(view.highlight ?? null),
  }
}

export function toSavedView(id: string, name: string, state: ViewState): SavedView {
  return {
    id,
    name,
    filters: state.filters,
    sortKey: state.sortKey,
    sortDir: state.sortDir,
    hiddenColumns: state.hidden,
    pageSize: state.pageSize,
    groupBy: state.groupBy,
    highlight: state.highlight === null ? undefined : serializeRule(state.highlight),
  }
}

/** Case and spacing don't make a new name: "Q3 review" and "q3  review" clash. */
export function nameTaken(views: readonly SavedView[], name: string, exceptId?: string): boolean {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
  return views.some((v) => v.id !== exceptId && norm(v.name) === norm(name))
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

export function loadDefaultViewId(): string | null {
  try {
    return localStorage.getItem(DEFAULT_KEY)
  } catch {
    return null
  }
}

export function persistDefaultViewId(id: string | null): void {
  try {
    if (id === null) localStorage.removeItem(DEFAULT_KEY)
    else localStorage.setItem(DEFAULT_KEY, id)
  } catch {
    // As above: losing the default only means the plain report opens first.
  }
}
