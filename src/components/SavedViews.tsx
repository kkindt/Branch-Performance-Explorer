import { useId, useState } from 'react'
import type { SavedView } from '../lib/views.ts'

interface Props {
  views: readonly SavedView[]
  canSave: boolean
  canDelete: boolean
  onApply(view: SavedView): void
  onSave(name: string): void
  onDelete(view: SavedView): void
}

export function SavedViews({ views, canSave, canDelete, onApply, onSave, onDelete }: Props) {
  const nameId = useId()
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')

  return (
    <section className="panel views" aria-labelledby={`${nameId}-heading`}>
      <h2 id={`${nameId}-heading`}>Saved views</h2>

      {views.length === 0 ? (
        <p className="muted">
          {canSave
            ? 'Nothing saved yet. Set up filters, sorting and columns, then name the view below.'
            : 'No saved views yet. Saving needs the Analyst or Admin role.'}
        </p>
      ) : (
        <ul className="view-list">
          {views.map((view) => (
            <li key={view.id}>
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  onApply(view)
                  setMessage(`Applied ${view.name}.`)
                }}
              >
                {view.name}
              </button>
              {canDelete && (
                <button
                  type="button"
                  className="btn-icon"
                  aria-label={`Delete ${view.name}`}
                  onClick={() => {
                    onDelete(view)
                    setMessage(`Deleted ${view.name}.`)
                  }}
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canSave && (
        <form
          className="save-form"
          onSubmit={(e) => {
            e.preventDefault()
            const trimmed = name.trim()
            if (!trimmed) {
              setMessage('Enter a name before saving this view.')
              return
            }
            onSave(trimmed)
            setName('')
            setMessage(`Saved ${trimmed}.`)
          }}
        >
          <label htmlFor={nameId}>View name</label>
          <div className="save-row">
            <input
              id={nameId}
              type="text"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="btn">
              Save view
            </button>
          </div>
        </form>
      )}

      <p className="muted" role="status">
        {message}
      </p>
    </section>
  )
}
