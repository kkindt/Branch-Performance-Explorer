import { ROLES, type Role } from './permissions.ts'

/**
 * Demo mode lets anyone try every role. Live mode is how the app would run for a client:
 * one role, no demo controls or demo wording.
 */
export type AppMode = 'demo' | 'live'

/**
 * Who is using the page and how. This is the seam where a real deployment plugs in sign-in:
 * the role would come from the identity provider instead of the browser or the build.
 */
export interface Session {
  mode: AppMode
  role: Role
  /** Set by the build, so the page offers no way to switch mode. */
  fixed: boolean
}

export const DEMO_ROLE: Role = 'analyst'
/** Least privilege: a live session with a missing or unknown role sees the least. */
export const FALLBACK_ROLE: Role = 'viewer'

const STORAGE_KEY = 'report-explorer:mode:v1'

function asRole(value: unknown): Role {
  return ROLES.includes(value as Role) ? (value as Role) : FALLBACK_ROLE
}

/** Reads a stored live lock. Anything unreadable means demo; a live lock with a bad role falls back to Viewer. */
export function parseStoredSession(raw: string | null): Session | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const v = parsed as Record<string, unknown>
    if (v.mode !== 'live') return null
    return { mode: 'live', role: asRole(v.role), fixed: false }
  } catch {
    return null
  }
}

export function serializeSession(role: Role): string {
  return JSON.stringify({ mode: 'live', role })
}

export interface BuildSettings {
  /** `VITE_APP_MODE`: "live" ships a build that starts live with no toggle. */
  mode?: string
  /** `VITE_APP_ROLE`: the role for a live build. */
  role?: string
}

/** A live build wins over the browser; then a stored live lock; otherwise the demo. */
export function resolveSession(build: BuildSettings, stored: string | null): Session {
  if (build.mode === 'live') return { mode: 'live', role: asRole(build.role), fixed: true }
  return parseStoredSession(stored) ?? { mode: 'demo', role: DEMO_ROLE, fixed: false }
}

/** Only an Admin in a browser-set live session can switch back to the demo. */
export function canLeaveLive(session: Session): boolean {
  return session.mode === 'live' && !session.fixed && session.role === 'admin'
}

const buildSettings: BuildSettings = {
  mode: import.meta.env?.VITE_APP_MODE,
  role: import.meta.env?.VITE_APP_ROLE,
}

/** Storage can be blocked, so every access is guarded. */
export function loadSession(): Session {
  let stored: string | null = null
  try {
    stored = localStorage.getItem(STORAGE_KEY)
  } catch {
    // No storage: the demo still works.
  }
  return resolveSession(buildSettings, stored)
}

export function persistLive(role: Role): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeSession(role))
  } catch {
    // Without storage the lock lasts until the page reloads.
  }
}

export function clearLive(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing stored, nothing to clear.
  }
}
