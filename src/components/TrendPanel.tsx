import type { Category, Region } from '../data/types.ts'
import { dataSource } from '../data/source.ts'
import { useCompanyEvents } from '../hooks/useCompanyEvents.ts'
import { chartEvents, eventsInView } from '../lib/annotations.ts'
import { newId } from '../lib/id.ts'
import type { Metric, RegionSeries } from '../lib/query.ts'
import { EventEditor } from './EventEditor.tsx'
import { RegionLineChart } from './RegionLineChart.tsx'

interface Props {
  /** Every month in the data (the event editor can mark any of them). */
  months: readonly string[]
  /** Months in the date range, which the chart draws. */
  chartMonths: readonly string[]
  series: readonly RegionSeries[]
  /** The metric the chart shows (units for roles without revenue). */
  metric: Metric
  regions: readonly Region[]
  categories: readonly Category[]
  /** Shows the revenue/units switch; off for roles without revenue. */
  canSwitchMetric: boolean
  onMetricChange(metric: Metric): void
  /** Shows the chart events editor (Admin). */
  canAnnotate: boolean
}

/** Monthly trend by region, with the built-in data events and any company events marked on it. */
export function TrendPanel({
  months,
  chartMonths,
  series,
  metric,
  regions,
  categories,
  canSwitchMetric,
  onMetricChange,
  canAnnotate,
}: Props) {
  const companyEvents = useCompanyEvents()
  const events = eventsInView(
    chartEvents(dataSource.events, companyEvents.events),
    regions,
    categories,
  )

  return (
    <section className="panel" aria-labelledby="trend-heading">
      <div className="panel-head">
        <h2 id="trend-heading">Monthly {metric} by region</h2>
        {canSwitchMetric && (
          <fieldset className="segmented small">
            <legend className="sr-only">Chart measure</legend>
            {(['revenue', 'units'] as const).map((m) => (
              <label key={m}>
                <input
                  type="radio"
                  name="measure"
                  value={m}
                  checked={metric === m}
                  onChange={() => onMetricChange(m)}
                />
                <span>{m === 'revenue' ? 'Revenue' : 'Units'}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
      <RegionLineChart months={chartMonths} series={series} metric={metric} events={events} />
      {canAnnotate && (
        <EventEditor
          events={companyEvents.events}
          months={months}
          inRange={chartMonths}
          onAdd={(month, label) => companyEvents.add({ id: newId(), month, label })}
          onRemove={(e) => companyEvents.remove(e.id)}
        />
      )}
    </section>
  )
}
