import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { REGIONS, type DataEvent, type Region } from '../data/types.ts'
import { metricFormats, monthLabel } from '../lib/format.ts'
import type { Metric, RegionSeries } from '../lib/query.ts'
import { useMediaQuery } from '../hooks/useMediaQuery.ts'

interface Props {
  months: readonly string[]
  series: readonly RegionSeries[]
  metric: Metric
  /** Events already filtered to the ones relevant to what's in view. */
  events?: readonly DataEvent[]
  /** Accessible name of the chart. */
  label?: string
  /** Last sentence of the screen reader description: where the same numbers live as a table. */
  tableNote?: string
}

/**
 * Wide layout, and a narrower, taller one for phones so text and lines aren't shrunk to a sliver.
 * `lane` is the height of one event label; the labels stack above the plot, clear of the lines.
 */
const LAYOUTS = {
  wide: { W: 720, H: 300, M: { top: 12, right: 56, bottom: 36, left: 52 }, xLabels: 6, lane: 16 },
  compact: { W: 400, H: 300, M: { top: 12, right: 50, bottom: 34, left: 50 }, xLabels: 4, lane: 20 },
} as const

const nameOf = (s: RegionSeries) => s.name ?? s.region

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

export function RegionLineChart({
  months,
  series,
  metric,
  events = [],
  label = 'Monthly trend by region',
  tableNote = 'The branch table below holds the same totals.',
}: Props) {
  const descriptionId = useId()
  const [active, setActive] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const compact = useMediaQuery('(max-width: 640px)')
  const layout = LAYOUTS[compact ? 'compact' : 'wide']
  const { W, xLabels, lane } = layout

  // In month order, so a label that reads rightwards never sits on a later event's line.
  const markers = events
    .map((e) => ({ ...e, index: months.indexOf(e.month) }))
    .filter((e) => e.index >= 0)
    .sort((a, b) => a.index - b.index)
  const eventsAt = (i: number) => markers.filter((e) => e.index === i).map((e) => e.label)

  // Event labels add height above the plot instead of taking it from the plot.
  const labelBand = markers.length * lane
  const H = layout.H + labelBand
  const M = { ...layout.M, top: layout.M.top + labelBand }
  const PLOT_W = W - M.left - M.right
  const PLOT_H = H - M.top - M.bottom

  const n = months.length
  const max = Math.max(0, ...series.flatMap((s) => s.values))
  const { step, top } = niceScale(max)
  const x = (i: number) => M.left + (n > 1 ? (i / (n - 1)) * PLOT_W : PLOT_W / 2)
  const y = (v: number) => M.top + PLOT_H - (v / top) * PLOT_H
  const { short: formatTick, full: formatValue } = metricFormats(metric)
  const labelEvery = Math.max(1, Math.ceil(n / xLabels))
  const ticks = [0, 1, 2, 3, 4].map((k) => k * step)

  // Direct labels at the end of each line, nudged apart so they never overlap.
  const LABEL_GAP = 13
  // One line needs no direct label: the legend names it, and a branch name can outrun the margin.
  const endLabels =
    n === 0 || series.length < 2
      ? []
      : series
          .map((s) => ({ region: s.region, name: nameOf(s), y: y(s.values[n - 1]) }))
          .sort((a, b) => a.y - b.y)
  for (let i = 1; i < endLabels.length; i++) {
    endLabels[i].y = Math.max(endLabels[i].y, endLabels[i - 1].y + LABEL_GAP)
  }
  const overflow = endLabels.length > 0 ? endLabels[endLabels.length - 1].y - (M.top + PLOT_H) : 0
  if (overflow > 0) for (const l of endLabels) l.y -= overflow

  function describe(i: number): string {
    const parts = series.map((s) => `${nameOf(s)} ${formatValue(s.values[i])}`)
    const notes = eventsAt(i)
    return `${monthLabel(months[i], 'long')}: ${parts.join(', ')}${notes.length ? `. ${notes.join('. ')}.` : ''}`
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
        aria-label={label}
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
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`chart-svg${compact ? ' compact' : ''}`}
          aria-hidden="true"
        >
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

          {markers.map((e, k) => {
            // Labels in the right part of the chart read leftwards so they stay inside it.
            const right = x(e.index) / W > 0.6
            return (
              <g key={`${e.month}-${e.label}`} className="event-marker">
                <line x1={x(e.index)} x2={x(e.index)} y1={k * lane} y2={M.top + PLOT_H} />
                <text
                  x={x(e.index) + (right ? -6 : 6)}
                  y={k * lane}
                  dy="0.9em"
                  textAnchor={right ? 'end' : 'start'}
                >
                  {e.label}
                </text>
              </g>
            )
          })}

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

          <g className="line-labels" aria-hidden="true">
            {endLabels.map((l) => (
              <text key={l.region} x={x(n - 1) + 6} y={l.y} dy="0.32em">
                {l.name}
              </text>
            ))}
          </g>

          {active !== null && (
            <g>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={M.top}
                y2={M.top + PLOT_H}
                className="axis-line"
              />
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
            {eventsAt(active).map((label) => (
              <p key={label} className="tooltip-event">
                {label}
              </p>
            ))}
            <ul>
              {series.map((s) => (
                <li key={s.region}>
                  <span className="swatch" style={{ background: colorOf(s.region) }} />
                  <span>{nameOf(s)}</span>
                  <span className="tooltip-value">{formatValue(s.values[active])}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p id={descriptionId} className="sr-only">
        Line chart of monthly {metric}
        {series.length === 1 ? ` for ${nameOf(series[0])}` : ' for each selected region'}. Use the
        left and right arrow keys to read one month at a time. {tableNote}
        {markers.length > 0 &&
          ` Marked events: ${markers.map((e) => `${e.label}, ${monthLabel(e.month, 'long')}`).join('; ')}.`}
      </p>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <ul className="legend">
        {series.map((s) => (
          <li key={s.region}>
            <span className="swatch" style={{ background: colorOf(s.region) }} />
            {nameOf(s)}
          </li>
        ))}
      </ul>
    </div>
  )
}
