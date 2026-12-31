export function getNutritionSafetyContext(profile = {}) {
  const age = Number(profile.age ?? profile.ageYears)
  const isYouth = Number.isFinite(age) && age >= 16 && age < 18
  return { isYouth, allowAutomatedDeficit: !isYouth }
}
