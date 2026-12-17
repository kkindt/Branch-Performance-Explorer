import { describe, expect, it } from 'vitest'
import { COLUMNS } from './columns.ts'
import { COLUMN_KEYS } from './query.ts'

describe('COLUMNS', () => {
  it('has one column per key, in the standard order', () => {
    expect(COLUMNS.map((c) => c.key)).toEqual([...COLUMN_KEYS])
  })

  it('keeps the branch column (the row header) visible', () => {
    expect(COLUMNS.find((c) => c.key === 'branch')?.hideable).toBe(false)
  })
})
