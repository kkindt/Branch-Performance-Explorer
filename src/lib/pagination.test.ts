import { describe, expect, it } from 'vitest'
import { paginate } from './pagination.ts'

const twenty = Array.from({ length: 20 }, (_, i) => i + 1)

describe('paginate', () => {
  it('slices one page and reports its range', () => {
    expect(paginate(twenty, 1, 8)).toEqual({
      rows: [9, 10, 11, 12, 13, 14, 15, 16],
      page: 1,
      pageCount: 3,
      first: 9,
      last: 16,
    })
  })

  it('shows a short last page', () => {
    const p = paginate(twenty, 2, 8)
    expect(p.rows).toEqual([17, 18, 19, 20])
    expect([p.first, p.last]).toEqual([17, 20])
  })

  it('clamps a page past the end to the last page', () => {
    expect(paginate(twenty, 9, 8).page).toBe(2)
  })

  it('puts every row on one page for "all" and for grouped tables', () => {
    expect(paginate(twenty, 0, 'all').rows).toHaveLength(20)
    const grouped = paginate(twenty, 2, 8, true)
    expect(grouped.rows).toHaveLength(20)
    expect(grouped.page).toBe(0)
    expect(grouped.pageCount).toBe(1)
  })

  it('handles no rows', () => {
    expect(paginate([], 0, 8)).toEqual({ rows: [], page: 0, pageCount: 1, first: 0, last: 0 })
  })
})
