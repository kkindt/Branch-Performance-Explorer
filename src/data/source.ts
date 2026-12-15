import { DATA_EVENTS, generateRows } from './generate.ts'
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
  loadRows: async () => generateRows(),
}

let cached: Promise<Row[]> | undefined

/** Stable promise so React's `use()` reads the same one on every render. */
export function getRows(): Promise<Row[]> {
  cached ??= dataSource.loadRows()
  return cached
}
