import type { ColumnKey, Filters, SortDir } from './query.ts'
import { parseRule, serializeRule } from './highlight.ts'
import { PAGE_SIZES, type GroupBy, type PageSize, type ViewState } from './reportState.ts'
import { readStored, writeStored } from './storage.ts'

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

/** Accepts only well-formed views, so a hand-edited store can't break the page. */
export function parseViews(raw: string | null): SavedView[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(looksLikeView) : []
  } catch {
    return []
  }
}

export const loadViews = (): SavedView[] => parseViews(readStored(STORAGE_KEY))

export function persistViews(views: readonly SavedView[]): void {
  writeStored(STORAGE_KEY, JSON.stringify(views))
}

export const loadDefaultViewId = (): string | null => readStored(DEFAULT_KEY)

/** Losing the default only means the plain report opens first. */
export function persistDefaultViewId(id: string | null): void {
  writeStored(DEFAULT_KEY, id)
}
