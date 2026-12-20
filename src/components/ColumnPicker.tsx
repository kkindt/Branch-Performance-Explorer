import type { Column } from '../lib/columns.ts'
import type { ColumnKey } from '../lib/query.ts'
import { Menu } from './Menu.tsx'

interface Props {
  columns: readonly Column[]
  hidden: readonly ColumnKey[]
  onToggle(key: ColumnKey): void
}

export function ColumnPicker({ columns, hidden, onToggle }: Props) {
  return (
    <Menu summary="Columns" label="Visible columns">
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
    </Menu>
  )
}
