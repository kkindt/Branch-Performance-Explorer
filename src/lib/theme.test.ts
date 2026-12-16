import { describe, expect, it } from 'vitest'
import { parseTheme, resolveTheme } from './theme.ts'

describe('parseTheme', () => {
  it('reads a stored choice', () => {
    expect(parseTheme('dark')).toBe('dark')
    expect(parseTheme('light')).toBe('light')
  })

  it('treats anything else as no choice', () => {
    expect(parseTheme(null)).toBeNull()
    expect(parseTheme('')).toBeNull()
    expect(parseTheme('"dark"')).toBeNull()
    expect(parseTheme('blue')).toBeNull()
  })
})

describe('resolveTheme', () => {
  it('follows the system without a choice', () => {
    expect(resolveTheme(null, true)).toBe('dark')
    expect(resolveTheme(null, false)).toBe('light')
  })

  it('lets a choice win over the system', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})
