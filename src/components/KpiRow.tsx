export interface Kpi {
  label: string
  value: string
}

export function KpiRow({ items }: { items: readonly Kpi[] }) {
  return (
    <dl className="kpis">
      {items.map((item) => (
        <div key={item.label} className="kpi">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
