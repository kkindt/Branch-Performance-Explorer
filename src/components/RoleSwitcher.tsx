import { useEffect, useRef, useState } from 'react'
import { ROLES, ROLE_LABELS, ROLE_SUMMARY, type Role } from '../lib/permissions.ts'
import { canLeaveLive, type Session } from '../lib/appMode.ts'

interface Props {
  session: Session
  onRoleChange(role: Role): void
  onGoLive(): void
  onLeaveLive(): void
}

/** In the demo: pick any role, or lock the page to one. Live: the role is fixed and just stated. */
export function RoleSwitcher({ session, onRoleChange, onGoLive, onLeaveLive }: Props) {
  const { role } = session
  if (session.mode === 'live') {
    return (
      <div className="role-switch role-locked">
        <p className="role-label">Role</p>
        <p id="role-current" className="role-current" tabIndex={-1}>
          {ROLE_LABELS[role]}
        </p>
        <p className="role-note">{ROLE_SUMMARY[role]}</p>
        {canLeaveLive(session) && (
          <button type="button" className="btn-quiet small" onClick={onLeaveLive}>
            Switch to demo
          </button>
        )}
      </div>
    )
  }

  return (
    <fieldset className="role-switch">
      <legend>Viewing as</legend>
      <p className="role-hint">Demo: try each role to see what it can do.</p>
      <div className="segmented">
        {ROLES.map((r) => (
          <label key={r}>
            <input
              type="radio"
              name="role"
              value={r}
              checked={role === r}
              onChange={() => onRoleChange(r)}
            />
            <span>{ROLE_LABELS[r]}</span>
          </label>
        ))}
      </div>
      <p className="role-note" aria-live="polite">
        {ROLE_SUMMARY[role]}
        {role === 'viewer' && ' Switch to Analyst to see revenue.'}
      </p>
      <GoLive role={role} onConfirm={onGoLive} />
    </fieldset>
  )
}

function GoLive({ role, onConfirm }: { role: Role; onConfirm(): void }) {
  const [confirming, setConfirming] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const openRef = useRef<HTMLButtonElement>(null)
  const label = ROLE_LABELS[role]

  // Focus follows the step: into the explanation when it opens, back to the button on cancel.
  const wasConfirming = useRef(false)
  useEffect(() => {
    if (confirming) panelRef.current?.focus()
    else if (wasConfirming.current) openRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  if (!confirming) {
    return (
      <button
        ref={openRef}
        type="button"
        className="btn-quiet small go-live"
        onClick={() => setConfirming(true)}
      >
        Go live as {label}
      </button>
    )
  }

  return (
    <div
      ref={panelRef}
      className="go-live-confirm"
      role="group"
      aria-labelledby="go-live-title"
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && setConfirming(false)}
    >
      <p id="go-live-title" className="go-live-title">
        Go live as {label}?
      </p>
      <p>
        The page will work as it would for a client: demo controls and demo wording go away, and
        this browser stays on the {label} role, even after a reload.
        {role === 'admin'
          ? ' As an Admin you can switch back to the demo at any time.'
          : " To return to the demo later, clear this site's data in your browser."}
      </p>
      <div className="go-live-actions">
        <button type="button" className="btn" onClick={onConfirm}>
          Go live
        </button>
        <button type="button" className="btn-quiet" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}
