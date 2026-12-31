// Older days only have a total. Leave that amount untimed; never invent a drink.
export function changeWaterLog(wellness, deltaMl, loggedAt = new Date().toISOString()) {
  const before = Number(wellness.hydrationMl ?? 0)
  const hydrationMl = Math.max(0, before + deltaMl)
  const waterEntries = [...(wellness.mealTiming?.waterEntries ?? [])]
  if (deltaMl > 0) waterEntries.push({ loggedAt, amountMl: deltaMl })
  // The minus control corrects the most recent additions, not a new drinking time.
  let remaining = before - hydrationMl
  while (remaining > 0 && waterEntries.length) {
    const last = waterEntries.pop()
    if (last.amountMl - remaining > 0.001) waterEntries.push({ ...last, amountMl: last.amountMl - remaining })
    remaining -= last.amountMl
  }
  return { hydrationMl, mealTiming: { ...wellness.mealTiming, waterEntries } }
}
