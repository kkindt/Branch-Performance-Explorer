import { describe, expect, it } from 'vitest'
import { buildKpis, previousPeriodLabel } from './kpis.ts'
import type { BranchRow } from './query.ts'

function total(over: Partial<BranchRow> = {}): BranchRow {
  return {
    branchId: 'all',
    branch: 'All branches',
    region: 'North',
    revenue: 2000,
    units: 200,
    revenuePerUnit: 10,
    onTimeRate: 0.9,
    returnRate: 0.05,
    ...over,
  }
}

describe('previousPeriodLabel', () => {
  it('names one month or several', () => {
    expect(previousPeriodLabel(1)).toBe('previous month')
    expect(previousPeriodLabel(12)).toBe('previous 12 months')
  })
})

describe('buildKpis', () => {
  const base = { previous: null, previousMonths: 0, branchCount: 7 }

  it('leaves revenue out for roles that cannot see it', () => {
    const labels = buildKpis({ ...base, total: total(), showRevenue: false }).map((k) => k.label)
    expect(labels).toEqual(['Units', 'On-time delivery', 'Return rate', 'Branches in view'])
  })

  it('shows values and no change without a previous period', () => {
    const kpis = buildKpis({ ...base, total: total(), showRevenue: true })
    expect(kpis[0]).toEqual({ label: 'Revenue', value: '$2K', change: undefined })
    expect(kpis.at(-1)).toEqual({ label: 'Branches in view', value: '7' })
  })

  it('describes the change against the previous period, rates in points', () => {
    const kpis = buildKpis({
      ...base,
      total: total(),
      previous: total({ revenue: 1000, units: 100, onTimeRate: 0.85 }),
      previousMonths: 3,
      showRevenue: true,
    })
    expect(kpis[0].change).toBe('Up 100.0% on previous 3 months')
    expect(kpis[2].change).toBe('Up 5.0 pts on previous 3 months')
    expect(kpis[3].change).toBe('No change on previous 3 months')
  })

  it('skips the comparison when the previous period has no units', () => {
    const kpis = buildKpis({
      ...base,
      total: total(),
      previous: total({ units: 0 }),
      previousMonths: 1,
      showRevenue: true,
    })
    expect(kpis.every((k) => k.change === undefined)).toBe(true)
  })
})
