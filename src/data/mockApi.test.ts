import { describe, expect, it, vi } from 'vitest'
import { ApiError, fetchRows, mockModeFrom } from './mockApi.ts'

describe('mockModeFrom', () => {
  it('reads demo=slow and demo=error, anything else is normal', () => {
    expect(mockModeFrom('?demo=slow')).toBe('slow')
    expect(mockModeFrom('?from=2025-01&demo=error')).toBe('error')
    expect(mockModeFrom('?demo=nope')).toBe('normal')
    expect(mockModeFrom('')).toBe('normal')
  })
})

describe('fetchRows', () => {
  it('resolves rows after a delay', async () => {
    vi.useFakeTimers()
    const pending = fetchRows('normal')
    await vi.advanceTimersByTimeAsync(300)
    const rows = await pending
    expect(rows.length).toBeGreaterThan(0)
    vi.useRealTimers()
  })

  it('rejects with a 503 ApiError in error mode', async () => {
    vi.useFakeTimers()
    const pending = fetchRows('error')
    const check = expect(pending).rejects.toBeInstanceOf(ApiError)
    await vi.advanceTimersByTimeAsync(300)
    await check
    vi.useRealTimers()
  })
})
