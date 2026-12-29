export const displayPreferenceDefaults = {
  defaultView: 'Today',
  density: 'comfortable',
  showNutritionTargets: true,
  startupMotion: 'full',
  theme: 'light',
  unitSystem: 'imperial',
  weekStartsOn: 1,
}

export const tabNames = ['Today', 'Schedule', 'Body', 'Trends']
// Saved preferences can still hold the names of the five older tabs.
const renamedViews = { Home: 'Today', Nutrition: 'Today', Recovery: 'Body', History: 'Trends' }

export function normalizeView(value) {
  const name = renamedViews[value] ?? value
  return tabNames.includes(name) ? name : displayPreferenceDefaults.defaultView
}

export function normalizeDisplayPreferences(value = {}, profileUnitSystem = 'imperial') {
  return {
    defaultView: normalizeView(value.defaultView),
    density: value.density === 'compact' ? 'compact' : 'comfortable',
    showNutritionTargets: value.showNutritionTargets !== false,
    startupMotion: value.startupMotion === 'reduced' ? 'reduced' : 'full',
    theme: ['light', 'dark'].includes(value.theme) ? value.theme : displayPreferenceDefaults.theme,
    unitSystem:
      value.unitSystem === 'metric' || value.unitSystem === 'imperial'
        ? value.unitSystem
        : profileUnitSystem === 'metric'
          ? 'metric'
          : 'imperial',
    weekStartsOn: value.weekStartsOn === 0 ? 0 : 1,
  }
}
