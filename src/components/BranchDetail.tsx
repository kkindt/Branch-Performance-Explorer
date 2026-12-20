import { useEffect, useRef } from 'react'
import { formatCurrency, formatInt, formatPercent, monthLabel } from '../lib/format.ts'
import type { Region } from '../data/types.ts'
import type { BranchSlice, Metric } from '../lib/query.ts'
import { RegionLineChart } from './RegionLineChart.tsx'

interface Props {
  branch: string
  region: Region
  months: readonly BranchSlice[]
  categories: readonly BranchSlice[]
  showRevenue: boolean
  /** The report's chart metric (already units-only for roles without revenue). */
  metric: Metric
  onClose(): void
}

/** Drill-down for one branch: trend line and category mix, beside the month by month table. */
export function BranchDetail({
  branch,
  region,
  months,
  categories,
  showRevenue,
  metric,
  onClose,
}: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Move focus to the panel when it opens or switches branch, so keyboard and screen reader users land on it.
  useEffect(() => {
    headingRef.current?.focus()
  }, [branch])

  return (
    <section
      className="panel branch-detail"
      aria-labelledby="detail-heading"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <div className="panel-head">
        <h2 id="detail-heading" ref={headingRef} tabIndex={-1}>
          {branch} <span className="muted">({region})</span>
        </h2>
        <button type="button" className="btn-quiet" onClick={onClose}>
          Close detail
        </button>
      </div>
      {months.length === 0 ? (
        <p>No rows for this branch in the selected range. Widen the dates or filters to see it.</p>
      ) : (
        <div className="detail-grid">
          <div className="detail-main">
            {months.length > 1 && (
              <div className="detail-chart">
                <RegionLineChart
                  months={months.map((m) => m.key)}
                  series={[
                    {
                      region,
                      name: branch,
                      values: months.map((m) => (metric === 'revenue' ? m.revenue : m.units)),
                    },
                  ]}
                  metric={metric}
                  label={`Monthly ${metric} for ${branch}`}
                  tableNote="The month by month table holds the same numbers."
                />
              </div>
            )}
            <SliceTable
              caption="By product category"
              keyLabel="Category"
              slices={categories}
              showRevenue={showRevenue}
            />
          </div>
          <SliceTable
            className="detail-months"
            caption="Month by month"
            keyLabel="Month"
            slices={months}
            showRevenue={showRevenue}
            formatKey={(k) => monthLabel(k, 'long')}
          />
        </div>
      )}
    </section>
  )
}

function SliceTable({
  caption,
  keyLabel,
  slices,
  showRevenue,
  formatKey = (k) => k,
  className = '',
}: {
  caption: string
  keyLabel: string
  slices: readonly BranchSlice[]
  showRevenue: boolean
  formatKey?: (key: string) => string
  className?: string
}) {
  return (
    <div className={`table-scroll ${className}`.trim()} tabIndex={0} role="region" aria-label={caption}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{keyLabel}</th>
            {showRevenue && (
              <th scope="col" className="num">
                Revenue
              </th>
            )}
            <th scope="col" className="num">
              Units
            </th>
            <th scope="col" className="num">
              On-time
            </th>
            <th scope="col" className="num">
              Returns
            </th>
          </tr>
        </thead>
        <tbody>
          {slices.map((s) => (
            <tr key={s.key}>
              <th scope="row">{formatKey(s.key)}</th>
              {showRevenue && <td className="num">{formatCurrency(s.revenue)}</td>}
              <td className="num">{formatInt(s.units)}</td>
              <td className="num">{formatPercent(s.onTimeRate)}</td>
              <td className="num">{formatPercent(s.returnRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
