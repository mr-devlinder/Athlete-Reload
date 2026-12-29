import { useMemo, useRef, useState } from 'react'
import { associations as initialAssociations, checkInDefaults, schedule as initialSchedule } from '../../data/appData'
import { getAgeAccess } from '../../domain/age'
import { normalizeDisplayPreferences } from '../../lib/displayPreferences'
import { hasSupabaseConfig, supabase } from '../../lib/supabaseClient'
import { readStoredTheme } from '../../lib/theme'
import { loadSavedState } from '../../utils/storage'
import { normalizeCheckInScales } from '../helpers/checkIn'
import { normalizeProfileUnits, privacyDefaults } from '../helpers/profile'
import { getTodayIso, normalizeScheduleItem } from '../helpers/schedule'
import { normalizeWellnessUnits } from '../helpers/wellness'

// Everything the app remembers while it is open. Screens never call these setters directly.
export function useAppState() {
  const savedState = useMemo(() => loadSavedState(), [])
  const [session, setSession] = useState(null)
  const [athleteProfile, setAthleteProfile] = useState(normalizeProfileUnits(savedState?.athleteProfile ?? null))
  const [isProfileReady, setIsProfileReady] = useState(!hasSupabaseConfig)
  const [onboardingTour, setOnboardingTour] = useState(null)
  const [onboardingAssociation, setOnboardingAssociation] = useState('Personal')
  const [isAppUnlocked, setIsAppUnlocked] = useState(false)
  const [isAuthReady, setIsAuthReady] = useState(!hasSupabaseConfig)
  const [isStartupComplete, setIsStartupComplete] = useState(false)

  const hasEnteredAuthenticatedAppRef = useRef(false)

  const hydratedCheckInDraftKeyRef = useRef('')
  const [areViewsReady, setAreViewsReady] = useState(false)

  const isSigningOutRef = useRef(false)

  const resetAccountStateRef = useRef(null)
  const [authEntryMode, setAuthEntryMode] = useState('landing')
  const [dataStatus, setDataStatus] = useState('ready')
  const [isEditingToday, setIsEditingToday] = useState(false)
  const [selectedCheckInEventId, setSelectedCheckInEventId] = useState(null)
  const [activeView, setActiveView] = useState(() => normalizeDisplayPreferences(savedState?.privacyPreferences?.display).defaultView)

  const previousActiveViewRef = useRef(activeView)

  const [checkoutEvent, setCheckoutEvent] = useState(null)
  const [submittedRecommendation, setSubmittedRecommendation] = useState(null)
  const [guidanceNotice, setGuidanceNotice] = useState('')
  const [persistenceNotice, setPersistenceNotice] = useState('')
  const [generatedRecoveryPlan, setGeneratedRecoveryPlan] = useState(null)
  const [generatedMobilityRoutine, setGeneratedMobilityRoutine] = useState(null)
  const [recoveryPlanStatus, setRecoveryPlanStatus] = useState('idle')
  const [mobilityRoutineStatus, setMobilityRoutineStatus] = useState('idle')

  const generatedRecoveryCheckoutIdsRef = useRef(new Set())
  const [submittedRecommendationContext, setSubmittedRecommendationContext] = useState({
    scoreLabel: 'readiness',
    session: '',
    title: 'Check-in report',
  })
  const [isSavingCheckIn, setIsSavingCheckIn] = useState(false)
  const [activeLegalModal, setActiveLegalModal] = useState(null)
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false)
  const [isSignOutConfirmOpen, setIsSignOutConfirmOpen] = useState(false)
  const [isRestrictedDataControlsOpen, setIsRestrictedDataControlsOpen] = useState(false)
  const [isAthleteProfileOpen, setIsAthleteProfileOpen] = useState(false)

  const sentReminderKeysRef = useRef(new Set())
  const [checkIn, setCheckIn] = useState(() => normalizeCheckInScales(savedState?.checkIn ?? checkInDefaults))
  const [history, setHistory] = useState(savedState?.history ?? [])
  const [checkouts, setCheckouts] = useState(savedState?.checkouts ?? [])
  const [painReports, setPainReports] = useState(savedState?.painReports ?? [])
  const [painIssues, setPainIssues] = useState(savedState?.painIssues ?? [])
  const [savedRoutines, setSavedRoutines] = useState(savedState?.savedRoutines ?? [])
  const [recoveryCompletions, setRecoveryCompletions] = useState(savedState?.recoveryCompletions ?? [])
  const [recoveryPlans, setRecoveryPlans] = useState(savedState?.recoveryPlans ?? [])

  const completedMobilityRoutines = useMemo(() => recoveryCompletions.filter((record) => !['planned', 'in_progress'].includes(record.status)), [recoveryCompletions])
  const [shareAuditLogs, setShareAuditLogs] = useState(savedState?.shareAuditLogs ?? [])
  const [tournaments, setTournaments] = useState(savedState?.tournaments ?? [])
  const [dailyWellness, setDailyWellness] = useState(() => normalizeWellnessUnits(savedState?.dailyWellness ?? ({ date: getTodayIso(), hydrationMl: 0, nutritionEntries: [] })))
  const [nutritionHistory, setNutritionHistory] = useState(() => (savedState?.nutritionHistory ?? []).map(normalizeWellnessUnits))
  const [privacyPreferences, setPrivacyPreferences] = useState(() => ({
    ...privacyDefaults,
    ...savedState?.privacyPreferences,
    display: normalizeDisplayPreferences({
      ...savedState?.privacyPreferences?.display,
      theme: savedState?.privacyPreferences?.display?.theme ?? readStoredTheme(),
    }, savedState?.athleteProfile?.unitSystem),
  }))
  const [associations, setAssociations] = useState(savedState?.associations ?? initialAssociations)
  const [eventTemplates, setEventTemplates] = useState(savedState?.eventTemplates ?? [])
  const [schedule, setSchedule] = useState(
    (savedState?.schedule ?? initialSchedule).map(normalizeScheduleItem),
  )

  const displayPreferences = normalizeDisplayPreferences(privacyPreferences.display, athleteProfile?.unitSystem)

  const athleteDisplayName = athleteProfile?.displayName || session?.user?.email || 'Athlete'

  const ageAccess = getAgeAccess(athleteProfile)

  const isSupabaseSession = Boolean(supabase && session?.user?.id && isAppUnlocked)

  const todayIso = getTodayIso()

  return {
    savedState,
    session,
    setSession,
    athleteProfile,
    setAthleteProfile,
    isProfileReady,
    setIsProfileReady,
    onboardingTour,
    setOnboardingTour,
    onboardingAssociation,
    setOnboardingAssociation,
    isAppUnlocked,
    setIsAppUnlocked,
    isAuthReady,
    setIsAuthReady,
    isStartupComplete,
    setIsStartupComplete,
    hasEnteredAuthenticatedAppRef,
    hydratedCheckInDraftKeyRef,
    areViewsReady,
    setAreViewsReady,
    isSigningOutRef,
    resetAccountStateRef,
    authEntryMode,
    setAuthEntryMode,
    dataStatus,
    setDataStatus,
    isEditingToday,
    setIsEditingToday,
    selectedCheckInEventId,
    setSelectedCheckInEventId,
    activeView,
    setActiveView,
    previousActiveViewRef,
    checkoutEvent,
    setCheckoutEvent,
    submittedRecommendation,
    setSubmittedRecommendation,
    guidanceNotice,
    setGuidanceNotice,
    persistenceNotice,
    setPersistenceNotice,
    generatedRecoveryPlan,
    setGeneratedRecoveryPlan,
    generatedMobilityRoutine,
    setGeneratedMobilityRoutine,
    recoveryPlanStatus,
    setRecoveryPlanStatus,
    mobilityRoutineStatus,
    setMobilityRoutineStatus,
    generatedRecoveryCheckoutIdsRef,
    submittedRecommendationContext,
    setSubmittedRecommendationContext,
    isSavingCheckIn,
    setIsSavingCheckIn,
    activeLegalModal,
    setActiveLegalModal,
    isAccountMenuOpen,
    setIsAccountMenuOpen,
    isSignOutConfirmOpen,
    setIsSignOutConfirmOpen,
    isRestrictedDataControlsOpen,
    setIsRestrictedDataControlsOpen,
    isAthleteProfileOpen,
    setIsAthleteProfileOpen,
    sentReminderKeysRef,
    checkIn,
    setCheckIn,
    history,
    setHistory,
    checkouts,
    setCheckouts,
    painReports,
    setPainReports,
    painIssues,
    setPainIssues,
    savedRoutines,
    setSavedRoutines,
    recoveryCompletions,
    setRecoveryCompletions,
    recoveryPlans,
    setRecoveryPlans,
    completedMobilityRoutines,
    shareAuditLogs,
    setShareAuditLogs,
    tournaments,
    setTournaments,
    dailyWellness,
    setDailyWellness,
    nutritionHistory,
    setNutritionHistory,
    privacyPreferences,
    setPrivacyPreferences,
    associations,
    setAssociations,
    eventTemplates,
    setEventTemplates,
    schedule,
    setSchedule,
    displayPreferences,
    athleteDisplayName,
    ageAccess,
    isSupabaseSession,
    todayIso,
  }
}
