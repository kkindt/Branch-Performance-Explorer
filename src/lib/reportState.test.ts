import { describe, expect, it } from 'vitest'
import {
  changedFilterCount,
  defaultReportState,
  parseReportState,
  sameView,
  serializeReportState,
  viewStateOf,
  type ReportState,
} from './reportState.ts'

const MONTHS = ['2024-01', '2024-02', '2024-03', '2024-04']

describe('defaultReportState', () => {
  const twoYears = ['2024', '2025'].flatMap((y) =>
    Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`),
  )

  it('opens on the last 12 months, or on everything when there are fewer', () => {
    const { from, to } = defaultReportState(twoYears).filters
    expect([from, to]).toEqual(['2025-01', '2025-12'])
    expect(defaultReportState(MONTHS).filters.from).toBe('2024-01')
  })

  it('writes the full range to the URL and reads it back', () => {
    const d = defaultReportState(twoYears)
    const all = { ...d, filters: { ...d.filters, from: '2024-01' } }
    expect(serializeReportState(all, twoYears)).toBe('?from=2024-01')
    expect(parseReportState('?from=2024-01', twoYears).filters.from).toBe('2024-01')
  })
})

describe('serializeReportState', () => {
  it('writes nothing for the default report', () => {
    expect(serializeReportState(defaultReportState(MONTHS), MONTHS)).toBe('')
  })

  it('writes only what changed', () => {
    const d = defaultReportState(MONTHS)
    const state: ReportState = {
      ...d,
      filters: { ...d.filters, search: 'cedar', regions: ['South', 'North'] },
      page: 2,
    }
    expect(serializeReportState(state, MONTHS)).toBe('?q=cedar&region=North%2CSouth&page=3')
  })

  it('keeps an empty selection distinct from all selected', () => {
    const d = defaultReportState(MONTHS)
    const state = { ...d, filters: { ...d.filters, categories: [] } }
    expect(serializeReportState(state, MONTHS)).toBe('?cat=')
    expect(parseReportState('?cat=', MONTHS).filters.categories).toEqual([])
  })
})

describe('parseReportState', () => {
  it('round-trips every field', () => {
    const d = defaultReportState(MONTHS)
    const state: ReportState = {
      filters: {
        search: 'bay',
        regions: ['East'],
        categories: ['Core', 'Bulk'],
        from: '2024-02',
        to: '2024-03',
      },
      sortKey: 'onTimeRate',
      sortDir: 'asc',
      hidden: ['region', 'revenuePerUnit'],
      pageSize: 'all',
      groupBy: 'region',
      highlight: { metric: 'onTimeRate', op: 'below', value: 0.9 },
      metric: 'units',
      page: 1,
      branch: 'b3',
    }
    expect(parseReportState(serializeReportState(state, MONTHS), MONTHS)).toEqual(state)
    expect(parseReportState('', MONTHS)).toEqual(d)
  })

  it('falls back to defaults for unknown or invalid values', () => {
    const d = defaultReportState(MONTHS)
    const s = parseReportState(
      '?from=1999-01&sort=secret&dir=up&rows=7&page=-2&measure=profit&region=North,Mars&hide=branch,units',
      MONTHS,
    )
    expect(s.filters.from).toBe(d.filters.from)
    expect(s.sortKey).toBe(d.sortKey)
    expect(s.sortDir).toBe(d.sortDir)
    expect(s.pageSize).toBe(d.pageSize)
    expect(s.page).toBe(0)
    expect(s.metric).toBe(d.metric)
    expect(s.filters.regions).toEqual(['North'])
    expect(s.hidden).toEqual(['units'])
  })

  it('swaps a reversed date range', () => {
    const s = parseReportState('?from=2024-04&to=2024-02', MONTHS)
    expect([s.filters.from, s.filters.to]).toEqual(['2024-02', '2024-04'])
  })
})

describe('sameView', () => {
  it('ignores selection order but notices real changes', () => {
    const a = viewStateOf(defaultReportState(MONTHS))
    const reordered = { ...a, filters: { ...a.filters, regions: [...a.filters.regions].reverse() } }
    expect(sameView(a, reordered)).toBe(true)
    expect(sameView(a, { ...a, pageSize: 25 })).toBe(false)
    expect(sameView(a, { ...a, filters: { ...a.filters, search: 'x' } })).toBe(false)
  })
})

describe('branch drill-down in the URL', () => {
  const months = ['2025-01', '2025-02', '2025-03']

  it('round-trips the open branch and leaves it out when closed', () => {
    const state = { ...defaultReportState(months), branch: 'b7' }
    const query = serializeReportState(state, months)
    expect(query).toContain('branch=b7')
    expect(parseReportState(query, months).branch).toBe('b7')
    expect(serializeReportState(defaultReportState(months), months)).not.toContain('branch')
  })
})

describe('group by region', () => {
  const months = ['2025-01', '2025-02']

  it('is off by default, written as group=region, and part of a view', () => {
    const d = defaultReportState(months)
    expect(d.groupBy).toBe('none')
    const grouped = { ...d, groupBy: 'region' as const }
    expect(serializeReportState(grouped, months)).toBe('?group=region')
    expect(parseReportState('?group=nonsense', months).groupBy).toBe('none')
    expect(sameView(viewStateOf(d), viewStateOf(grouped))).toBe(false)
  })
})

describe('changedFilterCount', () => {
  const d = defaultReportState(MONTHS).filters

  it('is zero for the default filters', () => {
    expect(changedFilterCount(d, MONTHS, ['North', 'South', 'East', 'West'])).toBe(0)
  })

  it('counts search, dates, regions and categories once each', () => {
    const changed = {
      search: 'mill',
      from: '2024-02',
      to: '2024-03',
      regions: ['North' as const],
      categories: ['Core' as const],
    }
    expect(changedFilterCount(changed, MONTHS, ['North', 'South'])).toBe(4)
  })

  it('counts regions against what the role may see', () => {
    const southOnly = { ...d, regions: ['South' as const] }
    expect(changedFilterCount(southOnly, MONTHS, ['South'])).toBe(0)
  })
})
