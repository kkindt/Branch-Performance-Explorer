import { useId, useState } from 'react'
import { nameTaken, type SavedView } from '../lib/views.ts'
import { Menu } from './Menu.tsx'

interface Props {
  views: readonly SavedView[]
  defaultId: string | null
  /** The view last applied or saved, if it still exists. */
  activeId: string | null
  /** True when the report no longer matches the applied view. */
  changed: boolean
  canSave: boolean
  canDelete: boolean
  onApply(view: SavedView): void
  onSave(name: string): void
  onUpdate(view: SavedView): void
  onRename(view: SavedView, name: string): void
  onSetDefault(id: string | null): void
  onDelete(view: SavedView): void
}

/** Saved views in a menu; its button names the applied view and says when it has changed. */
export function SavedViews({
  views,
  defaultId,
  activeId,
  changed,
  canSave,
  canDelete,
  onApply,
  onSave,
  onUpdate,
  onRename,
  onSetDefault,
  onDelete,
}: Props) {
  const id = useId()
  const nameId = `${id}-name`
  const renameId = `${id}-rename`
  const [name, setName] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [message, setMessage] = useState('')

  const active = views.find((v) => v.id === activeId) ?? null
  const isRenaming = active !== null && renaming === active.id

  function startRename(view: SavedView) {
    setRenaming(view.id)
    setRenameValue(view.name)
    setMessage('')
  }

  return (
    <Menu
      className="views-menu"
      label="Saved views"
      summary={
        active === null ? (
          'Saved views'
        ) : (
          <>
            <span className="views-current">Saved views: {active.name}</span>
            {changed && <span className="tag tag-changed">Changed</span>}
          </>
        )
      }
    >
      {views.length === 0 ? (
        <p className="muted">
          {canSave
            ? 'Nothing saved yet. Set up filters, sorting and columns, then name the view below.'
            : 'No saved views yet. Saving needs the Regional, Analyst or Admin role.'}
        </p>
      ) : (
        <ul className="view-list">
          {views.map((view) => (
            <li key={view.id} className={view.id === activeId ? 'is-active' : undefined}>
              <button
                type="button"
                className="btn-link"
                aria-current={view.id === activeId ? 'true' : undefined}
                onClick={() => {
                  onApply(view)
                  setRenaming(null)
                  setMessage(`Applied ${view.name}.`)
                }}
              >
                {view.name}
              </button>
              {view.id === defaultId && <span className="tag">Default</span>}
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

      {active && !isRenaming && (
        <div className="view-active">
          <p>
            Showing <strong>{active.name}</strong>
            {changed && <span className="tag tag-changed">Changed</span>}
          </p>
          {changed && (
            <p className="muted small">
              {canSave
                ? 'Update the view to keep these changes, or revert to what was saved.'
                : 'Revert to go back to what was saved.'}
            </p>
          )}
          <div className="view-actions">
            {changed && canSave && (
              <button
                type="button"
                className="btn-quiet small"
                onClick={() => {
                  onUpdate(active)
                  setMessage(`Updated ${active.name}.`)
                }}
              >
                Update view
              </button>
            )}
            {changed && (
              <button
                type="button"
                className="btn-quiet small"
                onClick={() => {
                  onApply(active)
                  setMessage(`Reverted to ${active.name}.`)
                }}
              >
                Revert
              </button>
            )}
            {canSave && (
              <button type="button" className="btn-quiet small" onClick={() => startRename(active)}>
                Rename
              </button>
            )}
            {canSave && (
              <button
                type="button"
                className="btn-quiet small"
                aria-pressed={active.id === defaultId}
                onClick={() => {
                  const makeDefault = active.id !== defaultId
                  onSetDefault(makeDefault ? active.id : null)
                  setMessage(
                    makeDefault
                      ? `${active.name} now opens first.`
                      : `${active.name} is no longer the default.`,
                  )
                }}
              >
                Open by default
              </button>
            )}
          </div>
        </div>
      )}

      {isRenaming && (
        <form
          className="save-form"
          onSubmit={(e) => {
            e.preventDefault()
            const trimmed = renameValue.trim()
            if (!trimmed) {
              setMessage('Enter a name for this view.')
              return
            }
            if (nameTaken(views, trimmed, active.id)) {
              setMessage(`Another view is already called ${trimmed}. Pick a different name.`)
              return
            }
            onRename(active, trimmed)
            setRenaming(null)
            setMessage(`Renamed to ${trimmed}.`)
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            // Cancel the rename only; a second Escape closes the menu.
            e.stopPropagation()
            setRenaming(null)
            e.currentTarget.closest('details')?.querySelector('summary')?.focus()
          }}
        >
          <label htmlFor={renameId}>New name for {active.name}</label>
          <div className="save-row">
            <input
              id={renameId}
              type="text"
              value={renameValue}
              maxLength={60}
              autoFocus
              onChange={(e) => setRenameValue(e.target.value)}
            />
            <button type="submit" className="btn">
              Rename
            </button>
            <button type="button" className="btn-quiet" onClick={() => setRenaming(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {canSave && !isRenaming && (
        <form
          className="save-form"
          onSubmit={(e) => {
            e.preventDefault()
            const trimmed = name.trim()
            if (!trimmed) {
              setMessage('Enter a name before saving this view.')
              return
            }
            if (nameTaken(views, trimmed)) {
              setMessage(`A view called ${trimmed} already exists. Pick another name, or apply it and update it.`)
              return
            }
            onSave(trimmed)
            setName('')
            setMessage(`Saved ${trimmed}.`)
          }}
        >
          <label htmlFor={nameId}>Save as a new view</label>
          <div className="save-row">
            <input
              id={nameId}
              type="text"
              value={name}
              maxLength={60}
              placeholder="View name"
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
    </Menu>
  )
}
