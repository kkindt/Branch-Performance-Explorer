import { describe, expect, it } from 'vitest'
import {
  canLeaveLive,
  parseStoredSession,
  resolveSession,
  serializeSession,
} from './appMode.ts'

describe('parseStoredSession', () => {
  it('reads a live lock back', () => {
    expect(parseStoredSession(serializeSession('regional'))).toEqual({
      mode: 'live',
      role: 'regional',
      fixed: false,
    })
  })

  it('treats missing, broken or non-live values as no lock', () => {
    expect(parseStoredSession(null)).toBeNull()
    expect(parseStoredSession('')).toBeNull()
    expect(parseStoredSession('{not json')).toBeNull()
    expect(parseStoredSession('null')).toBeNull()
    expect(parseStoredSession('{"mode":"demo","role":"admin"}')).toBeNull()
  })

  it('falls back to Viewer when a live lock names an unknown role', () => {
    expect(parseStoredSession('{"mode":"live","role":"owner"}')?.role).toBe('viewer')
    expect(parseStoredSession('{"mode":"live"}')?.role).toBe('viewer')
  })
})

describe('resolveSession', () => {
  it('starts in the demo as Analyst with nothing set', () => {
    expect(resolveSession({}, null)).toEqual({ mode: 'demo', role: 'analyst', fixed: false })
  })

  it('uses a stored live lock', () => {
    expect(resolveSession({}, serializeSession('viewer'))).toEqual({
      mode: 'live',
      role: 'viewer',
      fixed: false,
    })
  })

  it('lets a live build win over the browser and fixes the mode', () => {
    expect(resolveSession({ mode: 'live', role: 'regional' }, serializeSession('admin'))).toEqual({
      mode: 'live',
      role: 'regional',
      fixed: true,
    })
  })

  it('gives a live build without a valid role the least access', () => {
    expect(resolveSession({ mode: 'live' }, null).role).toBe('viewer')
    expect(resolveSession({ mode: 'live', role: 'superuser' }, null).role).toBe('viewer')
  })

  it('ignores build settings that are not live', () => {
    expect(resolveSession({ mode: 'demo', role: 'admin' }, null).mode).toBe('demo')
  })
})

describe('canLeaveLive', () => {
  it('lets only an Admin leave a browser-set live session', () => {
    expect(canLeaveLive({ mode: 'live', role: 'admin', fixed: false })).toBe(true)
    expect(canLeaveLive({ mode: 'live', role: 'analyst', fixed: false })).toBe(false)
    expect(canLeaveLive({ mode: 'live', role: 'admin', fixed: true })).toBe(false)
    expect(canLeaveLive({ mode: 'demo', role: 'admin', fixed: false })).toBe(false)
  })
})
