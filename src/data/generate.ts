import { CATEGORIES, type Category, type DataEvent, type Region, type Row } from './types.ts'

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

/** A branch that opens partway through: it has no rows at all before its first month. */
const NEW_BRANCH = { name: 'Willow Creek', region: 'West' as Region, opens: '2024-09', scale: 2.2 }

/** A new flavor in the Novelty line: a launch-month spike that settles into a lasting lift. */
const FLAVOR_LAUNCH = { month: '2025-03', category: 'Novelty' as Category }

export const DATA_EVENTS: readonly DataEvent[] = [
  {
    month: NEW_BRANCH.opens,
    label: `${NEW_BRANCH.name} opens`,
    region: NEW_BRANCH.region,
  },
  {
    month: FLAVOR_LAUNCH.month,
    label: 'New flavor launches',
    category: FLAVOR_LAUNCH.category,
  },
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

/**
 * Demand peaks in July and bottoms out in winter, in a bell shape rather than a flat wave.
 * Distance is measured around the calendar, so December sits next to January.
 */
function summerBell(calendarMonth: number): number {
  const d = Math.min(Math.abs(calendarMonth - 6), 12 - Math.abs(calendarMonth - 6))
  return Math.exp(-(d * d) / (2 * 2.2 * 2.2))
}

/** Seasonal lines swing hardest; everything else still sells about twice as much in summer. */
function seasonFactor(category: Category, calendarMonth: number): number {
  const bell = summerBell(calendarMonth)
  return category === 'Seasonal' ? 0.3 + 1.3 * bell : 0.6 + 0.7 * bell
}

/** Launch month about 3.5x, then easing toward a lasting 35% lift. */
function launchLift(monthsSinceLaunch: number): number {
  return monthsSinceLaunch < 0 ? 1 : 1.35 + 2.15 * 0.4 ** monthsSinceLaunch
}

/** A new branch takes a few months to reach full volume. */
function rampUp(monthsOpen: number): number {
  return [0.5, 0.7, 0.85][monthsOpen] ?? 1
}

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
 * Synthetic placeholder data: 24 invented branches plus one that opens in September 2024,
 * 4 categories, 24 months. Nothing here comes from a real company. It only has a
 * realistic shape: a summer peak, slow growth, a new branch, a flavor launch, and
 * on-time rates that drag returns up when low.
 */
export function generateRows(seed = 2024): Row[] {
  const rand = mulberry32(seed)
  const months = monthList(2024, 2)
  const rows: Row[] = []

  const launchIndex = months.indexOf(FLAVOR_LAUNCH.month)
  const branches = [
    ...BRANCHES.map(([name, region]) => ({ name, region, opens: months[0], scale: 0 })),
    { ...NEW_BRANCH },
  ]

  branches.forEach(({ name: branch, region, opens, scale: fixedScale }, branchIndex) => {
    const branchId = `B${String(branchIndex + 1).padStart(2, '0')}`
    const scale = fixedScale || 0.6 + rand() * 1.4
    const onTimeJitter = (rand() - 0.5) * 0.06
    const openIndex = months.indexOf(opens)

    for (const category of CATEGORIES) {
      months.forEach((month, monthIndex) => {
        if (monthIndex < openIndex) return
        const calendarMonth = monthIndex % 12
        const season = seasonFactor(category, calendarMonth)
        const trend = 1 + 0.012 * monthIndex
        const noise = 0.9 + rand() * 0.2
        const launch = category === FLAVOR_LAUNCH.category ? launchLift(monthIndex - launchIndex) : 1
        const ramp = rampUp(monthIndex - openIndex)

        const revenue = Math.round(
          90000 * scale * CATEGORY_SHARE[category] * season * trend * noise * launch * ramp,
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
