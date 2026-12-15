import { CATEGORIES, type Category, type Region, type Row } from './types.ts'

/** Small seeded PRNG so the placeholder data is identical on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const BRANCHES: ReadonlyArray<readonly [name: string, region: Region]> = [
  ['Harbor Point', 'North'],
  ['Pine Ridge', 'North'],
  ['Lakeview', 'North'],
  ['Granite Falls', 'North'],
  ['Maple Court', 'North'],
  ['Northgate', 'North'],
  ['Sandhill', 'South'],
  ['Palmetto', 'South'],
  ['Bayou Crossing', 'South'],
  ['Cedar Flats', 'South'],
  ['Orchard Lane', 'South'],
  ['Southport', 'South'],
  ['Riverbend', 'East'],
  ['Stonebridge', 'East'],
  ['Eastfield', 'East'],
  ['Marlow', 'East'],
  ['Copper Hill', 'East'],
  ['Tidewater', 'East'],
  ['Redrock', 'West'],
  ['Summit Park', 'West'],
  ['Juniper', 'West'],
  ['Westbrook', 'West'],
  ['Canyon Gate', 'West'],
  ['Sunset Mesa', 'West'],
]

const REGION_ON_TIME: Record<Region, number> = {
  North: 0.93,
  South: 0.9,
  East: 0.95,
  West: 0.91,
}

const CATEGORY_SHARE: Record<Category, number> = {
  Core: 0.45,
  Seasonal: 0.2,
  Novelty: 0.2,
  Bulk: 0.15,
}

const CATEGORY_PRICE: Record<Category, number> = {
  Core: 4.2,
  Seasonal: 5.1,
  Novelty: 3.6,
  Bulk: 2.4,
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

function monthList(startYear: number, years: number): string[] {
  const months: string[] = []
  for (let y = startYear; y < startYear + years; y++) {
    for (let m = 1; m <= 12; m++) {
      months.push(`${y}-${String(m).padStart(2, '0')}`)
    }
  }
  return months
}

/**
 * Synthetic placeholder data: 24 invented branches, 4 categories, 24 months.
 * Nothing here comes from a real company. It only has realistic shape:
 * seasonality, slow growth, and on-time rates that drag returns up when low.
 */
export function generateRows(seed = 2024): Row[] {
  const rand = mulberry32(seed)
  const months = monthList(2024, 2)
  const rows: Row[] = []

  BRANCHES.forEach(([branch, region], branchIndex) => {
    const branchId = `B${String(branchIndex + 1).padStart(2, '0')}`
    const scale = 0.6 + rand() * 1.4
    const onTimeJitter = (rand() - 0.5) * 0.06

    for (const category of CATEGORIES) {
      months.forEach((month, monthIndex) => {
        const calendarMonth = monthIndex % 12
        const wave = Math.sin(((calendarMonth - 3) / 12) * Math.PI * 2)
        const season = category === 'Seasonal' ? 1 + 0.6 * wave : 1 + 0.15 * wave
        const trend = 1 + 0.012 * monthIndex
        const noise = 0.9 + rand() * 0.2

        const revenue = Math.round(
          90000 * scale * CATEGORY_SHARE[category] * season * trend * noise,
        )
        const units = Math.round((revenue / CATEGORY_PRICE[category]) * (0.95 + rand() * 0.1))
        const onTimeRate = clamp(
          REGION_ON_TIME[region] + onTimeJitter + (rand() - 0.5) * 0.04,
          0.78,
          0.995,
        )
        const returnRate = clamp(
          0.012 + (1 - onTimeRate) * 0.12 + (rand() - 0.5) * 0.004,
          0.003,
          0.06,
        )

        rows.push({
          branchId,
          branch,
          region,
          category,
          month,
          revenue,
          units,
          onTimeRate: Number(onTimeRate.toFixed(3)),
          returnRate: Number(returnRate.toFixed(4)),
        })
      })
    }
  })

  return rows
}
