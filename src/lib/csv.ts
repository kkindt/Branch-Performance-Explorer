import type { Column } from './columns.ts'
import type { BranchRow, RegionGroup } from './query.ts'

/** Quote a cell, and neutralise leading characters spreadsheets treat as formulas. */
function cell(value: string | number): string {
  let s = String(value)
  if (typeof value === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(
  header: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number>>,
) {
  return [header, ...rows].map((line) => line.map(cell).join(',')).join('\n')
}

/**
 * The branch table as CSV, with the columns on screen. A grouped table keeps its order and
 * adds each region's subtotal line after its branches.
 */
export function reportCsv(
  columns: readonly Column[],
  rows: readonly BranchRow[],
  groups: readonly RegionGroup[] | null,
): string {
  const line = (r: BranchRow, label?: string) =>
    columns.map((c) => (c.key === 'branch' && label !== undefined ? label : c.csv(r)))
  const body =
    groups === null
      ? rows.map((r) => line(r))
      : groups.flatMap((g) => [
          ...g.rows.map((r) => line(r)),
          line(g.subtotal, `${g.region} subtotal`),
        ])
  return toCsv(
    columns.map((c) => c.label),
    body,
  )
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
