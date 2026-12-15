import { describe, expect, it } from 'vitest'
import { CATEGORIES, REGIONS, type Row } from '../data/types.ts'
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
} from './query.ts'

/** A fact row with sensible defaults, so each test only states what it cares about. */
function row(over: Partial<Row> = {}): Row {
  return {
    branchId: 'b1',
    branch: 'Harbor Point',
    region: 'North',
    category: 'Core',
    month: '2026-01',
    revenue: 1000,
    units: 100,
    onTimeRate: 0.9,
    returnRate: 0.05,
    ...over,
  }
}

function branchRow(over: Partial<BranchRow> = {}): BranchRow {
  return {
    branchId: 'b1',
    branch: 'Harbor Point',
    region: 'North',
    revenue: 1000,
    units: 100,
    revenuePerUnit: 10,
    onTimeRate: 0.9,
    returnRate: 0.05,
    ...over,
  }
}

const allFilters: Filters = {
  search: '',
  regions: [...REGIONS],
  categories: [...CATEGORIES],
  from: '2026-01',
  to: '2026-12',
}

describe('filterRows', () => {
  const rows = [
    row({ branchId: 'b1', branch: 'Harbor Point', region: 'North', month: '2026-01' }),
    row({ branchId: 'b2', branch: 'Sandhill', region: 'South', category: 'Bulk', month: '2026-03' }),
    row({ branchId: 'b3', branch: 'Riverbend', region: 'East', month: '2026-06' }),
  ]

  it('keeps every row when nothing is narrowed', () => {
    expect(filterRows(rows, allFilters)).toHaveLength(3)
  })

  it('treats the month range as inclusive at both ends', () => {
    const out = filterRows(rows, { ...allFilters, from: '2026-01', to: '2026-03' })
    expect(out.map((r) => r.branchId)).toEqual(['b1', 'b2'])
  })

  it('returns nothing when the range is empty or reversed', () => {
    expect(filterRows(rows, { ...allFilters, from: '2026-04', to: '2026-05' })).toEqual([])
    expect(filterRows(rows, { ...allFilters, from: '2026-06', to: '2026-01' })).toEqual([])
  })

  it('filters by region and category', () => {
    expect(filterRows(rows, { ...allFilters, regions: ['South'] }).map((r) => r.branchId)).toEqual(['b2'])
    expect(filterRows(rows, { ...allFilters, categories: ['Core'] }).map((r) => r.branchId)).toEqual([
      'b1',
      'b3',
    ])
  })

  it('returns nothing when no region or no category is selected', () => {
    expect(filterRows(rows, { ...allFilters, regions: [] })).toEqual([])
    expect(filterRows(rows, { ...allFilters, categories: [] })).toEqual([])
  })

  it('matches branch search case-insensitively and ignores surrounding spaces', () => {
    const out = filterRows(rows, { ...allFilters, search: '  RIVER ' })
    expect(out.map((r) => r.branchId)).toEqual(['b3'])
  })

  it('treats a blank search as no search', () => {
    expect(filterRows(rows, { ...allFilters, search: '   ' })).toHaveLength(3)
  })
})

describe('aggregateByBranch', () => {
  it('returns no rows for no input', () => {
    expect(aggregateByBranch([])).toEqual([])
  })

  it('sums revenue and units per branch across months and categories', () => {
    const out = aggregateByBranch([
      row({ branchId: 'b1', month: '2026-01', revenue: 1000, units: 100 }),
      row({ branchId: 'b1', month: '2026-02', category: 'Bulk', revenue: 500, units: 25 }),
      row({ branchId: 'b2', branch: 'Sandhill', region: 'South', revenue: 300, units: 30 }),
    ])
    expect(out).toHaveLength(2)
    const b1 = out.find((r) => r.branchId === 'b1')!
    expect(b1.revenue).toBe(1500)
    expect(b1.units).toBe(125)
    expect(b1.revenuePerUnit).toBe(12)
    const b2 = out.find((r) => r.branchId === 'b2')!
    expect(b2).toMatchObject({ branch: 'Sandhill', region: 'South', revenue: 300, units: 30 })
  })

  it('weights rates by units instead of averaging them', () => {
    const [b1] = aggregateByBranch([
      row({ units: 900, onTimeRate: 1, returnRate: 0 }),
      row({ month: '2026-02', units: 100, onTimeRate: 0, returnRate: 0.5 }),
    ])
    // A plain average would give 0.5 and 0.25.
    expect(b1.onTimeRate).toBeCloseTo(0.9)
    expect(b1.returnRate).toBeCloseTo(0.05)
  })

  it('reports zero rates and zero revenue per unit when a branch sold no units', () => {
    const [b1] = aggregateByBranch([row({ revenue: 0, units: 0, onTimeRate: 0.8, returnRate: 0.1 })])
    expect(b1.revenuePerUnit).toBe(0)
    expect(b1.onTimeRate).toBe(0)
    expect(b1.returnRate).toBe(0)
    expect(Number.isNaN(b1.onTimeRate)).toBe(false)
  })
})

