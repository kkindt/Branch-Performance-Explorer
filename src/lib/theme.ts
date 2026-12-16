export type Theme = 'light' | 'dark'

/** Must match the inline script in index.html, which applies the theme before the first paint. */
export const THEME_KEY = 'report-explorer:theme:v1'

/** A stored choice, or null when there is none (or it's unreadable) and the system setting applies. */
export function parseTheme(raw: string | null): Theme | null {
  return raw === 'light' || raw === 'dark' ? raw : null
}

/** The person's choice wins; without one, follow the system setting. */
export function resolveTheme(stored: Theme | null, systemDark: boolean): Theme {
  return stored ?? (systemDark ? 'dark' : 'light')
}
