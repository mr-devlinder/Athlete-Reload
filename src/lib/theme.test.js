import { describe, expect, it } from 'vitest'
import { applyTheme, normalizeThemePreference, persistTheme, readStoredTheme, resolveTheme } from './theme'

describe('theme preferences', () => {
  it('normalizes unknown values to light', () => {
    expect(normalizeThemePreference('sepia')).toBe('light')
    expect(normalizeThemePreference('dark')).toBe('dark')
  })

  it('resolves only the light and dark themes', () => {
    expect(resolveTheme('dark')).toBe('dark')
    expect(resolveTheme('system')).toBe('light')
  })

  it('reads and persists a supported choice', () => {
    const values = new Map()
    const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) }
    persistTheme('dark', storage)
    expect(readStoredTheme(storage)).toBe('dark')
  })

  it('starts new sessions in the light theme', () => {
    expect(readStoredTheme({ getItem: () => null })).toBe('light')
  })

  it('applies the theme before rendering', () => {
    const attributes = new Map()
    const root = { dataset: {}, style: {} }
    const meta = { setAttribute: (name, value) => attributes.set(name, value) }
    const resolved = applyTheme('dark', {
      documentRef: { documentElement: root, querySelector: () => meta },
    })
    expect(resolved).toBe('dark')
    expect(root.dataset.theme).toBe('dark')
    expect(root.dataset.themePreference).toBe('dark')
    expect(attributes.get('content')).toBe('#090a09')
  })
})
