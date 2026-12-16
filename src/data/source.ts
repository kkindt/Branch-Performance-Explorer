import { DATA_EVENTS } from './generate.ts'
import { loadSession } from '../lib/appMode.ts'
import { fetchRows, mockModeFrom } from './mockApi.ts'
import type { DataEvent, Row } from './types.ts'

/**
 * The only seam between the UI and where data comes from.
 * To use real data, return `Row[]` from `loadRows` (a fetch to a REST
 * endpoint, a CSV import, a database view) and flip `isSynthetic` to false.
 */
export interface DataSource {
  name: string
  isSynthetic: boolean
  /** Notable moments to mark on the trend chart. */
  events: readonly DataEvent[]
  loadRows(): Promise<Row[]>
}

export const dataSource: DataSource = {
  name: 'Placeholder branch data',
  isSynthetic: true,
  events: DATA_EVENTS,
  // A mock REST call, so the page has real loading and error states (see mockApi.ts).
  // The ?demo= switches only work in the demo; a live page always loads normally.
  loadRows: () =>
    fetchRows(
      loadSession().mode === 'live' ? 'normal' : mockModeFrom(globalThis.location?.search ?? ''),
    ),
}

let cached: Promise<Row[]> | undefined

/** Stable promise so React's `use()` reads the same one on every render. */
export function getRows(): Promise<Row[]> {
  cached ??= dataSource.loadRows()
  return cached
}

/** Forget a failed load so the next render asks again. */
export function retryRows(): void {
  cached = undefined
}
