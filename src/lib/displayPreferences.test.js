import { describe, expect, it } from 'vitest'
import { displayPreferenceDefaults, normalizeDisplayPreferences } from './displayPreferences'

describe('display preferences', () => {
  it('uses backward-compatible defaults', () => {
    expect(normalizeDisplayPreferences()).toEqual(displayPreferenceDefaults)
  })

  it('accepts supported operational values', () => {
    expect(normalizeDisplayPreferences({ defaultView: 'Body', density: 'compact', showNutritionTargets: false, startupMotion: 'reduced', theme: 'dark', unitSystem: 'metric', weekStartsOn: 0 })).toEqual({ defaultView: 'Body', density: 'compact', showNutritionTargets: false, startupMotion: 'reduced', theme: 'dark', unitSystem: 'metric', weekStartsOn: 0 })
  })

  it('moves the five older tabs to their new homes', () => {
    const views = ['Home', 'Nutrition', 'Recovery', 'Schedule', 'History'].map((defaultView) => normalizeDisplayPreferences({ defaultView }).defaultView)
    expect(views).toEqual(['Today', 'Today', 'Body', 'Schedule', 'Trends'])
  })

  it('rejects unsupported values', () => {
    expect(normalizeDisplayPreferences({ defaultView: 'Admin', density: 'tiny', weekStartsOn: 4 })).toEqual(displayPreferenceDefaults)
  })

  it('lets an explicit display preference override legacy profile units', () => {
    expect(normalizeDisplayPreferences({ unitSystem: 'imperial' }, 'metric').unitSystem).toBe('imperial')
  })
})
