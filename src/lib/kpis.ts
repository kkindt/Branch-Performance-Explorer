import { formatCompact, formatCurrencyCompact, formatPercent } from './format.ts'
import { describeChange, type BranchRow } from './query.ts'

export interface Kpi {
  label: string
  value: string
  /** Change against the previous period, in words, e.g. "Up 4.2% on previous 12 months". */
  change?: string
}

export interface KpiInput {
  /** Totals for the report as filtered. */
  total: BranchRow
  /** Totals for the same filters over the period just before, or null when there is none. */
  previous: BranchRow | null
  /** How many months the previous period covers. */
  previousMonths: number
  branchCount: number
  showRevenue: boolean
}

export function previousPeriodLabel(months: number): string {
  return months === 1 ? 'previous month' : `previous ${months} months`
}

/** The KPI row: revenue only for roles that may see it, each with its change in words. */
export function buildKpis({
  total,
  previous,
  previousMonths,
  branchCount,
  showRevenue,
}: KpiInput): Kpi[] {
  const label = previousPeriodLabel(previousMonths)
  // With no units there is no rate: 0.0% would read as a terrible result, not a missing one.
  const hasRates = total.units > 0
  // A previous period with no units has nothing meaningful to compare against.
  const change = (
    key: 'revenue' | 'units' | 'onTimeRate' | 'returnRate',
    kind: 'amount' | 'rate',
  ) =>
    previous === null || previous.units === 0 || (kind === 'rate' && !hasRates)
      ? undefined
      : (describeChange(total[key], previous[key], kind, label) ?? undefined)

  return [
    ...(showRevenue
      ? [
          {
            label: 'Revenue',
            value: formatCurrencyCompact(total.revenue),
            change: change('revenue', 'amount'),
          },
        ]
      : []),
    { label: 'Units', value: formatCompact(total.units), change: change('units', 'amount') },
    {
      label: 'On-time delivery',
      value: hasRates ? formatPercent(total.onTimeRate) : 'No data',
      change: change('onTimeRate', 'rate'),
    },
    {
      label: 'Return rate',
      value: hasRates ? formatPercent(total.returnRate) : 'No data',
      change: change('returnRate', 'rate'),
    },
    { label: 'Branches in view', value: String(branchCount) },
  ]
}
