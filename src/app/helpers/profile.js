import { withoutNoPreference } from '../../data/profileOptions'
import { displayPreferenceDefaults } from '../../lib/displayPreferences'
import { inchesToCentimeters, poundsToKilograms } from '../../utils/units'

export const privacyDefaults = {
  aiPersonalizationEnabled: true,
  display: displayPreferenceDefaults,
  remindersEnabled: false,
}

export function normalizeProfileUnits(profile) {
  if (!profile) return profile
  return {
    ...profile,
    dietaryPreferences: withoutNoPreference(profile.dietaryPreferences),
    heightCm: profile.heightCm ?? inchesToCentimeters(profile.heightInches),
    unitSystem: profile.unitSystem ?? 'imperial',
    weightKg: profile.weightKg ?? poundsToKilograms(profile.weightLbs),
  }
}

export function getAuthDisplayName(session) {
  const metadata = session?.user?.user_metadata ?? {}
  const fullName = [metadata.given_name, metadata.family_name].filter(Boolean).join(' ').trim()

  return [
    metadata.full_name,
    metadata.name,
    fullName,
    metadata.user_name,
    metadata.preferred_username,
  ].map((value) => String(value ?? '').trim()).find(Boolean) ?? ''
}
