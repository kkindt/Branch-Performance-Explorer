export const REGIONS = ['North', 'South', 'East', 'West'] as const
export type Region = (typeof REGIONS)[number]

export const CATEGORIES = ['Core', 'Seasonal', 'Novelty', 'Bulk'] as const
export type Category = (typeof CATEGORIES)[number]

/**
 * One row of the monthly fact table: a branch, a product category and a month.
 * Replace the generator in `generate.ts` with a real source (see `source.ts`)
 * as long as it returns rows of this shape.
 */
export interface Row {
  branchId: string
  branch: string
  region: Region
  category: Category
  /** Calendar month as YYYY-MM. */
  month: string
  revenue: number
  units: number
  /** Share of deliveries on time, 0 to 1. */
  onTimeRate: number
  /** Share of units returned, 0 to 1. */
  returnRate: number
}

/** Something that happened in the data, marked on the trend chart so the pattern is explained. */
export interface DataEvent {
  /** YYYY-MM. */
  month: string
  label: string
  /** Only relevant while this region is in view. */
  region?: Region
  /** Only relevant while this category is in view. */
  category?: Category
}
