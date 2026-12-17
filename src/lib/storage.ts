/**
 * Local storage can be blocked (private modes, strict settings) or full, so every read and
 * write goes through these guards. Everything kept here is a convenience: the report still
 * works when storage fails.
 */

/** The stored text, or null when there is none or storage can't be read. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Stores the text, or removes the key for null. Returns false when storage refused. */
export function writeStored(key: string, value: string | null): boolean {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
