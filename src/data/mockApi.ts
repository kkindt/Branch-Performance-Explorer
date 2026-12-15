import { generateRows } from './generate.ts'
import type { Row } from './types.ts'

export type MockMode = 'normal' | 'slow' | 'error'

/** `?demo=slow` or `?demo=error` in the page URL shows the loading and error states. */
export function mockModeFrom(search: string): MockMode {
  const v = new URLSearchParams(search).get('demo')
  return v === 'slow' || v === 'error' ? v : 'normal'
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Stands in for `GET /api/rows`: waits like a network call, fails on demand, and
 * returns rows through a JSON round-trip so nothing relies on shared object identity.
 */
export async function fetchRows(mode: MockMode = 'normal'): Promise<Row[]> {
  await delay(mode === 'slow' ? 2500 : 300)
  if (mode === 'error') throw new ApiError(503, 'The report service is unavailable.')
  return JSON.parse(JSON.stringify(generateRows())) as Row[]
}
