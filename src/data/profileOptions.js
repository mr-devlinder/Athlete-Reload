export const goalOptions = [
  'Gain weight',
  'Gain muscle',
  'Lose weight',
  'Improve strength',
  'Improve speed',
  'Sport performance',
  'Stay healthy',
  'Stay fit',
  'Improve conditioning',
  'Recovery consistency',
]

export const dietaryOptions = [
  'Vegetarian',
  'Vegan',
  'Dairy-free',
  'Gluten-free',
  'Halal',
  'Kosher',
]

// Saved by earlier versions. Picking nothing says the same thing.
export const withoutNoPreference = (preferences) => (preferences ?? []).filter((item) => item !== 'No preference')
