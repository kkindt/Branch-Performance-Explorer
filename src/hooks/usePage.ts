import { useSyncExternalStore } from 'react'

export type Page = 'report' | 'settings'

/** Which page is showing, read from the URL hash so links, Back and reload all work. */
export function usePage(): Page {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener('hashchange', onChange)
      return () => window.removeEventListener('hashchange', onChange)
    },
    () => (window.location.hash === '#settings' ? 'settings' : 'report'),
    () => 'report',
  )
}
