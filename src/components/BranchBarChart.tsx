import { formatCompact, formatCurrency, formatCurrencyCompact, formatInt } from '../lib/format.ts'
import type { BranchRow, Metric } from '../lib/query.ts'

interface Props {
  rows: readonly BranchRow[]
  metric: Metric
}

const W = 520
const ROW = 40
const LABEL_W = 150
const VALUE_W = 72
const BAR_H = 18
const RADIUS = 4
const PLOT_W = W - LABEL_W - VALUE_W

/** Horizontal bar, square at the baseline and rounded at the data end. */
function barPath(x: number, y: number, w: number, h: number, r: number): string {
  const straight = Math.max(0, w - r)
  return `M${x},${y} h${straight} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 ${-r},${r} h${-straight} z`
}

export function BranchBarChart({ rows, metric }: Props) {
  const max = Math.max(1, ...rows.map((r) => r[metric]))
  const height = rows.length * ROW + 4
  const formatLabel = metric === 'revenue' ? formatCurrencyCompact : formatCompact
  const formatFull = metric === 'revenue' ? formatCurrency : formatInt

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      className="chart-svg bar-chart"
      role="img"
      aria-label={`Top ${rows.length} branches by ${metric}. The branch table below lists every branch.`}
    >
      <line x1={LABEL_W} x2={LABEL_W} y1={0} y2={height} className="axis-line" />
      {rows.map((row, i) => {
        const value = row[metric]
        const w = Math.max(RADIUS * 2, (value / max) * PLOT_W)
        const top = 2 + i * ROW + (ROW - BAR_H) / 2
        return (
          <g key={row.branchId}>
            <title>{`${row.branch}: ${formatFull(value)}`}</title>
            <text x={LABEL_W - 8} y={top + BAR_H / 2} dy="0.32em" textAnchor="end">
              {row.branch}
            </text>
            <path d={barPath(LABEL_W, top, w, BAR_H, RADIUS)} fill="var(--series-1)" />
            <text
              x={LABEL_W + w + 8}
              y={top + BAR_H / 2}
              dy="0.32em"
              className="value-label"
            >
              {formatLabel(value)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
