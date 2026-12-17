import { describe, expect, it } from 'vitest'
import { countOf, metricFormats, monthLabel } from './format.ts'
import { toggleItem } from './list.ts'

describe('countOf', () => {
  it('uses the singular only for one', () => {
    expect(countOf(1, 'branch', 'branches')).toBe('1 branch')
    expect(countOf(0, 'branch', 'branches')).toBe('0 branches')
    expect(countOf(3, 'filter', 'filters')).toBe('3 filters')
  })
})

describe('metricFormats', () => {
  it('formats revenue as currency and units as plain numbers', () => {
    expect(metricFormats('revenue').short(1_234_567)).toBe('$1.2M')
    expect(metricFormats('revenue').full(1_234_567)).toBe('$1,234,567')
    expect(metricFormats('units').short(12_345)).toBe('12.3K')
    expect(metricFormats('units').full(12_345)).toBe('12,345')
  })
})

describe('monthLabel', () => {
  it('gives short and long month names', () => {
    expect(monthLabel('2025-03')).toBe('Mar 25')
    expect(monthLabel('2025-03', 'long')).toBe('March 2025')
  })
})

describe('toggleItem', () => {
  it('adds a missing item and removes a present one', () => {
    expect(toggleItem(['a', 'b'], 'c')).toEqual(['a', 'b', 'c'])
    expect(toggleItem(['a', 'b'], 'a')).toEqual(['b'])
  })
})
