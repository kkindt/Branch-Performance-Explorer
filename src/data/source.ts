import { generateRows } from './generate.ts'
import type { Row } from './types.ts'

/**
 * The only seam between the UI and where data comes from.
 * To use real data, return `Row[]` from `loadRows` (a fetch to a REST
 * endpoint, a CSV import, a database view) and flip `isSynthetic` to false.
 */
export interface DataSource {
  name: string
  isSynthetic: boolean
  loadRows(): Promise<Row[]>
}

export const dataSource: DataSource = {
  name: 'Placeholder branch data',
  isSynthetic: true,
  loadRows: async () => generateRows(),
}

let cached: Promise<Row[]> | undefined

/** Stable promise so React's `use()` reads the same one on every render. */
export function getRows(): Promise<Row[]> {
  cached ??= dataSource.loadRows()
  return cached
}
