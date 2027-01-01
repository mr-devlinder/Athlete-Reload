import { createAccountActions } from '../actions/accountActions'
import { createCheckInActions } from '../actions/checkInActions'
import { createCheckoutActions } from '../actions/checkoutActions'
import { createHealthActions } from '../actions/healthActions'
import { createNavigationActions } from '../actions/navigationActions'
import { createOnboardingActions } from '../actions/onboardingActions'
import { createRecoveryActions } from '../actions/recoveryActions'
import { createScheduleActions } from '../actions/scheduleActions'
import { createUpdateActions } from '../actions/updateActions'
import { usePersistenceEffects } from '../effects/usePersistenceEffects'
import { useReminderEffects } from '../effects/useReminderEffects'
import { useSessionEffects } from '../effects/useSessionEffects'
import { useShellEffects } from '../effects/useShellEffects'
import { useAppState } from './useAppState'
import { useDerivedState } from './useDerivedState'

const actionGroups = [
  createAccountActions,
  createCheckInActions,
  createCheckoutActions,
  createHealthActions,
  createNavigationActions,
  createOnboardingActions,
  createRecoveryActions,
  createScheduleActions,
  createUpdateActions,
]

// Everything the screens need, in one object: state, values worked out from it, and actions.
// Actions reach each other through the same object, so their order here does not matter.
export function useApp() {
  const state = useAppState()
  const app = { ...state, ...useDerivedState(state) }
  for (const createActions of actionGroups) Object.assign(app, createActions(app))

  useShellEffects(app)
  useReminderEffects(app)
  useSessionEffects(app)
  usePersistenceEffects(app)
  return app
}
