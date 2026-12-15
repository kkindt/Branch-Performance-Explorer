import { useState } from 'react'
import {
  loadDefaultViewId,
  loadViews,
  persistDefaultViewId,
  persistViews,
  type SavedView,
} from '../lib/views.ts'

export function useSavedViews() {
  const [views, setViews] = useState<SavedView[]>(loadViews)
  const [storedDefaultId, setStoredDefaultId] = useState<string | null>(loadDefaultViewId)
  // A default that points at a deleted view is simply no default.
  const defaultId = views.some((v) => v.id === storedDefaultId) ? storedDefaultId : null

  function commit(next: SavedView[]) {
    setViews(next)
    persistViews(next)
  }

  function setDefault(id: string | null) {
    setStoredDefaultId(id)
    persistDefaultViewId(id)
  }

  return {
    views,
    defaultId,
    add: (view: SavedView) => commit([...views, view]),
    replace: (view: SavedView) => commit(views.map((v) => (v.id === view.id ? view : v))),
    remove: (id: string) => {
      commit(views.filter((v) => v.id !== id))
      if (id === defaultId) setDefault(null)
    },
    setDefault,
  }
}
