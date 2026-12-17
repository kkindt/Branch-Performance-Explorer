import { describe, expect, it } from 'vitest'
import { COLUMNS } from './columns.ts'
import { reportCsv, toCsv } from './csv.ts'
import { groupByRegion, type BranchRow } from './query.ts'

function branch(over: Partial<BranchRow>): BranchRow {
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

describe('toCsv', () => {
  it('quotes commas and quotes, and defuses formula-like text', () => {
    expect(
      toCsv(
        ['a', 'b'],
        [
          ['x, y', 'say "hi"'],
          ['=SUM(A1)', -3],
        ],
      ),
    ).toBe('a,b\n"x, y","say ""hi"""\n\'=SUM(A1),-3')
  })
})

describe('reportCsv', () => {
  const columns = COLUMNS.filter((c) => ['branch', 'region', 'units'].includes(c.key))
  const rows = [
    branch({ branchId: 'b1', branch: 'Harbor Point', region: 'North', units: 100 }),
    branch({ branchId: 'b2', branch: 'Mill Lane', region: 'South', units: 50 }),
  ]

  it('writes the visible columns, one line per branch', () => {
    expect(reportCsv(columns, rows, null)).toBe(
      'Branch,Region,Units\nHarbor Point,North,100\nMill Lane,South,50',
    )
  })

  it('adds a subtotal line after each region when grouped', () => {
    const groups = groupByRegion(rows, ['North', 'South'])
    expect(reportCsv(columns, rows, groups).split('\n')).toEqual([
      'Branch,Region,Units',
      'Harbor Point,North,100',
      'North subtotal,North,100',
      'Mill Lane,South,50',
      'South subtotal,South,50',
    ])
  })
})
