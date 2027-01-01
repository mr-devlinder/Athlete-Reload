import { todayLabel } from '../data/appData'
import { useEventChain } from './state/useEventChain'
import { isCheckInFor, isRestDayEvent } from '../utils/events'
import { AccountPrivacyView, BodyView, CheckInView, ScheduleView, TodayView, TrendsView } from './navigation/lazyViews'

const screens = {
  Today: TodayScreen,
  Schedule: ScheduleScreen,
  Body: BodyScreen,
  Trends: TrendsScreen,
  'Check-in': CheckInScreen,
  Settings: AccountScreen,
}

export function AppScreen({ app }) {
  const Screen = screens[app.activeView] ?? TodayScreen
  return <Screen app={app} />
}

function TodayScreen({ app }) {
  const eventChain = useEventChain(app)

  return (
    <TodayView
      eventChain={eventChain}
      athleteProfile={app.athleteProfile}
      checkouts={app.checkouts}
      dailyWellness={app.dailyWellness}
      correctedHistory={app.correctedHistory}
      history={app.history}
      nutritionHistory={app.nutritionHistory}
      recoveryCompletions={app.recoveryCompletions}
      schedule={app.schedule}
      showTargets={app.displayPreferences.showNutritionTargets}
      onGoCheckIn={app.openPreCheckIn}
      onOpenBody={() => app.setActiveView('Body')}
      onOpenCheckout={app.openCheckout}
      onOpenSchedule={() => app.setActiveView('Schedule')}
      onSaveWellness={app.saveDailyWellness}
    />
  )
}

function ScheduleScreen({ app }) {
  const eventChain = useEventChain(app)

  return (
    <ScheduleView
      eventChain={eventChain}
      associations={app.associations}
      athleteProfile={app.athleteProfile}
      checkouts={app.checkouts}
      checkIns={app.history}
      eventTemplates={app.eventTemplates}
      isOnboardingEventCreation={app.onboardingTour === 'schedule'}
      onboardingAssociation={app.onboardingAssociation}
      schedule={app.schedule}
      tournaments={app.tournaments}
      onAdd={app.addScheduleItem}
      onCancel={app.cancelEvents}
      onAddAssociation={app.addAssociation}
      onAddTournament={app.addTournament}
      onOpenCheckIn={app.openPreCheckIn}
      onOpenCheckout={app.openCheckout}
      onRemove={app.removeScheduleItem}
      onRemoveAssociation={app.removeAssociation}
      onRemoveTemplate={app.removeEventTemplate}
      onRemoveTournament={app.removeTournament}
      onRenameAssociation={app.renameAssociation}
      onSaveTemplate={app.saveEventTemplate}
      onUpdate={app.updateScheduleItem}
      onUpdateTournament={app.editTournament}
    />
  )
}

function BodyScreen({ app }) {
  return (
    <BodyView
      checkouts={app.checkouts}
      generatedRoutine={app.generatedMobilityRoutine}
      history={app.history}
      mobilityGenerationStatus={app.mobilityRoutineStatus}
      painIssues={app.painIssues}
      painReports={app.painReports}
      recentCompletion={app.completedMobilityRoutines[0] ?? null}
      savedRoutines={app.savedRoutines}
      schedule={app.schedule}
      todayIso={app.todayIso}
      weekStartsOn={app.displayPreferences.weekStartsOn}
      onCompleteRoutine={app.completeMobilityRoutine}
      onGenerateMobilityRoutine={app.generateMobilityRoutine}
      onLogPain={app.logPain}
      onRemovePainLog={app.removePainLog}
      onReportRoutinePain={app.reportRoutinePain}
      onSavePainIssue={app.savePainIssue}
      onSaveRoutine={app.saveMobilityRoutine}
      onSharePainIssue={app.recordPainIssueShare}
      onStartRoutine={app.startMobilityRoutine}
    />
  )
}

function TrendsScreen({ app }) {
  return (
    <TrendsView
      checkouts={app.checkouts}
      history={app.correctedHistory}
      nutritionHistory={app.nutritionHistory}
      painReports={app.painReports}
      recoveryCompletions={app.completedMobilityRoutines}
      recoveryPlans={app.recoveryPlans}
      savedRoutines={app.savedRoutines}
      schedule={app.schedule}
      todayIso={app.todayIso}
      weekStartsOn={app.displayPreferences.weekStartsOn}
      onClear={app.clearHistory}
      onDeleteEntry={app.deleteHistoryEntry}
    />
  )
}

function CheckInScreen({ app }) {
  const event = app.selectedCheckInEvent
  return (
    <CheckInView
      checkIn={app.scheduleDrivenCheckIn}
      checkouts={app.checkouts}
      dailyWellness={app.dailyWellness}
      isFirstEventToday={app.todayEvents[0]?.id === event?.id}
      isSavedToday={app.isCheckInSavedToday}
      isSaving={app.isSavingCheckIn}
      restDayPlanned={app.todayEvents.some(isRestDayEvent)}
      savedEntry={app.history.find((entry) => event?.id ? isCheckInFor(entry, event) : entry.date === app.todayIso)}
      selectedEvent={event}
      todayEvents={app.todayEvents}
      todayLabel={todayLabel}
      unitSystem={app.athleteProfile?.unitSystem ?? app.displayPreferences.unitSystem}
      onEditToday={app.editTodayCheckIn}
      onOpenCheckout={app.openCheckout}
      onSave={app.saveCheckIn}
      onUpdate={app.updateField}
    />
  )
}

export function AccountScreen({ app }) {
  return (
    <AccountPrivacyView
      associations={app.associations}
      athleteProfile={app.athleteProfile}
      checkouts={app.checkouts}
      dailyWellness={app.dailyWellness}
      history={app.history}
      nutritionHistory={app.nutritionHistory}
      painIssues={app.painIssues}
      painReports={app.painReports}
      preferences={app.privacyPreferences}
      recoveryCompletions={app.recoveryCompletions}
      savedRoutines={app.savedRoutines}
      schedule={app.schedule}
      session={app.session}
      shareAuditLogs={app.shareAuditLogs}
      tournaments={app.tournaments}
      onAccountDeleted={app.resetDeletedSession}
      onClearAllHealthHistory={app.clearAllHealthHistory}
      onDeleteShareAuditLog={app.removeShareAuditLog}
      onOpenAthleteProfile={() => app.setIsAthleteProfileOpen(true)}
      onOpenLegal={app.setActiveLegalModal}
      onUpdateDisplayPreference={app.updateDisplayPreference}
      onUpdateReminderPreference={app.updateReminderPreference}
    />
  )
}
