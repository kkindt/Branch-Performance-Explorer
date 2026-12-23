import { CATEGORIES, REGIONS, type Category, type Region } from '../data/types.ts'
import { COLUMN_KEYS, type ColumnKey, type Filters, type Metric, type SortDir } from './query.ts'
import { parseRule, serializeRule, type HighlightRule } from './highlight.ts'

export const PAGE_SIZES = [8, 25, 'all'] as const
export type PageSize = (typeof PAGE_SIZES)[number]
export type GroupBy = 'none' | 'region'

/** The part of the report a saved view remembers. */
export interface ViewState {
  filters: Filters
  sortKey: ColumnKey
  sortDir: SortDir
  hidden: ColumnKey[]
  pageSize: PageSize
  /** Control break in the table. Grouped tables show every row (no pagination). */
  groupBy: GroupBy
  /** Rows matching this rule are flagged in the table. */
  highlight: HighlightRule | null
}

/** Everything the URL carries. The role is left out on purpose: a link can't grant access. */
export interface ReportState extends ViewState {
  metric: Metric
  /** Zero-based. */
  page: number
  /** Branch id open in the drill-down, or null. Unknown ids are ignored by the page. */
  branch: string | null
}

/** The report opens on the last 12 months, so the KPIs have a full earlier period to compare with. */
const DEFAULT_MONTHS = 12

export function defaultReportState(months: readonly string[]): ReportState {
  return {
    filters: {
      search: '',
      regions: [...REGIONS],
      categories: [...CATEGORIES],
      from: months[Math.max(0, months.length - DEFAULT_MONTHS)],
      to: months[months.length - 1],
    },
    sortKey: 'revenue',
    sortDir: 'desc',
    hidden: [],
    pageSize: 8,
    groupBy: 'none',
    highlight: null,
    metric: 'revenue',
    page: 0,
    branch: null,
  }
}

/** Keep only known values, in their standard order, so equal selections compare equal. */
function pick<T extends string>(all: readonly T[], chosen: readonly string[]): T[] {
  return all.filter((x) => chosen.includes(x))
}

function list(value: string | null): string[] | null {
  if (value === null) return null
  return value === '' ? [] : value.split(',')
}

/**
 * Read report state from a query string. Anything missing or invalid falls back to the
 * default, so a hand-edited or outdated link still opens a working report.
 */
export function parseReportState(search: string, months: readonly string[]): ReportState {
  const d = defaultReportState(months)
  const p = new URLSearchParams(search)

  const month = (key: string, fallback: string) => {
    const v = p.get(key)
    return v !== null && months.includes(v) ? v : fallback
  }
  let from = month('from', d.filters.from)
  let to = month('to', d.filters.to)
  if (from > to) [from, to] = [to, from]

  const regions = list(p.get('region'))
  const categories = list(p.get('cat'))
  const hidden = list(p.get('hide'))

  const sort = p.get('sort')
  const dir = p.get('dir')
  const rows = p.get('rows')
  const pageSize = PAGE_SIZES.find((s) => String(s) === rows) ?? d.pageSize
  const page = Number(p.get('page'))
  const measure = p.get('measure')

  return {
    filters: {
      search: p.get('q') ?? '',
      regions: regions ? pick<Region>(REGIONS, regions) : d.filters.regions,
      categories: categories ? pick<Category>(CATEGORIES, categories) : d.filters.categories,
      from,
      to,
    },
    sortKey: COLUMN_KEYS.find((k) => k === sort) ?? d.sortKey,
    sortDir: dir === 'asc' || dir === 'desc' ? dir : d.sortDir,
    // The branch column is the row header and can't be hidden.
    hidden: hidden ? pick(COLUMN_KEYS, hidden).filter((k) => k !== 'branch') : d.hidden,
    pageSize,
    groupBy: p.get('group') === 'region' ? 'region' : 'none',
    highlight: parseRule(p.get('flag')),
    metric: measure === 'units' || measure === 'revenue' ? measure : d.metric,
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
    branch: p.get('branch') || null,
  }
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i])

/** Write only what differs from the default, so the plain report keeps a clean URL. */
export function serializeReportState(state: ReportState, months: readonly string[]): string {
  const d = defaultReportState(months)
  const p = new URLSearchParams()
  const f = state.filters
  const regions = pick(REGIONS, f.regions)
  const categories = pick(CATEGORIES, f.categories)
  const hidden = pick(COLUMN_KEYS, state.hidden)

  if (f.search !== '') p.set('q', f.search)
  if (f.from !== d.filters.from) p.set('from', f.from)
  if (f.to !== d.filters.to) p.set('to', f.to)
  if (!sameList(regions, d.filters.regions)) p.set('region', regions.join(','))
  if (!sameList(categories, d.filters.categories)) p.set('cat', categories.join(','))
  if (state.sortKey !== d.sortKey || state.sortDir !== d.sortDir) {
    p.set('sort', state.sortKey)
    p.set('dir', state.sortDir)
  }
  if (hidden.length > 0) p.set('hide', hidden.join(','))
  if (state.pageSize !== d.pageSize) p.set('rows', String(state.pageSize))
  if (state.page > 0) p.set('page', String(state.page + 1))
  if (state.groupBy !== d.groupBy) p.set('group', state.groupBy)
  if (state.highlight !== null) p.set('flag', serializeRule(state.highlight))
  if (state.metric !== d.metric) p.set('measure', state.metric)
  if (state.branch !== null) p.set('branch', state.branch)

  const query = p.toString()
  return query === '' ? '' : `?${query}`
}

/**
 * How many filter groups differ from the default (search, dates, regions, categories), for
 * the folded filters button on phones. Regions count against what the role may see.
 */
export function changedFilterCount(
  filters: Filters,
  months: readonly string[],
  scope: readonly Region[],
): number {
  const d = defaultReportState(months).filters
  return [
    filters.search.trim() !== '',
    filters.from !== d.from || filters.to !== d.to,
    scope.some((r) => !filters.regions.includes(r)),
    filters.categories.length < d.categories.length,
  ].filter(Boolean).length
}

export function viewStateOf(state: ReportState): ViewState {
  const { filters, sortKey, sortDir, hidden, pageSize, groupBy, highlight } = state
  return { filters, sortKey, sortDir, hidden, pageSize, groupBy, highlight }
}

/** True when two views would show the same report. Order of selections doesn't matter. */
export function sameView(a: ViewState, b: ViewState): boolean {
  return (
    a.filters.search === b.filters.search &&
    a.filters.from === b.filters.from &&
    a.filters.to === b.filters.to &&
    sameList(pick(REGIONS, a.filters.regions), pick(REGIONS, b.filters.regions)) &&
    sameList(pick(CATEGORIES, a.filters.categories), pick(CATEGORIES, b.filters.categories)) &&
    a.sortKey === b.sortKey &&
    a.sortDir === b.sortDir &&
    sameList(pick(COLUMN_KEYS, a.hidden), pick(COLUMN_KEYS, b.hidden)) &&
    a.pageSize === b.pageSize &&
    a.groupBy === b.groupBy &&
    (a.highlight === null || b.highlight === null
      ? a.highlight === b.highlight
      : serializeRule(a.highlight) === serializeRule(b.highlight))
  )
}
