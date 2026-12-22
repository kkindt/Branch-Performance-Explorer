import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import { LoadErrorBoundary } from './components/LoadErrorBoundary.tsx'
import { ReportPage } from './components/ReportPage.tsx'
import { SettingsPage } from './components/SettingsPage.tsx'
import { TopBar } from './components/TopBar.tsx'
import { dataSource, getRows, retryRows } from './data/source.ts'
import { usePage } from './hooks/usePage.ts'
import { useReportState } from './hooks/useReportState.ts'
import { useTheme } from './hooks/useTheme.ts'
import { clearLive, loadSession, persistLive, type Session } from './lib/appMode.ts'

export default function App() {
  return (
    <LoadErrorBoundary onRetry={retryRows}>
      <Suspense
        fallback={
          <p className="loading" role="status">
            Loading report data…
          </p>
        }
      >
        <Shell />
      </Suspense>
    </LoadErrorBoundary>
  )
}

/**
 * Who is looking (session and role), how (theme), and which page. The report's state lives
 * here too, above the page switch, so a trip to Settings and back keeps it.
 */
function Shell() {
  const rows = use(getRows())
  const months = useMemo(() => [...new Set(rows.map((r) => r.month))].sort(), [rows])
  const { report, update, views } = useReportState(months)
  const [session, setSession] = useState<Session>(loadSession)
  const { role } = session
  const isLive = session.mode === 'live'
  const { theme, setTheme } = useTheme()
  const page = usePage()

  // Moving between Report and Settings swaps the whole page, so focus goes to the new heading
  // and the tab title follows. Both talk to the DOM, outside React, so this is an effect.
  const pageHeadingRef = useRef<HTMLHeadingElement>(null)
  const shownPage = useRef(page)
  useEffect(() => {
    document.title =
      page === 'settings' ? 'Settings · Branch Performance Explorer' : 'Branch Performance Explorer'
    if (shownPage.current !== page) pageHeadingRef.current?.focus()
    shownPage.current = page
  }, [page])

  function setLive(on: boolean) {
    if (on) persistLive(role)
    else clearLive()
    setSession({ mode: on ? 'live' : 'demo', role, fixed: false })
  }

  return (
    <div className="shell">
      {page === 'report' && (
        <a className="skip-link" href="#table-heading">
          Skip to branch table
        </a>
      )}
      <TopBar page={page} role={role} showDataNote={dataSource.isSynthetic && !isLive} />

      <main className="shell-main">
        {page === 'settings' ? (
          <SettingsPage
            session={session}
            theme={theme}
            onRoleChange={(r) => setSession({ mode: 'demo', role: r, fixed: false })}
            onLiveChange={setLive}
            onThemeChange={setTheme}
            headingRef={pageHeadingRef}
          />
        ) : (
          <ReportPage
            rows={rows}
            months={months}
            role={role}
            report={report}
            update={update}
            views={views}
            headingRef={pageHeadingRef}
          />
        )}
      </main>

      {!isLive && (
        <footer className="site-footer source-link">
          <p>
            <a href="https://github.com/kkindt/Branch-Performance-Explorer">
              Source code and design notes on GitHub
            </a>
          </p>
        </footer>
      )}

      {/* Live pages drop the demo note but never pass invented figures off as real. */}
      {dataSource.isSynthetic && isLive && (
        <footer className="site-footer">
          <p>Sample data: invented branches and figures.</p>
        </footer>
      )}
    </div>
  )
}
