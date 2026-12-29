import { upsertAthleteProfile } from '../../repositories'

const tourSteps = ['schedule', 'today', 'body', 'trends']
const tourViews = { schedule: 'Schedule', today: 'Today', body: 'Body', trends: 'Trends' }

export function createOnboardingActions(ctx) {
  const {
    athleteProfile,
    isSupabaseSession,
    onboardingTour,
    setActiveView,
    setAthleteProfile,
    setOnboardingAssociation,
    setOnboardingTour,
  } = ctx

  async function completeOnboarding({ profile, association }) {
    const profileToSave = {
      ...profile,
      onboardingCompleted: false,
    }

    if (isSupabaseSession) {
      const savedProfile = await upsertAthleteProfile(profileToSave)
      setAthleteProfile(savedProfile)
    } else {
      setAthleteProfile(profileToSave)
    }

    setOnboardingAssociation(association || 'Personal')
    setOnboardingTour('schedule')
    setActiveView('Schedule')
  }

  async function createOnboardingAssociation(name) {
    const trimmedName = name.trim()
    if (!trimmedName) return null

    await ctx.addAssociation(trimmedName)
    return { name: trimmedName }
  }

  async function finishOnboardingTour() {
    setOnboardingTour(null)
    await ctx.completeOnboardingSetup()
  }

  async function completeOnboardingSetup() {
    const completedProfile = { ...athleteProfile, onboardingCompleted: true }
    setAthleteProfile(isSupabaseSession ? await upsertAthleteProfile(completedProfile) : completedProfile)
    setActiveView('Today')
  }

  function showTourStep(step) {
    setOnboardingTour(step)
    setActiveView(tourViews[step])
  }

  function advanceOnboardingTour() {
    const next = tourSteps[tourSteps.indexOf(onboardingTour) + 1]
    return next ? showTourStep(next) : ctx.finishOnboardingTour()
  }

  function rewindOnboardingTour() {
    showTourStep(tourSteps[Math.max(1, tourSteps.indexOf(onboardingTour) - 1)])
  }

  return {
    completeOnboarding,
    createOnboardingAssociation,
    finishOnboardingTour,
    completeOnboardingSetup,
    advanceOnboardingTour,
    rewindOnboardingTour,
  }
}
