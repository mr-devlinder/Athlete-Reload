// Days of rest after pitching, by age, from MLB and USA Baseball's Pitch Smart.
// https://www.mlb.com/pitch-smart/pitching-guidelines
const restAfter = [
  { ages: [7, 14], most: [20, 35, 50, 65] },
  { ages: [15, 16], most: [30, 45, 60, 75] },
  { ages: [17, 22], most: [30, 45, 60, 80] },
]

export function getPitchingRest(pitches, age) {
  const row = restAfter.find(({ ages: [from, to] }) => age >= from && age <= to)
  if (!row || !(pitches > 0)) return 0
  const days = row.most.findIndex((most) => pitches <= most)
  return days < 0 ? row.most.length : days
}
