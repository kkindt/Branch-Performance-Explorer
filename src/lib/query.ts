import type { Category, Region, Row } from '../data/types.ts'

export type Metric = 'revenue' | 'units'
export type SortDir = 'asc' | 'desc'
/** Table columns in their standard order. */
export const COLUMN_KEYS = [
  'branch',
  'region',
  'revenue',
  'units',
  'revenuePerUnit',
  'onTimeRate',
  'returnRate',
] as const
export type ColumnKey = (typeof COLUMN_KEYS)[number]

export interface Filters {
  search: string
  regions: Region[]
  categories: Category[]
  /** Inclusive, YYYY-MM. */
  from: string
  to: string
}

/** One line of the report: a branch summed over the filtered months. */
export interface BranchRow {
  branchId: string
  branch: string
  region: Region
  revenue: number
  units: number
  revenuePerUnit: number
  onTimeRate: number
  returnRate: number
}

export interface RegionSeries {
  region: Region
  values: number[]
  /** Shown instead of the region name (a single branch keeps its region's color). */
  name?: string
}

export function filterRows(rows: readonly Row[], f: Filters): Row[] {
  const needle = f.search.trim().toLowerCase()
  return rows.filter(
    (r) =>
      r.month >= f.from &&
      r.month <= f.to &&
      f.regions.includes(r.region) &&
      f.categories.includes(r.category) &&
      (needle === '' || r.branch.toLowerCase().includes(needle)),
  )
}

/** Running sums for one line; rates are carried as unit-weighted sums until `finish`. */
interface Accum {
  branchId: string
  branch: string
  region: Region
  revenue: number
  units: number
  onTimeWeighted: number
  returnWeighted: number
}

function emptyAccum(branchId: string, branch: string, region: Region): Accum {
  return { branchId, branch, region, revenue: 0, units: 0, onTimeWeighted: 0, returnWeighted: 0 }
}

/** Adds a month row or a whole branch row; either way its rates count once per unit. */
function addTo(a: Accum, r: Pick<Row, 'revenue' | 'units' | 'onTimeRate' | 'returnRate'>): void {
  a.revenue += r.revenue
  a.units += r.units
  a.onTimeWeighted += r.onTimeRate * r.units
  a.returnWeighted += r.returnRate * r.units
}

function finish(a: Accum): BranchRow {
  return {
    branchId: a.branchId,
    branch: a.branch,
    region: a.region,
    revenue: a.revenue,
    units: a.units,
    revenuePerUnit: a.units > 0 ? a.revenue / a.units : 0,
    // Rates are weighted by units so a busy month counts for more than a quiet one.
    onTimeRate: a.units > 0 ? a.onTimeWeighted / a.units : 0,
    returnRate: a.units > 0 ? a.returnWeighted / a.units : 0,
  }
}

export function aggregateByBranch(rows: readonly Row[]): BranchRow[] {
  const byBranch = new Map<string, Accum>()
  for (const r of rows) {
    let a = byBranch.get(r.branchId)
    if (!a) {
      a = emptyAccum(r.branchId, r.branch, r.region)
      byBranch.set(r.branchId, a)
    }
    addTo(a, r)
  }
  return [...byBranch.values()].map(finish)
}

/** The "all branches" line: sums, with rates re-weighted by units. */
export function totalRow(rows: readonly BranchRow[]): BranchRow {
  const total = emptyAccum('all', 'All branches', 'North')
  for (const r of rows) addTo(total, r)
  return finish(total)
}

export function sortBranchRows(
  rows: readonly BranchRow[],
  key: ColumnKey,
  dir: SortDir,
): BranchRow[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const av = a[key]
    const bv = b[key]
    const primary =
      typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv))
    return primary !== 0 ? sign * primary : a.branch.localeCompare(b.branch)
  })
}

/**
 * The sort the table actually uses. If the requested column isn't visible (hidden, or the
 * role can't see it), fall back to units descending, or to branch A to Z if units is gone too.
 */
export function resolveSort(
  visible: readonly ColumnKey[],
  key: ColumnKey,
  dir: SortDir,
): { key: ColumnKey; dir: SortDir } {
  if (visible.includes(key)) return { key, dir }
  return visible.includes('units') ? { key: 'units', dir: 'desc' } : { key: 'branch', dir: 'asc' }
}