describe('totalRow', () => {
  it('returns a zeroed total, not NaN, for an empty table', () => {
    const t = totalRow([])
    expect(t).toMatchObject({
      branchId: 'all',
      branch: 'All branches',
      revenue: 0,
      units: 0,
      revenuePerUnit: 0,
      onTimeRate: 0,
      returnRate: 0,
    })
  })

  it('sums branches and re-weights rates by units', () => {
    const t = totalRow([
      branchRow({ branchId: 'b1', revenue: 9000, units: 300, onTimeRate: 1, returnRate: 0 }),
      branchRow({ branchId: 'b2', revenue: 1000, units: 100, onTimeRate: 0.6, returnRate: 0.2 }),
    ])
    expect(t.revenue).toBe(10000)
    expect(t.units).toBe(400)
    expect(t.revenuePerUnit).toBe(25)
    // Averaging the two percentages would give 0.8 and 0.1.
    expect(t.onTimeRate).toBeCloseTo(0.9)
    expect(t.returnRate).toBeCloseTo(0.05)
  })

  it('matches aggregating every fact row as one branch', () => {
    const facts = [
      row({ branchId: 'b1', units: 120, onTimeRate: 0.95, returnRate: 0.02 }),
      row({ branchId: 'b1', month: '2026-02', units: 80, onTimeRate: 0.7, returnRate: 0.08 }),
      row({ branchId: 'b2', units: 40, onTimeRate: 0.5, returnRate: 0.15 }),
    ]
    const t = totalRow(aggregateByBranch(facts))
    const [asOne] = aggregateByBranch(facts.map((f) => ({ ...f, branchId: 'all' })))
    expect(t.onTimeRate).toBeCloseTo(asOne.onTimeRate)
    expect(t.returnRate).toBeCloseTo(asOne.returnRate)
    expect(t.units).toBe(asOne.units)
  })
})

describe('sortBranchRows', () => {
  const rows = [
    branchRow({ branchId: 'b1', branch: 'Pine Ridge', region: 'North', revenue: 200, units: 10 }),
    branchRow({ branchId: 'b2', branch: 'Cedar Flats', region: 'South', revenue: 300, units: 10 }),
    branchRow({ branchId: 'b3', branch: 'Lakeview', region: 'East', revenue: 100, units: 30 }),
  ]
  const names = (rs: BranchRow[]) => rs.map((r) => r.branch)

  it('sorts numbers ascending and descending', () => {
    expect(names(sortBranchRows(rows, 'revenue', 'asc'))).toEqual(['Lakeview', 'Pine Ridge', 'Cedar Flats'])
    expect(names(sortBranchRows(rows, 'revenue', 'desc'))).toEqual(['Cedar Flats', 'Pine Ridge', 'Lakeview'])
  })

  it('sorts text columns alphabetically', () => {
    expect(names(sortBranchRows(rows, 'branch', 'asc'))).toEqual(['Cedar Flats', 'Lakeview', 'Pine Ridge'])
    expect(sortBranchRows(rows, 'region', 'desc').map((r) => r.region)).toEqual(['South', 'North', 'East'])
  })

  it('breaks ties by branch name A to Z, whatever the direction', () => {
    expect(names(sortBranchRows(rows, 'units', 'asc'))).toEqual(['Cedar Flats', 'Pine Ridge', 'Lakeview'])
    expect(names(sortBranchRows(rows, 'units', 'desc'))).toEqual(['Lakeview', 'Cedar Flats', 'Pine Ridge'])
  })

  it('does not change the input array', () => {
    const before = names(rows)
    sortBranchRows(rows, 'revenue', 'desc')
    expect(names(rows)).toEqual(before)
  })

  it('handles an empty table', () => {
    expect(sortBranchRows([], 'revenue', 'desc')).toEqual([])
  })
})

