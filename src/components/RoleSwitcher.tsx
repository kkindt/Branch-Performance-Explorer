import { ROLES, ROLE_LABELS, ROLE_SUMMARY, type Role } from '../lib/permissions.ts'

interface Props {
  role: Role
  onChange(role: Role): void
}

export function RoleSwitcher({ role, onChange }: Props) {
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
              onChange={() => onChange(r)}
            />
            <span>{ROLE_LABELS[r]}</span>
          </label>
        ))}
      </div>
      <p className="role-note" aria-live="polite">{ROLE_SUMMARY[role]}</p>
    </fieldset>
  )
}
