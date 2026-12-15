import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { REGIONS, type Region } from '../data/types.ts'
import {
  formatCompact,
  formatCurrency,
  formatCurrencyCompact,
  formatInt,
  monthLabel,
} from '../lib/format.ts'
import type { Metric, RegionSeries } from '../lib/query.ts'

interface Props {
  months: readonly string[]
  series: readonly RegionSeries[]
  metric: Metric
}

const W = 720
const H = 300
const M = { top: 12, right: 16, bottom: 36, left: 52 }
const PLOT_W = W - M.left - M.right
const PLOT_H = H - M.top - M.bottom

/** A region keeps its color whatever else is filtered in or out. */
const colorOf = (region: Region) => `var(--series-${REGIONS.indexOf(region) + 1})`

function niceScale(max: number): { step: number; top: number } {
  if (max <= 0) return { step: 1, top: 4 }
  const raw = max / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / magnitude
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10
  const step = nice * magnitude
  return { step, top: step * 4 }
}

export function RegionLineChart({ months, series, metric }: Props) {
  const descriptionId = useId()
  const [active, setActive] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')

  const n = months.length
  const max = Math.max(0, ...series.flatMap((s) => s.values))
  const { step, top } = niceScale(max)
  const x = (i: number) => M.left + (n > 1 ? (i / (n - 1)) * PLOT_W : PLOT_W / 2)
  const y = (v: number) => M.top + PLOT_H - (v / top) * PLOT_H
  const formatTick = metric === 'revenue' ? formatCurrencyCompact : formatCompact
  const formatValue = metric === 'revenue' ? formatCurrency : formatInt
  const labelEvery = Math.max(1, Math.ceil(n / 6))
  const ticks = [0, 1, 2, 3, 4].map((k) => k * step)

  function describe(i: number): string {
    const parts = series.map((s) => `${s.region} ${formatValue(s.values[i])}`)
    return `${monthLabel(months[i], 'long')}: ${parts.join(', ')}`
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    const raw = n > 1 ? Math.round(((px - M.left) / PLOT_W) * (n - 1)) : 0
    setAnnouncement('')
    setActive(Math.min(n - 1, Math.max(0, raw)))
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const current = active ?? n - 1
    let next: number | null = null
    if (e.key === 'ArrowRight') next = Math.min(n - 1, current + 1)
    else if (e.key === 'ArrowLeft') next = Math.max(0, current - 1)
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = n - 1
    else if (e.key === 'Escape') {
      setActive(null)
      setAnnouncement('')
      return
    }
    if (next === null) return
    e.preventDefault()
    setActive(next)
    setAnnouncement(describe(next))
  }

  const flip = active !== null && x(active) / W > 0.6

  return (
    <div>
      <div
        className="chart-frame"
        tabIndex={0}
        role="group"
        aria-label="Monthly trend by region"
        aria-describedby={descriptionId}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? n - 1)}
        onBlur={() => {
          setActive(null)
          setAnnouncement('')
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={W - M.right}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? 'axis-line' : 'grid-line'}
              />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {formatTick(t)}
              </text>
            </g>
          ))}

          {months.map((m, i) =>
            i % labelEvery === 0 ? (
              // Sits low enough to clear the zero tick label, even with the larger phone text.
              <text key={m} x={x(i)} y={H - 2} textAnchor="middle">
                {monthLabel(m)}
              </text>
            ) : null,
          )}

          {series.map((s) => (
            <path
              key={s.region}
              className="series-line"
              stroke={colorOf(s.region)}
              d={s.values
                .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
                .join(' ')}
            />
          ))}

          {active !== null && (
            <g>
              <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + PLOT_H} className="axis-line" />
              {series.map((s) => (
                <circle
                  key={s.region}
                  cx={x(active)}
                  cy={y(s.values[active])}
                  r={4}
                  className="series-dot"
                  fill={colorOf(s.region)}
                />
              ))}
            </g>
          )}
        </svg>

        {active !== null && (
          <div
            className={`tooltip${flip ? ' flip' : ''}`}
            style={{ left: `${(x(active) / W) * 100}%` }}
          >
            <p className="tooltip-title">{monthLabel(months[active], 'long')}</p>
            <ul>
              {series.map((s) => (
                <li key={s.region}>
                  <span className="swatch" style={{ background: colorOf(s.region) }} />
                  <span>{s.region}</span>
                  <span className="tooltip-value">{formatValue(s.values[active])}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p id={descriptionId} className="sr-only">
        Line chart of monthly {metric} for each selected region. Use the left and right arrow keys
        to read one month at a time. The branch table below holds the same totals.
      </p>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <ul className="legend">
        {series.map((s) => (
          <li key={s.region}>
            <span className="swatch" style={{ background: colorOf(s.region) }} />
            {s.region}
          </li>
        ))}
      </ul>
    </div>
  )
}
