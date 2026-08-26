export const THEME_STORAGE_KEY = 'athlete-reload-theme'
export const themePreferences = ['light', 'dark']

export function normalizeThemePreference(value) {
  return themePreferences.includes(value) ? value : 'light'
}

export function resolveTheme(preference) {
  return normalizeThemePreference(preference)
}

export function readStoredTheme(storage = globalThis.localStorage) {
  try {
    const stored = storage?.getItem(THEME_STORAGE_KEY)
    return stored == null ? 'light' : normalizeThemePreference(stored)
  } catch {
    return 'light'
  }
}

export function persistTheme(preference, storage = globalThis.localStorage) {
  const normalized = normalizeThemePreference(preference)
  try {
    storage?.setItem(THEME_STORAGE_KEY, normalized)
  } catch {
    // Storage may be unavailable in privacy-restricted browser contexts.
  }
  return normalized
}

export function applyTheme(preference, { documentRef = globalThis.document } = {}) {
  const normalized = normalizeThemePreference(preference)
  const resolved = resolveTheme(normalized)
  const root = documentRef?.documentElement

  if (root) {
    root.dataset.theme = resolved
    root.dataset.themePreference = normalized
    root.style.colorScheme = resolved
  }

  const themeMeta = documentRef?.querySelector?.('meta[name="theme-color"]')
  themeMeta?.setAttribute('content', resolved === 'dark' ? '#090a09' : '#f4f1ea')
  return resolved
}
