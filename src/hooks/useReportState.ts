import { useState } from 'react'
import { newId } from '../lib/id.ts'
import {
  defaultReportState,
  parseReportState,
  sameView,
  serializeReportState,
  viewStateOf,
  type ReportState,
} from '../lib/reportState.ts'
import { toSavedView, viewStateOfSaved, type SavedView } from '../lib/views.ts'
import { useSavedViews } from './useSavedViews.ts'

/**
 * The report's state (filters, sort, columns, page, open branch...) and the saved views that
 * store it. Every change goes through `update`, so the URL always matches the report on screen.
 * Lives above the page switch, so a visit to Settings keeps the applied view.
 */
export function useReportState(months: readonly string[]) {
  const saved = useSavedViews()

  // A link opens exactly what it describes. With no link state, the default saved view opens.
  const [initial] = useState(() => {
    const preferred = saved.views.find((v) => v.id === saved.defaultId)
    if (window.location.search !== '' || !preferred) {
      return { report: parseReportState(window.location.search, months), viewId: null }
    }
    const report: ReportState = { ...defaultReportState(months), ...viewStateOfSaved(preferred) }
    return { report, viewId: preferred.id }
  })
  const [report, setReport] = useState<ReportState>(initial.report)
  const [activeViewId, setActiveViewId] = useState<string | null>(initial.viewId)

  function update(patch: Partial<ReportState>) {
    const next = { ...report, ...patch }
    setReport(next)
    const { pathname, hash } = window.location
    window.history.replaceState(null, '', `${pathname}${serializeReportState(next, months)}${hash}`)
  }

  // "Changed" is derived by comparing with what's on screen, so undoing by hand clears it.
  const activeView = saved.views.find((v) => v.id === activeViewId) ?? null
  const viewChanged =
    activeView !== null && !sameView(viewStateOfSaved(activeView), viewStateOf(report))

  const views = {
    list: saved.views,
    defaultId: saved.defaultId,
    active: activeView,
    changed: viewChanged,
    apply(view: SavedView) {
      update({ ...viewStateOfSaved(view), page: 0 })
      setActiveViewId(view.id)
    },
    saveAs(name: string) {
      const view = toSavedView(newId(), name, viewStateOf(report))
      saved.add(view)
      setActiveViewId(view.id)
    },
    /** Overwrites a view with what's on screen now. */
    updateFromReport(view: SavedView) {
      saved.replace(toSavedView(view.id, view.name, viewStateOf(report)))
    },
    rename: (view: SavedView, name: string) => saved.replace({ ...view, name }),
    setDefault: saved.setDefault,
    remove: (view: SavedView) => saved.remove(view.id),
  }

  return { report, update, views }
}

export type SavedViewActions = ReturnType<typeof useReportState>['views']
