import type { Column } from '../lib/columns.ts'
import type { ColumnKey } from '../lib/query.ts'

interface Props {
  columns: readonly Column[]
  hidden: readonly ColumnKey[]
  onToggle(key: ColumnKey): void
}

export function ColumnPicker({ columns, hidden, onToggle }: Props) {
  return (
    <details className="menu">
      <summary>Columns</summary>
      <div className="menu-body" role="group" aria-label="Visible columns">
        {columns
          .filter((c) => c.hideable)
          .map((c) => (
            <label key={c.key} className="check">
              <input
                type="checkbox"
                checked={!hidden.includes(c.key)}
                onChange={() => onToggle(c.key)}
              />
              <span>{c.label}</span>
            </label>
          ))}
      </div>
    </details>
  )
}
