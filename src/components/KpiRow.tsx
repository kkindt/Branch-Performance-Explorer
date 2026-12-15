export interface Kpi {
  label: string
  value: string
  /** Change against the previous period, in words, e.g. "Up 4.2% on previous 12 months". */
  change?: string
}

export function KpiRow({ items }: { items: readonly Kpi[] }) {
  return (
    <dl className="kpis">
      {items.map((item) => (
        <div key={item.label} className="kpi">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
          {item.change !== undefined && (
            <dd className="kpi-change">
              <span aria-hidden="true">{arrow(item.change)} </span>
              {item.change}
            </dd>
          )}
        </div>
      ))}
    </dl>
  )
}

function arrow(change: string): string {
  if (change.startsWith('Up')) return '▲'
  if (change.startsWith('Down')) return '▼'
  return '–'
}