describe('resolveSort', () => {
  const all: ColumnKey[] = ['branch', 'region', 'revenue', 'units', 'revenuePerUnit', 'onTimeRate', 'returnRate']

  it('keeps the requested sort when that column is visible', () => {
    expect(resolveSort(all, 'revenue', 'asc')).toEqual({ key: 'revenue', dir: 'asc' })
  })

  it('falls back to units descending when the sorted column is hidden', () => {
    // A Viewer can't see revenue, so a revenue sort must not leak through.
    const viewer = all.filter((k) => k !== 'revenue' && k !== 'revenuePerUnit')
    expect(resolveSort(viewer, 'revenue', 'asc')).toEqual({ key: 'units', dir: 'desc' })
  })

  it('falls back to branch A to Z when units is hidden too', () => {
    expect(resolveSort(['branch', 'region'], 'onTimeRate', 'desc')).toEqual({ key: 'branch', dir: 'asc' })
  })
})

describe('monthsInRange', () => {
  const months = ['2026-01', '2026-02', '2026-03', '2026-04']

  it('includes both ends', () => {
    expect(monthsInRange(months, '2026-02', '2026-03')).toEqual(['2026-02', '2026-03'])
  })

  it('returns one month when from equals to', () => {
    expect(monthsInRange(months, '2026-04', '2026-04')).toEqual(['2026-04'])
  })

  it('returns nothing for a reversed or out-of-data range', () => {
    expect(monthsInRange(months, '2026-03', '2026-02')).toEqual([])
    expect(monthsInRange(months, '2027-01', '2027-06')).toEqual([])
  })
})

describe('monthlyByRegion', () => {
  const months = ['2026-01', '2026-02', '2026-03']
  const rows = [
    row({ region: 'North', month: '2026-01', revenue: 100, units: 1 }),
    row({ region: 'North', month: '2026-01', category: 'Bulk', revenue: 50, units: 2 }),
    row({ region: 'North', month: '2026-03', revenue: 70, units: 3 }),
    row({ region: 'South', month: '2026-02', revenue: 20, units: 4 }),
  ]

  it('sums the chosen metric per region and month, with zeros for gaps', () => {
    expect(monthlyByRegion(rows, months, ['North', 'South'], 'revenue')).toEqual([
      { region: 'North', values: [150, 0, 70] },
      { region: 'South', values: [0, 20, 0] },
    ])
    expect(monthlyByRegion(rows, months, ['North', 'South'], 'units')).toEqual([
      { region: 'North', values: [3, 0, 3] },
      { region: 'South', values: [0, 4, 0] },
    ])
  })

  it('keeps series in the order of the regions given, so colors stay put', () => {
    const out = monthlyByRegion(rows, months, ['South', 'North'], 'revenue')
    expect(out.map((s) => s.region)).toEqual(['South', 'North'])
  })

  it('ignores rows outside the months or regions asked for', () => {
    const out = monthlyByRegion(rows, ['2026-01'], ['South'], 'revenue')
    expect(out).toEqual([{ region: 'South', values: [0] }])
  })

  it('returns zeroed series when there are no rows', () => {
    expect(monthlyByRegion([], months, ['East'], 'units')).toEqual([{ region: 'East', values: [0, 0, 0] }])
  })

  it('returns empty series for an empty month range', () => {
    expect(monthlyByRegion(rows, [], ['North'], 'revenue')).toEqual([{ region: 'North', values: [] }])
  })
})

