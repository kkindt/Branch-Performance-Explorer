import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  /** What the button says. */
  summary: ReactNode
  /** Names the group of controls inside. */
  label: string
  className?: string
  children: ReactNode
}

/** A button that opens a small panel. Escape or a click outside closes it. */
export function Menu({ summary, label, className = '', children }: Props) {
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
      className={`menu ${className}`.trim()}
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
      <summary>{summary}</summary>
      <div className="menu-body" role="group" aria-label={label}>
        {children}
      </div>
    </details>
  )
}
