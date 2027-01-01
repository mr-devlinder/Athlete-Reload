// Older days only have a total. Leave that amount untimed; never invent a drink.
export function changeWaterLog(wellness, deltaMl, loggedAt = new Date().toISOString(), addedAt) {
  const before = Number(wellness.hydrationMl ?? 0)
  // Ounces don't convert evenly, so removing everything can leave a speck behind.
  const left = Math.max(0, before + deltaMl)
  const hydrationMl = left < 1 ? 0 : left
  const waterEntries = [...(wellness.mealTiming?.waterEntries ?? [])]
  if (deltaMl > 0) waterEntries.push({ loggedAt, amountMl: deltaMl, ...(addedAt ? { addedAt } : {}) })
  // The minus control corrects the most recent additions, not a new drinking time.
  let remaining = before - hydrationMl
  while (remaining > 0 && waterEntries.length) {
    const last = waterEntries.pop()
    if (last.amountMl - remaining >= 1) waterEntries.push({ ...last, amountMl: last.amountMl - remaining })
    remaining -= last.amountMl
  }
  return { hydrationMl, mealTiming: { ...wellness.mealTiming, waterEntries } }
}
