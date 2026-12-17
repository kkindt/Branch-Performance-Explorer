import type { Page } from '../hooks/usePage.ts'
import { ROLE_LABELS, type Role } from '../lib/permissions.ts'

interface Props {
  page: Page
  role: Role
  /** The demo's placeholder-data note. Live pages leave it out (they show a footer instead). */
  showDataNote: boolean
}

const PAGES: { page: Page; label: string }[] = [
  { page: 'report', label: 'Report' },
  { page: 'settings', label: 'Settings' },
]

/** Brand, page tabs, and in the demo a note that the data is invented, with the current role. */
export function TopBar({ page, role, showDataNote }: Props) {
  return (
    <header className="topbar">
      <div className="topbar-row">
        <span className="brand">Branch Performance Explorer</span>
        <nav aria-label="Pages">
          <ul className="tabs">
            {PAGES.map((p) => (
              <li key={p.page}>
                <a href={`#${p.page}`} aria-current={page === p.page ? 'page' : undefined}>
                  {p.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {showDataNote && (
        <p className="data-note">
          Placeholder data: invented branches and figures, generated in your browser. None of it is
          real. Viewing as <strong>{ROLE_LABELS[role]}</strong>.
          {page === 'report' && (
            <>
              {' '}
              <a href="#settings">Change role</a>
            </>
          )}
        </p>
      )}
    </header>
  )
}
