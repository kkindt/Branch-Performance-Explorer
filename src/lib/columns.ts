import { formatCurrency, formatCurrencyCents, formatInt, formatPercent } from './format.ts'
import type { Permission } from './permissions.ts'
import type { BranchRow, ColumnKey } from './query.ts'

export interface Column {
  key: ColumnKey
  label: string
  numeric: boolean
  /** Hidden from roles that lack this permission. */
  requires?: Permission
  /** The branch column is the row header, so it can't be turned off. */
  hideable: boolean
  render(row: BranchRow): string
  csv(row: BranchRow): string | number
}

const pct = (n: number) => Number((n * 100).toFixed(1))

export const COLUMNS: readonly Column[] = [
  {
    key: 'branch',
    label: 'Branch',
    numeric: false,
    hideable: false,
    render: (r) => r.branch,
    csv: (r) => r.branch,
  },
  {
    key: 'region',
    label: 'Region',
    numeric: false,
    hideable: true,
    render: (r) => r.region,
    csv: (r) => r.region,
  },
  {
    key: 'revenue',
    label: 'Revenue',
    numeric: true,
    requires: 'view-revenue',
    hideable: true,
    render: (r) => formatCurrency(r.revenue),
    csv: (r) => r.revenue,
  },
  {
    key: 'units',
    label: 'Units',
    numeric: true,
    hideable: true,
    render: (r) => formatInt(r.units),
    csv: (r) => r.units,
  },
  {
    key: 'revenuePerUnit',
    label: 'Revenue per unit',
    numeric: true,
    requires: 'view-revenue',
    hideable: true,
    render: (r) => formatCurrencyCents(r.revenuePerUnit),
    csv: (r) => Number(r.revenuePerUnit.toFixed(2)),
  },
  {
    key: 'onTimeRate',
    label: 'On-time delivery',
    numeric: true,
    hideable: true,
    render: (r) => formatPercent(r.onTimeRate),
    csv: (r) => pct(r.onTimeRate),
  },
  {
    key: 'returnRate',
    label: 'Return rate',
    numeric: true,
    hideable: true,
    render: (r) => formatPercent(r.returnRate),
    csv: (r) => pct(r.returnRate),
  },
]
