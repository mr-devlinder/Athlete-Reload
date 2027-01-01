// Every number the readiness score uses lives here, so it can be tuned in one place.
// The score starts at 100 and each group takes points off, up to its own limit.
export const READINESS_VERSION = 'readiness-5.0.0'

export const limits = { training: 30, feel: 25, pain: 25, illness: 25, sleep: 20, muscles: 15, fuel: 15 }

export const bands = [
  { min: 80, words: 'Ready', tone: 'ready' },
  { min: 60, words: 'Mostly ready', tone: 'ready' },
  { min: 40, words: 'Not quite there', tone: 'caution' },
  { min: 0, words: 'Not that ready', tone: 'danger' },
]

export const training = {
  pointsPerUsualSession: 9,
  // Effort (0-10) x minutes. Until there are enough checkouts to know the athlete's usual,
  // it's the usual planned length of their events at this effort, and never under the default.
  defaultUsualLoad: 360,
  usualEffort: 5,
  sessionsForUsual: 5,
  usualWindowDays: 28,
  lookbackDays: 6,
  halfLifeHours: 30,
  hardHalfLifeHours: 48,
  sameDayBoost: 1.15,
}

// Every session tires the whole body a little (carry) and the parts it works the rest of the
// way. The last three turn that tiredness into how fresh each part is, out of 100.
export const body = { carry: 0.4, perPointOfFresh: 2.5, freshAt: 65, tiredAt: 35 }

export const feel = { perReadyPoint: 8, perEnergyPoint: 4, perFatiguePoint: 3, perStressPoint: 3, sessionsForNormal: 7 }

export const pain = {
  perSeverityPoint: 2,
  freeDays: 2,
  perExtraDay: 0.9,
  maxExtraDays: 8,
  worsening: 4,
  improving: -2,
  limitsMovement: 8,
  cannotMove: 15,
  otherAreasShare: 0.3,
  windowDays: 14,
}

export const illness = { perPoint: 6 }

export const sleep = {
  need: 8,
  leastNeed: 7,
  nightsForNormal: 7,
  perHourShort: 5,
  perQualityPointUnder: 3,
  goodQuality: 3,
  recentNights: 3,
  perHourShortRecently: 3,
}

export const muscles = { perSorenessPoint: 3, perHeavyPoint: 3 }

// Food and water count in full before a game or a long session, and less before a short or easy one.
export const fuel = { dayStartsAt: 7, dayEndsAt: 21, enough: 0.8, food: 12, water: 5, notRefueled: 3, fullMinutes: 120, leastStake: 0.6, easyStake: 0.8 }

// These only give back what training, muscles and sleep took.
export const recovery = { refuel: 5, waterOnly: 1, routine: 3 }

// How much more (or less) the same tired body matters for this event.
export const eventDemand = { game: 1.15, High: 1.05, Medium: 1, Low: 0.85, easy: 0.85 }

// Sessions this close together are flagged on the schedule.
export const turnaround = { shortHours: 8, afterHardHours: 14, hardEffort: 7 }

// How far ahead readiness is shown, and how long a reported pain is carried forward.
export const chain = { daysAhead: 6, carryPainDays: 2, noticeablePoints: 5 }
