import { useId, useState } from 'react'
import {
  MAX_LABEL_LENGTH,
  cleanLabel,
  eventProblem,
  type CompanyEvent,
} from '../lib/annotations.ts'
import { monthLabel } from '../lib/format.ts'

interface Props {
  events: readonly CompanyEvent[]
  /** Every month in the data, oldest first. */
  months: readonly string[]
  /** Months the chart shows now; events outside them are listed but not drawn. */
  inRange: readonly string[]
  onAdd(month: string, label: string): void
  onRemove(event: CompanyEvent): void
}

/** Admin only: add and remove company event labels on the trend chart. */
export function EventEditor({ events, months, inRange, onAdd, onRemove }: Props) {
  const id = useId()
  const [month, setMonth] = useState(inRange[inRange.length - 1] ?? months[months.length - 1])
  const [label, setLabel] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [status, setStatus] = useState('')

  return (
    <details className="event-editor">
      <summary>
        Chart events <span className="muted">({events.length})</span>
      </summary>
      <div className="event-body">
        <p className="muted">
          Mark company events, like a promotion or a price change, on the trend chart. They show for
          every role and stay in this browser.
        </p>

        {events.length > 0 && (
          <ul className="event-list" aria-label="Added events">
            {events.map((e) => (
              <li key={e.id}>
                <span>
                  <strong>{monthLabel(e.month, 'long')}</strong> {e.label}
                  {!inRange.includes(e.month) && (
                    <span className="muted"> (outside the date range)</span>
                  )}
                </span>
                <button
                  type="button"
                  className="btn-link"
                  aria-label={`Remove ${e.label}, ${monthLabel(e.month, 'long')}`}
                  onClick={() => {
                    onRemove(e)
                    setStatus(`Removed ${e.label}.`)
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          className="event-form"
          aria-label="Add a chart event"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            const next = eventProblem(events, month, label)
            setProblem(next)
            if (next !== null) {
              setStatus('')
              return
            }
            onAdd(month, label)
            setStatus(`Added ${cleanLabel(label)} to ${monthLabel(month, 'long')}.`)
            setLabel('')
          }}
        >
          <div className="field">
            <label htmlFor={`${id}-month`}>Month</label>
            <select id={`${id}-month`} value={month} onChange={(e) => setMonth(e.target.value)}>
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m, 'long')}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}-label`}>Label</label>
            <input
              id={`${id}-label`}
              type="text"
              value={label}
              placeholder="e.g. Spring promo starts"
              aria-invalid={problem !== null}
              aria-describedby={`${id}-hint`}
              onChange={(e) => {
                setLabel(e.target.value)
                if (problem !== null) setProblem(null)
              }}
            />
          </div>
          <button type="submit" className="btn">
            Add event
          </button>
          <p id={`${id}-hint`} className={problem === null ? 'field-hint' : 'field-error'}>
            {problem ?? `Up to ${MAX_LABEL_LENGTH} characters.`}
          </p>
        </form>
        <p className="sr-only" role="status">
          {status}
        </p>
      </div>
    </details>
  )
}
