// Everything that was entered about an event, in one short line.
import { isBigGame, isCanceled, isCompetition } from '../../utils/events'
import { metersToKilometers, metersToMiles, roundMeasurement } from '../../utils/units'

export const cancelReasons = [
  { label: 'Called off', value: 'called_off' },
  { label: 'I’m sick', value: 'sick' },
  { label: 'I’m hurt', value: 'hurt' },
  { label: 'Something else', value: 'other' },
]

const effortWords = { high: 'Hard', low: 'Easy', maximal: 'All out' }

export function describeDistance(meters, unitSystem = 'imperial') {
  if (!(Number(meters) > 0)) return ''
  return unitSystem === 'metric' ? `${roundMeasurement(metersToKilometers(meters), 1)} km` : `${roundMeasurement(metersToMiles(meters), 1)} mi`
}

// "League · City FC · Home · Turf · Starfire Sports"
export function getEventDetails(event, unitSystem) {
  const kind = event.eventSubtype ?? ''
  return [
    // A final says so in its name already.
    !isBigGame(event) && kind !== 'Normal' && kind,
    !isCompetition(event) && kind.toLowerCase() !== String(effortWords[event.expectedIntensity]).toLowerCase() && effortWords[event.expectedIntensity],
    describeDistance(event.sportWorkload?.plannedDistance, unitSystem),
    event.association,
    event.venue,
    event.surface,
    event.location?.split(',')[0].trim(),
  ].filter(Boolean).join(' · ')
}

export function getCanceledNote(event) {
  if (!isCanceled(event)) return ''
  return { hurt: 'Canceled, hurt', sick: 'Canceled, sick' }[event.cancelReason] ?? 'Canceled'
}
