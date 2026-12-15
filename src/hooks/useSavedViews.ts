import { useState } from 'react'
import { loadViews, persistViews, type SavedView } from '../lib/views.ts'

export function useSavedViews() {
  const [views, setViews] = useState<SavedView[]>(loadViews)

  function commit(next: SavedView[]) {
    setViews(next)
    persistViews(next)
  }

  return {
    views,
    add: (view: SavedView) => commit([...views, view]),
    remove: (id: string) => commit(views.filter((v) => v.id !== id)),
  }
}
