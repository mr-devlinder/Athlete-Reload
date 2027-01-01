import { isCompetition } from '../../utils/events'

export function getCheckoutQuestionSchema(event = {}, athleteProfile = {}) {
  const value = `${event.type ?? ''} ${event.title ?? ''} ${event.activityKey || athleteProfile.sport || ''}`.toLowerCase()
  const sport = event.activityKey || athleteProfile.sport || ''
  const type = `${event.type ?? ''} ${event.title ?? ''}`.toLowerCase()
  const kind = /rest day|recovery|mobility|flexibility/.test(`${type} ${event.eventSubtype ?? ''}`.toLowerCase()) ? 'recovery'
    : isCompetition(event) ? 'competition'
      : /gym|strength|lift|weight/.test(type) ? 'gym'
        : /\brun\b|jog|\bride\b/.test(type) ? 'run'
          : /swim/i.test(sport) && /practice|swim|water/.test(type) ? 'swim'
            : 'training'
  const plannedMinutes = Number(event.plannedMinutes ?? event.expectedDuration) || 0
  return {
    kind,
    durationLabel: kind === 'competition' && /soccer|football|basketball|hockey|rugby|lacrosse/.test(value) ? 'Minutes played' : 'Actual duration',
    performanceLabel: kind === 'recovery' ? 'How did your body respond?' : 'Performance compared with normal',
    performanceOptions: kind === 'recovery' ? ['Worse', 'No change', 'A little better', 'Much better'] : ['Worse', 'Slightly worse', 'Normal', 'Better', 'Much better'],
    showRpe: kind !== 'recovery',
    showSessionContent: ['gym', 'training'].includes(kind),
    showHydration: plannedMinutes >= 60 || kind === 'competition',
    showFuel: plannedMinutes >= 75 || kind === 'competition',
    showWorkload: !['recovery'].includes(kind),
    contextLabel: ({ competition: 'Competition', gym: 'Gym session', run: 'Run', swim: 'Swim', recovery: 'Recovery session', training: 'Training' })[kind],
  }
}
