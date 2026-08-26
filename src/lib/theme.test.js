import { describe, expect, it } from 'vitest'
import { applyTheme, normalizeThemePreference, persistTheme, readStoredTheme, resolveTheme } from './theme'

describe('theme preferences', () => {
  it('normalizes unknown values to system', () => {
    expect(normalizeThemePreference('sepia')).toBe('system')
    expect(normalizeThemePreference('dark')).toBe('dark')
  })

  it('resolves system against the operating-system preference', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
  })

  it('reads and persists a supported choice', () => {
    const values = new Map()
    const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) }
    persistTheme('dark', storage)
    expect(readStoredTheme(storage)).toBe('dark')
  })

  it('starts new sessions in the cinematic dark theme', () => {
    expect(readStoredTheme({ getItem: () => null })).toBe('dark')
  })

  it('applies the resolved theme before rendering', () => {
    const attributes = new Map()
    const root = { dataset: {}, style: {} }
    const meta = { setAttribute: (name, value) => attributes.set(name, value) }
    const resolved = applyTheme('system', {
      documentRef: { documentElement: root, querySelector: () => meta },
      windowRef: { matchMedia: () => ({ matches: true }) },
    })
    expect(resolved).toBe('dark')
    expect(root.dataset.theme).toBe('dark')
    expect(root.dataset.themePreference).toBe('system')
    expect(attributes.get('content')).toBe('#090a09')
  })
})
