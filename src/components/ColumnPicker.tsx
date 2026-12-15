import { useEffect, useRef, useState } from 'react'
import type { Column } from '../lib/columns.ts'
import type { ColumnKey } from '../lib/query.ts'

interface Props {
  columns: readonly Column[]
  hidden: readonly ColumnKey[]
  onToggle(key: ColumnKey): void
}

export function ColumnPicker({ columns, hidden, onToggle }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDetailsElement>(null)

  // Subscribing to outside clicks is a side effect, not derived state, so it belongs in an effect.
  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  return (
    <details
      ref={ref}
      className="menu"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault()
          setOpen(false)
          ref.current?.querySelector('summary')?.focus()
        }
      }}
    >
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