export function monthsInRange(allMonths: readonly string[], from: string, to: string): string[] {
  return allMonths.filter((m) => m >= from && m <= to)
}

export function monthlyByRegion(
  rows: readonly Row[],
  months: readonly string[],
  regions: readonly Region[],
  metric: Metric,
): RegionSeries[] {
  const monthIndex = new Map(months.map((m, i) => [m, i] as const))
  const series: RegionSeries[] = regions.map((region) => ({
    region,
    values: months.map(() => 0),
  }))
  const byRegion = new Map(series.map((s) => [s.region, s] as const))
  for (const r of rows) {
    const s = byRegion.get(r.region)
    const i = monthIndex.get(r.month)
    if (s && i !== undefined) s.values[i] += r[metric]
  }
  return series
}

/**
 * The same number of months immediately before [from, to], or null when the data
 * doesn't reach back that far (a partial period would make the comparison misleading).
 */
export function previousPeriod(
  allMonths: readonly string[],
  from: string,
  to: string,
): { from: string; to: string; length: number } | null {
  const start = allMonths.indexOf(from)
  const end = allMonths.indexOf(to)
  if (start < 0 || end < start) return null
  const length = end - start + 1
  const prevStart = start - length
  if (prevStart < 0) return null
  return { from: allMonths[prevStart], to: allMonths[start - 1], length }
}

/** Plain-words change against a previous value. Rates compare in percentage points. */
export function describeChange(
  current: number,
  previous: number,
  kind: 'amount' | 'rate',
  periodLabel: string,
): string | null {
  if (kind === 'rate') {
    const pts = (current - previous) * 100
    const rounded = Math.round(pts * 10) / 10
    if (rounded === 0) return `No change on ${periodLabel}`
    return `${rounded > 0 ? 'Up' : 'Down'} ${Math.abs(rounded).toFixed(1)} pts on ${periodLabel}`
  }
  if (previous === 0) return null
  const pct = Math.round(((current - previous) / previous) * 1000) / 10
  if (pct === 0) return `No change on ${periodLabel}`
  return `${pct > 0 ? 'Up' : 'Down'} ${Math.abs(pct).toFixed(1)}% on ${periodLabel}`
}

/** One slice of a single branch (a month or a category), with weighted rates. */
export interface BranchSlice {
  key: string
  revenue: number
  units: number
  revenuePerUnit: number
  onTimeRate: number
  returnRate: number
}

/**
 * Drill-down for one branch: its rows (already filtered) grouped by month and by category.
 * Months with no rows (e.g. before a branch opened) are left out rather than shown as zero.
 */
export function branchDetail(
  rows: readonly Row[],
  branchId: string,
): { months: BranchSlice[]; categories: BranchSlice[] } {
  const mine = rows.filter((r) => r.branchId === branchId)
  const groupBy = (keyOf: (r: Row) => string): BranchSlice[] =>
    aggregateByBranch(mine.map((r) => ({ ...r, branchId: keyOf(r) }))).map(
      ({ branchId: key, revenue, units, revenuePerUnit, onTimeRate, returnRate }) => ({
        key,
        revenue,
        units,
        revenuePerUnit,
        onTimeRate,
        returnRate,
      }),
    )
  return {
    months: groupBy((r) => r.month).sort((a, b) => a.key.localeCompare(b.key)),
    categories: groupBy((r) => r.category).sort((a, b) => b.units - a.units),
  }
}

/** Branch rows grouped by region (in REGIONS order), each with a re-weighted subtotal. */
export interface RegionGroup {
  region: Region
  rows: BranchRow[]
  subtotal: BranchRow
}

/**
 * Control break by region for the table. Keeps the incoming (sorted) order of branches
 * inside each group, and builds subtotals with `totalRow`, so rates are re-weighted by
 * units rather than averaged.
 */
export function groupByRegion(
  rows: readonly BranchRow[],
  regionOrder: readonly Region[],
): RegionGroup[] {
  return regionOrder
    .map((region) => {
      const inRegion = rows.filter((r) => r.region === region)
      const subtotal: BranchRow = {
        ...totalRow(inRegion),
        branchId: `subtotal-${region}`,
        branch: `${region} subtotal`,
        region,
      }
      return { region, rows: inRegion, subtotal }
    })
    .filter((g) => g.rows.length > 0)
}