describe('previousPeriod', () => {
  const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05']

  it('returns the same length of time just before the range', () => {
    expect(previousPeriod(months, '2026-04', '2026-05')).toEqual({ from: '2026-02', to: '2026-03', length: 2 })
  })

  it('returns null when the data does not reach back far enough', () => {
    expect(previousPeriod(months, '2026-02', '2026-04')).toBeNull()
    expect(previousPeriod(months, '2026-01', '2026-01')).toBeNull()
  })

  it('returns null for an inverted or unknown range', () => {
    expect(previousPeriod(months, '2026-04', '2026-03')).toBeNull()
    expect(previousPeriod(months, '2027-01', '2027-02')).toBeNull()
  })
})

describe('describeChange', () => {
  it('describes amounts as a percent change', () => {
    expect(describeChange(104.2, 100, 'amount', 'previous 12 months')).toBe('Up 4.2% on previous 12 months')
    expect(describeChange(90, 100, 'amount', 'previous month')).toBe('Down 10.0% on previous month')
  })

  it('describes rates in percentage points, not percent', () => {
    expect(describeChange(0.93, 0.92, 'rate', 'previous 3 months')).toBe('Up 1.0 pts on previous 3 months')
    expect(describeChange(0.92, 0.92, 'rate', 'previous 3 months')).toBe('No change on previous 3 months')
  })

  it('gives no comparison when the previous amount is zero', () => {
    expect(describeChange(5, 0, 'amount', 'previous month')).toBeNull()
  })
})

describe('branchDetail', () => {
  const rows = [
    row({ branchId: 'b1', month: '2025-02', category: 'Core', units: 100, revenue: 1000, onTimeRate: 0.9 }),
    row({ branchId: 'b1', month: '2025-01', category: 'Novelty', units: 300, revenue: 2000, onTimeRate: 0.5 }),
    row({ branchId: 'b1', month: '2025-02', category: 'Novelty', units: 100, revenue: 500, onTimeRate: 1 }),
    row({ branchId: 'b2', month: '2025-01', category: 'Core', units: 999, revenue: 9999 }),
  ]

  it('groups one branch by month, in order, skipping other branches', () => {
    const { months } = branchDetail(rows, 'b1')
    expect(months.map((m) => m.key)).toEqual(['2025-01', '2025-02'])
    expect(months[1].units).toBe(200)
    expect(months[1].revenue).toBe(1500)
  })

  it('weights rates by units within a slice', () => {
    const { months } = branchDetail(rows, 'b1')
    expect(months[1].onTimeRate).toBeCloseTo(0.95)
  })

  it('groups by category, largest first', () => {
    const { categories } = branchDetail(rows, 'b1')
    expect(categories.map((c) => c.key)).toEqual(['Novelty', 'Core'])
    expect(categories[0].onTimeRate).toBeCloseTo((0.5 * 300 + 1 * 100) / 400)
  })

  it('returns empty lists for a branch with no rows in range', () => {
    expect(branchDetail(rows, 'nope')).toEqual({ months: [], categories: [] })
  })
})

describe('groupByRegion', () => {
  const rows = [
    branchRow({ branchId: 'w1', region: 'West', units: 100, onTimeRate: 1 }),
    branchRow({ branchId: 'n1', region: 'North', units: 300, onTimeRate: 0.8 }),
    branchRow({ branchId: 'w2', region: 'West', units: 300, onTimeRate: 0.6 }),
  ]

  it('groups in region order, keeps branch order, skips empty regions', () => {
    const groups = groupByRegion(rows, REGIONS)
    expect(groups.map((g) => g.region)).toEqual(['North', 'West'])
    expect(groups[1].rows.map((r) => r.branchId)).toEqual(['w1', 'w2'])
  })

  it('re-weights subtotal rates by units instead of averaging them', () => {
    const west = groupByRegion(rows, REGIONS)[1].subtotal
    expect(west.units).toBe(400)
    expect(west.onTimeRate).toBeCloseTo(0.7) // not (1 + 0.6) / 2 = 0.8
    expect(west.branch).toBe('West subtotal')
  })
})
