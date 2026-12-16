import type { Ref } from 'react'
import { ROLES, ROLE_LABELS, ROLE_SUMMARY, type Role } from '../lib/permissions.ts'
import { canToggleLive, type Session } from '../lib/appMode.ts'
import type { Theme } from '../lib/theme.ts'

interface Props {
  session: Session
  theme: Theme
  onRoleChange(role: Role): void
  onLiveChange(on: boolean): void
  onThemeChange(theme: Theme): void
  headingRef?: Ref<HTMLHeadingElement>
}

/** Role, appearance and live mode. The heading takes focus when the page opens. */
export function SettingsPage({
  session,
  theme,
  onRoleChange,
  onLiveChange,
  onThemeChange,
  headingRef,
}: Props) {
  const { role } = session
  const isLive = session.mode === 'live'
  const label = ROLE_LABELS[role]

  return (
    <section className="settings" aria-labelledby="settings-heading">
      <h1 id="settings-heading" ref={headingRef} tabIndex={-1}>
        Settings
      </h1>
      <div className="panel settings-panel">
        <section aria-labelledby="role-heading">
          <h2 id="role-heading">Role</h2>
          {session.fixed ? (
            <p className="muted">
              This page is set up for the {label} role. {ROLE_SUMMARY[role]}
            </p>
          ) : (
            <>
              <p className="muted">
                {isLive
                  ? `Locked to ${label} while live mode is on. Turn live mode off below to pick another role.`
                  : 'There is no sign-in here. Choosing a role stands in for signing in, and changes the data and actions on every page.'}
              </p>
              <label className="field-label" htmlFor="role-select">
                View as
              </label>
              <select
                id="role-select"
                className="settings-select"
                value={role}
                disabled={isLive}
                onChange={(e) => onRoleChange(e.target.value as Role)}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <p className="role-note" aria-live="polite">
                {ROLE_SUMMARY[role]}
                {role === 'viewer' && !isLive && ' Switch to Analyst to see revenue.'}
              </p>
            </>
          )}
        </section>

        <section aria-labelledby="appearance-heading">
          <h2 id="appearance-heading">Appearance</h2>
          <p className="muted">Your choice is kept in this browser.</p>
          <label className="switch">
            <input
              type="checkbox"
              role="switch"
              checked={theme === 'dark'}
              onChange={(e) => onThemeChange(e.target.checked ? 'dark' : 'light')}
            />
            <span>Dark theme</span>
          </label>
        </section>

        {canToggleLive(session) && (
          <section aria-labelledby="live-heading">
            <h2 id="live-heading">Live mode</h2>
            <p className="muted">
              Live mode shows the report as a client would use it: the role is locked to the one you
              have now ({label}), and placeholder notices and sample controls are hidden. It stays
              on after a reload, and you can turn it off here at any time.
            </p>
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={isLive}
                onChange={(e) => onLiveChange(e.target.checked)}
              />
              <span>Live mode</span>
            </label>
          </section>
        )}
      </div>
    </section>
  )
}
