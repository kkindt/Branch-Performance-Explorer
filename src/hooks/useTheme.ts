import { useEffect, useSyncExternalStore } from 'react'
import { useMediaQuery } from './useMediaQuery.ts'
import { THEME_KEY, parseTheme, resolveTheme, type Theme } from '../lib/theme.ts'

const listeners = new Set<() => void>()
/** Used when storage is blocked, so a choice still lasts until the page reloads. */
let unsaved: Theme | null = null

function readStored(): Theme | null {
  if (unsaved !== null) return unsaved
  try {
    return parseTheme(localStorage.getItem(THEME_KEY))
  } catch {
    return null
  }
}

/** The page theme: the stored choice, else the system setting. Kept on <html data-theme>. */
export function useTheme() {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const stored = useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    readStored,
    () => null,
  )
  const theme = resolveTheme(stored, systemDark)

  // The attribute lives outside React's tree, so keeping it in step is an effect's job.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function setTheme(next: Theme) {
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      unsaved = next
    }
    listeners.forEach((l) => l())
  }

  return { theme, setTheme }
}
