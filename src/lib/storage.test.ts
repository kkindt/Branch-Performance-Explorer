import { afterEach, describe, expect, it, vi } from 'vitest'
import { readStored, writeStored } from './storage.ts'

function fakeStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
  }
}

function blockedStorage(): Storage {
  const fail = () => {
    throw new Error('SecurityError')
  }
  return { length: 0, clear: fail, key: fail, getItem: fail, setItem: fail, removeItem: fail }
}

afterEach(() => vi.unstubAllGlobals())

describe('storage guards', () => {
  it('writes, reads and removes', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(readStored('k')).toBeNull()
    expect(writeStored('k', 'v')).toBe(true)
    expect(readStored('k')).toBe('v')
    expect(writeStored('k', null)).toBe(true)
    expect(readStored('k')).toBeNull()
  })

  it('reads nothing and reports a refused write when storage is blocked', () => {
    vi.stubGlobal('localStorage', blockedStorage())
    expect(readStored('k')).toBeNull()
    expect(writeStored('k', 'v')).toBe(false)
    expect(writeStored('k', null)).toBe(false)
  })
})
