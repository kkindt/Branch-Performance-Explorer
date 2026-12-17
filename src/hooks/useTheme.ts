import { useEffect, useSyncExternalStore } from 'react'
import { useMediaQuery } from './useMediaQuery.ts'
import { readStored, writeStored } from '../lib/storage.ts'
import { THEME_KEY, parseTheme, resolveTheme, type Theme } from '../lib/theme.ts'

const listeners = new Set<() => void>()
/** Used when storage is blocked, so a choice still lasts until the page reloads. */
let unsaved: Theme | null = null

function storedTheme(): Theme | null {
  return unsaved ?? parseTheme(readStored(THEME_KEY))
}

/** The page theme: the stored choice, else the system setting. Kept on <html data-theme>. */
export function useTheme() {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const stored = useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    storedTheme,
    () => null,
  )
  const theme = resolveTheme(stored, systemDark)

  // The attribute lives outside React's tree, so keeping it in step is an effect's job.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function setTheme(next: Theme) {
    if (!writeStored(THEME_KEY, next)) unsaved = next
    listeners.forEach((l) => l())
  }

  return { theme, setTheme }
}
