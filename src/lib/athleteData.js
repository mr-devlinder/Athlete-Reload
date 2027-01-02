import { dropImpossibleNutrients } from '../../supabase/functions/_shared/nutrientLimits'
import { withoutNoPreference } from '../data/profileOptions'
import { format, parseISO } from 'date-fns'
import { supabase } from './supabaseClient'
import { estimatePlannedMinutes, isAllDayEvent, isCompetition, isOtherActivityEvent } from '../utils/events'
import { modernType } from '../data/sports'
import { normalizePainMapScale } from '../data/bodyPainMap'
import { fluidOuncesToMilliliters, inchesToCentimeters, milesToMeters, poundsToKilograms, yardsToMeters } from '../utils/units'
import { normalizeDisplayPreferences } from './displayPreferences'
import { calculateAge } from '../domain/age'

function normalizeFivePointValue(value, fallback = 1) {
  if (value === null || value === undefined || value === '') return fallback
  const number = Number(value)

  if (!Number.isFinite(number)) return fallback

  return Math.max(0, Math.min(5, Math.round(number)))
}

function normalizeStressValue(value) {
  const parsed = Number.parseInt(String(value), 10)
  if (!Number.isFinite(parsed)) return 0
  return Math.max(0, Math.min(5, String(value).includes('Low') ? parsed - 1 : parsed))
}

function normalizeIllnessValue(value) {
  if (typeof value === 'number') return Math.max(0, Math.min(5, value))
  const normalized = String(value ?? '').toLowerCase()
  if (normalized === 'none') return 0
  if (normalized === 'mild') return 2
  if (normalized === 'significant' || normalized === 'unwell') return 5
  return Math.max(0, Math.min(5, Number.parseInt(normalized, 10) || 0))
}

// "Personal" and "None" were how an event without a team used to be saved.
const fromTeam = (value) => (['Personal', 'None'].includes(value) ? '' : value ?? '')
const toTeam = (value) => value || 'Personal'

function fromScheduleRow(row) {
  const { kind = '', type } = modernType(row.event_type, row.activity_key)
  const eventStub = { type: row.event_type }
  const isAllDay = isAllDayEvent(eventStub)
  const isOtherActivity = isOtherActivityEvent(eventStub)
  const time = isAllDay ? '' : row.event_time ?? ''
  const customActivityName = isOtherActivity && row.title !== row.event_type ? row.title ?? '' : ''
  return {
    allDay: isAllDay,
    activityKey: row.activity_key ?? '',
    association: fromTeam(row.association),
    canceledAt: row.canceled_at ?? null,
    cancelReason: row.cancel_reason ?? '',
    availability: row.availability ?? 'Required',
    activityKind: row.activity_kind ?? inferActivityKind(row.event_type),
    environment: row.environment ?? 'Outdoor',
    eventSubtype: row.event_subtype || kind,
    expectedIntensity: row.expected_intensity ?? null,
    importance: row.importance ?? legacyImportance(row.availability),
    recurrenceRule: row.recurrence_rule ?? {},
    templateSourceId: row.template_source_id ?? null,
    customActivityName,
    expectedDuration: isAllDay ? null : Number(row.expected_duration ?? row.planned_minutes ?? 60),
    id: row.id,
    date: row.event_date,
    load: row.load_level ?? (isAllDay ? 'Low' : 'Medium'),
    location: row.location ?? '',
    locationAt: row.location_lat == null || row.location_lon == null ? null : [row.location_lat, row.location_lon],
    note: row.note ?? '',
    opponent: row.opponent ?? '',
    plannedMinutes: isAllDay ? undefined : Number(row.planned_minutes ?? 0) || undefined,
    positionOrEvent: row.position_or_event ?? '',
    surface: row.surface ?? 'Grass',
    time,
    title: customActivityName || (isAllDay || row.title === row.event_type ? type : row.title ?? type),
    tournamentId: row.tournament_id ?? null,
    sportWorkload: row.sport_workload ?? {},
    demandSnapshot: row.demand_snapshot ?? {},
    type,
    venue: row.venue ?? '',
  }
}

function toScheduleRow(event) {
  const isAllDay = isAllDayEvent(event)
  const isOtherActivity = isOtherActivityEvent(event)
  return {
    activity_key: event.activityKey ?? '',
    ...(event.athleteId ? { athlete_id: event.athleteId } : {}),
    association: toTeam(event.association),
    canceled_at: event.canceledAt ?? null,
    cancel_reason: event.cancelReason ?? '',
    activity_kind: event.activityKind ?? inferActivityKind(event.type),
    availability: event.availability ?? 'Required',
    environment: event.environment ?? 'Outdoor',
    event_subtype: event.eventSubtype ?? '',
    expected_intensity: event.expectedIntensity ?? null,
    importance: event.importance ?? legacyImportance(event.availability),
    recurrence_rule: event.recurrenceRule ?? {},
    template_source_id: event.templateSourceId ?? null,
    expected_duration: isAllDay ? 0 : Number(event.expectedDuration ?? event.plannedMinutes ?? 60),
    event_date: event.date,
    event_time: isAllDay ? '' : event.time ?? '',
    event_type: event.type,
    load_level: event.load,
    location: event.location ?? '',
    location_lat: event.locationAt?.[0] ?? null,
    location_lon: event.locationAt?.[1] ?? null,
    note: event.note ?? '',
    opponent: event.opponent ?? '',
    planned_minutes: isAllDay ? null : Number(event.plannedMinutes ?? 0) || null,
    position_or_event: event.positionOrEvent ?? '',
    surface: event.surface ?? 'Grass',
    title: isOtherActivity ? event.customActivityName?.trim() || event.title || event.type : isAllDay ? event.type : event.title || event.type,
    tournament_id: event.tournamentId ?? null,
    sport_workload: event.sportWorkload ?? {},
    demand_snapshot: event.demandSnapshot ?? {},
    updated_at: new Date().toISOString(),
    venue: event.venue ?? '',
  }
}

function fromAssociationRow(row) {
  return {
    id: row.id,
    name: row.name,
  }
}

function fromEventTemplateRow(row) {
  return {
    athleteId: row.athlete_id ?? null,
    createdAt: row.created_at,
    id: row.id,
    name: row.name,
    template: row.template_json ?? {},
    updatedAt: row.updated_at,
  }
}

function fromTournamentRow(row) {
  return {
    association: fromTeam(row.association),
    endDate: row.end_date,
    id: row.id,
    location: row.location ?? '',
    name: row.name,
    notes: row.notes ?? '',
    startDate: row.start_date,
  }
}

function toTournamentRow(tournament) {
  return {
    association: toTeam(tournament.association),
    end_date: tournament.endDate,
    location: tournament.location ?? '',
    name: tournament.name,
    notes: tournament.notes ?? '',
    start_date: tournament.startDate,
    updated_at: new Date().toISOString(),
  }
}

function fromShareAuditRow(row) {
  return {
    createdAt: row.created_at,
    id: row.id,
    recipientLabel: row.recipient_label ?? '',
    reportReferenceId: row.report_reference_id,
    reportType: row.report_type,
  }
}

export function fromCheckInRow(row) {
  return {
    affectedMovement: row.affected_movement,
    checkInType: row.check_in_type ?? 'pre_event',
    createdAt: row.created_at,
    date: row.check_in_date,
    day: format(parseISO(row.check_in_date), 'EEE'),
    energy: normalizeFivePointValue(row.energy, null),
    eventId: row.schedule_event_id,
    eventTime: row.event_time ?? '',
    eventTitle: row.session_title ?? row.session_type,
    fatigue: normalizeFivePointValue(row.fatigue, null),
    illnessSymptoms: normalizeIllnessValue(row.illness_symptoms),
    legHeaviness: normalizeFivePointValue(row.leg_heaviness, null),
    hurtsWhen: row.hurts_when,
    hydration: row.hydration,
    hydrationMl: Number(row.hydration_ml ?? fluidOuncesToMilliliters(row.hydration_oz) ?? 0),
    id: row.id,
    injuryType: row.injury_type,
    location: row.pain_location,
    note: row.notes,
    pain: row.pain,
    painDetails: row.pain_details ?? {},
    painMap: normalizePainMapScale(row.pain_map ?? {}, row.pain),
    painTrend: row.pain_trend,
    painType: row.pain_type,
    plannedIntensity: row.planned_intensity ?? row.session_type,
    ready: normalizeFivePointValue(row.ready, null),
    recommendation: row.recommendation_json,
    recoveryActions: row.recovery_actions ?? [],
    score: row.score,
    session: row.session_type,
    sleep: row.sleep == null ? null : Number(row.sleep),
    sleepQuality: normalizeFivePointValue(row.sleep_quality, null),
    soreness: normalizeFivePointValue(row.soreness, null),
    soreArea: row.recommendation_json?._soreArea ?? null,
    stress: row.stress == null ? null : normalizeStressValue(row.stress),
    yesterdayLoad: row.yesterday_load,
    expectedDifficulty: row.expected_difficulty == null ? null : Math.max(1, Math.min(10, Math.round(Number(row.expected_difficulty)))),
  }
}

export function toCheckInRow(checkIn, recommendation) {
  const hasPain = Number(checkIn.pain) > 0 || Object.values(checkIn.painMap ?? {}).some((value) => Number(value) > 0)
  return {
    affected_movement: hasPain ? checkIn.affectedMovement ?? null : null,
    check_in_date: checkIn.eventDate ?? format(new Date(), 'yyyy-MM-dd'),
    check_in_type: checkIn.checkInType ?? 'pre_event',
    energy: normalizeFivePointValue(checkIn.energy, null),
    event_time: checkIn.eventTime ?? '',
    fatigue: normalizeFivePointValue(checkIn.fatigue, null),
    illness_symptoms: String(checkIn.illnessSymptoms ?? 0),
    leg_heaviness: normalizeFivePointValue(checkIn.legHeaviness, null),
    hurts_when: hasPain ? checkIn.hurtsWhen ?? null : null,
    hydration: checkIn.hydration,
    hydration_ml: Number(checkIn.hydrationMl ?? fluidOuncesToMilliliters(checkIn.hydrationOz) ?? 0),
    injury_type: hasPain ? checkIn.injuryType ?? null : null,
    notes: checkIn.notes ?? '',
    pain: checkIn.pain,
    pain_details: hasPain ? checkIn.painDetails ?? {} : {},
    pain_map: hasPain ? checkIn.painMap ?? {} : {},
    pain_trend: hasPain ? checkIn.painTrend ?? null : null,
    pain_location: hasPain ? checkIn.location ?? null : null,
    pain_type: hasPain ? checkIn.painType ?? null : null,
    planned_intensity: checkIn.plannedIntensity ?? checkIn.session,
    ready: normalizeFivePointValue(checkIn.ready, null),
    // Where it's sore rides along with the plan, which already has a column.
    recommendation_json: Number(checkIn.soreness) >= 3 && checkIn.soreArea ? { ...recommendation, _soreArea: checkIn.soreArea } : recommendation,
    recovery_actions: checkIn.recoveryActions ?? [],
    schedule_event_id: checkIn.eventId ?? null,
    score: Number.isFinite(Number(recommendation.score)) ? Math.round(Number(recommendation.score)) : null,
    session_title: checkIn.eventTitle ?? checkIn.session,
    session_type: checkIn.session,
    sleep: checkIn.sleep ?? null,
    sleep_quality: normalizeFivePointValue(checkIn.sleepQuality, null),
    soreness: normalizeFivePointValue(checkIn.soreness, null),
    stress: checkIn.stress == null ? null : String(checkIn.stress),
    yesterday_load: checkIn.yesterdayLoad,
    expected_difficulty: checkIn.expectedDifficulty == null ? null : Number(checkIn.expectedDifficulty),
  }
}

function fromCheckoutRow(row) {
  const heatSymptoms = row.heat_symptoms ?? []
  const painMap = row.pain_map ?? {}
  return {
    actualMinutes: row.actual_minutes,
    completionLevel: row.completion_level,
    completionReason: row.completion_reason ?? '',
    cramping: row.cramping ?? false,
    createdAt: row.created_at,
    date: row.session_date,
    difficulty: row.difficulty,
    fatigueAffectedTechnique: row.fatigue_affected_technique ?? false,
    heatSymptoms,
    eventId: row.schedule_event_id,
    id: row.id,
    movementEffect: row.movement_effect ?? null,
    notes: row.notes ?? '',
    onset: row.onset ?? null,
    relatedEventId: row.related_event_id ?? null,
    mentalFocus: row.mental_focus ?? null,
    motivation: row.motivation ?? null,
    movementChanged: row.movement_changed ?? false,
    newPain: row.new_pain ?? false,
    painConcern: Boolean(row.new_pain || ['Slightly worse', 'Much worse'].includes(row.pain_change) || Object.values(painMap).some((severity) => Number(severity) > 0)),
    painChange: row.pain_change,
    painDetails: row.pain_details ?? {},
    painMap,
    participation: row.participation ?? row.completion_level,
    plannedLoad: row.planned_load,
    plannedMinutes: row.planned_minutes ?? estimatePlannedMinutes(row.planned_load),
    plannedType: row.planned_type,
    postFatigue: row.post_fatigue ?? null,
    postSoreness: row.post_soreness ?? null,
    postSoreArea: row.recommendation_json?._soreArea ?? null,
    performanceRating: row.performance_rating ?? null,
    recommendation: row.recommendation_json,
    title: row.session_title,
    sessionContent: row.session_content ?? [],
    sessionLoad: row.session_load ?? Number(row.actual_minutes ?? 0) * Number(row.difficulty ?? 0),
    sportWorkload: normalizeLegacySportWorkload(row.recommendation_json?._sportWorkload, row.recommendation_json?._workloadUnits),
    symptomConcern: heatSymptoms.length > 0,
  }
}

function toCheckoutRow(event, checkout, options = {}) {
  const row = {
    actual_minutes: Number(checkout.actualMinutes),
    completion_level: checkout.participation ?? checkout.completionLevel,
    completion_reason: checkout.completionReason ?? '',
    cramping: Boolean(checkout.cramping),
    difficulty: Number(checkout.difficulty),
    fatigue_affected_technique: Boolean(checkout.fatigueAffectedTechnique),
    heat_symptoms: checkout.heatSymptoms ?? [],
    mental_focus: checkout.mentalFocus == null ? null : Number(checkout.mentalFocus),
    motivation: checkout.motivation == null ? null : Number(checkout.motivation),
    movement_changed: Boolean(checkout.movementChanged),
    new_pain: Boolean(checkout.newPain),
    notes: checkout.notes ?? '',
    pain_change: checkout.painChange,
    pain_details: checkout.painDetails ?? {},
    pain_map: checkout.painMap ?? {},
    participation: checkout.participation ?? checkout.completionLevel,
    planned_load: event.load ?? 'Medium',
    planned_minutes: Number(checkout.plannedMinutes) || Number(event.plannedMinutes) || estimatePlannedMinutes(event.load),
    planned_type: event.type ?? 'Training',
    post_fatigue: checkout.postFatigue == null ? null : Number(checkout.postFatigue),
    post_soreness: checkout.postSoreness == null ? null : Number(checkout.postSoreness),
    performance_rating: checkout.performanceRating ?? null,
    schedule_event_id: event.id,
    session_date: event.date,
    session_title: event.type || 'Training',
    session_content: checkout.sessionContent ?? [],
    session_load: Number(checkout.actualMinutes ?? 0) * Number(checkout.difficulty ?? 0),
    updated_at: new Date().toISOString(),
  }

  if (options.includeRecommendation !== false) {
    row.recommendation_json = checkout.recommendation
      ? { ...checkout.recommendation, _sportWorkload: checkout.sportWorkload ?? {}, _workloadUnits: 'canonical-v1', _soreArea: checkout.postSoreArea ?? null }
      : null
  }

  return row
}

function fromPainReportRow(row) {
  return {
    bodyPart: row.body_part,
    createdAt: row.created_at,
    date: row.report_date,
    id: row.id,
    notes: row.notes ?? '',
    severity: row.severity,
    side: row.side,
    sourceId: row.source_id,
    sourceType: row.source_type,
    trend: row.trend ?? null,
    triggerMovement: row.trigger_movement ?? '',
  }
}

function toPainReportRow(report) {
  return {
    body_part: report.bodyPart,
    movement_effect: report.movementEffect ?? null,
    notes: report.notes ?? '',
    onset: report.onset ?? null,
    related_event_id: report.relatedEventId ?? null,
    report_date: report.date ?? format(new Date(), 'yyyy-MM-dd'),
    severity: Number(report.severity),
    side: report.side ?? 'center',
    source_id: report.sourceId,
    source_type: report.sourceType,
    trend: report.trend ?? null,
    trigger_movement: report.triggerMovement ?? '',
  }
}

function fromPrivacyPreferencesRow(row) {
  return {
    aiPersonalizationEnabled: row.ai_personalization_enabled !== false,
    display: normalizeDisplayPreferences(row.display_preferences),
    remindersEnabled: Boolean(row.reminders_enabled),
  }
}

function fromAthleteProfileRow(row) {
  return {
    age: calculateAge(row.date_of_birth) ?? row.age_years ?? null,
    ageVerifiedAt: row.age_verified_at ?? null,
    dateOfBirth: row.date_of_birth ?? '',
    displayName: row.display_name ?? '',
    dominantSide: row.dominant_side ?? 'Right',
    dietaryPreferences: withoutNoPreference(row.dietary_preferences),
    goals: row.goals ?? [],
    heightCm: Number(row.height_cm ?? inchesToCentimeters(row.height_inches)) || null,
    onboardingCompleted: Boolean(row.onboarding_completed),
    position: row.position ?? '',
    sport: row.sport ?? '',
    sportProfiles: row.sport_profiles ?? [],
    trainingStyle: row.training_style ?? 'Team and individual',
    unitSystem: row.unit_system ?? 'imperial',
    weightKg: Number(row.weight_kg ?? poundsToKilograms(row.weight_lbs)) || null,
  }
}

// Biological sex is stored in athlete_physiology_profiles, not here.
export function toAthleteProfileRow(profile) {
  return {
    age_years: calculateAge(profile.dateOfBirth) ?? (profile.age ? Number(profile.age) : null),
    age_verified_at: profile.dateOfBirth ? (profile.ageVerifiedAt ?? new Date().toISOString()) : null,
    date_of_birth: profile.dateOfBirth || null,
    display_name: profile.displayName ?? '',
    dominant_side: profile.dominantSide ?? 'Right',
    dietary_preferences: profile.dietaryPreferences ?? [],
    goals: profile.goals ?? [],
    height_cm: profile.heightCm === '' ? null : Number(profile.heightCm) || null,
    onboarding_completed: Boolean(profile.onboardingCompleted),
    position: profile.position ?? '',
    sport: profile.sport ?? '',
    sport_profiles: profile.sportProfiles ?? [],
    training_style: profile.trainingStyle ?? 'Team and individual',
    updated_at: new Date().toISOString(),
    unit_system: profile.unitSystem ?? 'imperial',
    weight_kg: profile.weightKg === '' ? null : Number(profile.weightKg) || null,
  }
}

function fromDailyWellnessRow(row) {
  return {
    date: row.wellness_date,
    hydrationMl: Number(row.hydration_ml ?? fluidOuncesToMilliliters(row.hydration_oz) ?? 0),
    hydrationLogged: Boolean(row.hydration_logged),
    id: row.id,
    mealTiming: row.meal_timing_json ?? {},
    nutritionEntries: (row.nutrition_entries ?? []).map(dropImpossibleNutrients),
    nutritionGoalOverride: row.nutrition_goal_override ?? {},
    nutritionLastLoggedAt: row.nutrition_last_logged_at ?? null,
    updatedAt: row.updated_at,
  }
}

function fromPainIssueRow(row) {
  return {
    activityRelationship: row.activity_relationship ?? '',
    athleteNotes: row.athlete_notes ?? '',
    bodyPart: row.body_part,
    clinicianNotes: row.clinician_notes ?? '',
    firstReportedDate: row.first_reported_date,
    functionalLimitation: row.functional_limitation ?? '',
    id: row.id,
    recurrenceCount: Number(row.recurrence_count ?? 0),
    resolvedDate: row.resolved_date,
    severityTrend: row.severity_trend ?? 'unknown',
    side: row.side ?? 'center',
    status: row.status ?? 'active',
    trainerNotes: row.trainer_notes ?? '',
    updatedAt: row.updated_at,
  }
}

function fromSavedRecoveryRoutineRow(row) {
  return {
    type: row.record_type ?? 'mobility_routine',
    createdAt: row.created_at,
    id: row.id,
    isFavorite: Boolean(row.is_favorite),
    planType: row.plan_type ?? 'mobility',
    generatedAt: row.generated_at ?? row.created_at,
    contextSnapshot: row.context_snapshot ?? {},
    engineVersion: row.engine_version ?? null,
    ruleVersion: row.rule_version ?? null,
    catalogVersion: row.catalog_version ?? null,
    sourceCheckoutId: row.source_checkout_id,
    title: row.title,
    routine: row.routine_json,
    equipmentRequirements: row.equipment_requirements ?? [],
    originalDurationSeconds: row.original_duration_seconds ?? row.routine_json?.estimatedDurationSeconds ?? null,
    updatedAt: row.updated_at,
  }
}

function toSavedRecoveryRoutineRow(routine) {
  return {
    record_type: 'mobility_routine',
    is_favorite: Boolean(routine.isFavorite),
    plan_type: routine.planType ?? routine.routine?.planType ?? 'mobility',
    generated_at: routine.generatedAt ?? new Date().toISOString(),
    context_snapshot: routine.contextSnapshot ?? {},
    engine_version: routine.engineVersion ?? routine.routine?.engineVersion ?? 'deterministic-3.0.0',
    rule_version: routine.ruleVersion ?? 'recovery-rules-1.0.0',
    catalog_version: routine.catalogVersion ?? 'mobility-catalog-3.0.0',
    routine_json: routine.routine,
    equipment_requirements: routine.equipmentRequirements ?? routine.equipment ?? routine.routine?.exercises?.flatMap((exercise) => exercise.equipment ?? []) ?? [],
    original_duration_seconds: routine.originalDurationSeconds ?? routine.routine?.estimatedDurationSeconds ?? null,
    source_checkout_id: routine.sourceCheckoutId ?? null,
    title: routine.title,
    updated_at: new Date().toISOString(),
  }
}

function fromRecoveryRoutineCompletionRow(row) {
  return {
    type: row.record_type ?? 'mobility_routine',
    completedAt: row.status === 'in_progress' || row.status === 'planned' ? null : row.completed_at,
    details: row.completion_json ?? {},
    routineType: row.routine_type ?? 'mobility',
    generatedAt: row.generated_at ?? null,
    startedAt: row.started_at ?? null,
    finishedAt: row.finished_at ?? row.completed_at,
    plannedDurationSeconds: row.planned_duration_seconds ?? null,
    actualDurationSeconds: row.actual_duration_seconds ?? null,
    movementIds: row.movement_ids ?? [],
    movementOrder: row.movement_order ?? [],
    plannedPrescription: row.planned_prescription ?? {},
    completedPrescription: row.completed_prescription ?? {},
    movementsCompleted: row.movements_completed ?? [],
    movementsSkipped: row.movements_skipped ?? [],
    completionPercentage: row.completion_percentage == null ? null : Number(row.completion_percentage),
    hurtEvents: row.hurt_events ?? [],
    modifications: row.modifications ?? [],
    associatedEventId: row.associated_event_id ?? null,
    athleteState: row.athlete_state ?? {},
    equipment: row.equipment ?? [],
    statedGoal: row.stated_goal ?? '',
    status: row.status ?? 'completed',
    exerciseStatuses: row.exercise_statuses ?? [],
    skipEvents: row.skip_events ?? [],
    selectedTimeSeconds: row.selected_time_seconds ?? row.planned_duration_seconds ?? null,
    generationContext: row.generation_context ?? {},
    id: row.id,
    routineId: row.routine_id,
    sourceCheckoutId: row.source_checkout_id,
  }
}

function fromRecoveryPlanRow(row) {
  return {
    type: row.record_type ?? 'recovery_plan',
    actionStatuses: row.action_statuses ?? {},
    completedActions: row.completed_actions ?? [],
    dismissedActions: row.dismissed_actions ?? [],
    catalogVersion: row.catalog_version,
    contextSnapshot: row.context_snapshot ?? {},
    engineVersion: row.engine_version,
    id: row.id,
    generatedAt: row.generated_at,
    inputSignature: row.input_signature,
    nextEventId: row.next_event_id,
    plan: row.plan_json ?? {},
    promptVersion: row.prompt_version,
    planVersion: row.plan_version ?? '1',
    refreshedAt: row.refreshed_at,
    ruleVersion: row.rule_version,
    sourceCheckoutId: row.source_checkout_id,
    sourceEventId: row.source_event_id,
    updatedAt: row.updated_at,
  }
}

function toPainIssueRow(issue) {
  return {
    activity_relationship: issue.activityRelationship ?? '',
    athlete_notes: issue.athleteNotes ?? '',
    body_part: issue.bodyPart,
    clinician_notes: issue.clinicianNotes ?? '',
    first_reported_date: issue.firstReportedDate ?? format(new Date(), 'yyyy-MM-dd'),
    functional_limitation: issue.functionalLimitation ?? '',
    recurrence_count: Math.max(0, Number(issue.recurrenceCount ?? 0)),
    resolved_date: issue.resolvedDate ?? null,
    severity_trend: issue.severityTrend ?? 'unknown',
    side: issue.side ?? 'center',
    status: issue.status ?? 'active',
    trainer_notes: issue.trainerNotes ?? '',
    updated_at: new Date().toISOString(),
  }
}

function toDailyWellnessRow(wellness) {
  return {
    hydration_ml: Math.max(0, Number(wellness.hydrationMl ?? fluidOuncesToMilliliters(wellness.hydrationOz) ?? 0)),
    hydration_logged: Boolean(wellness.hydrationLogged ?? (wellness.hydrationMl != null)),
    meal_timing_json: wellness.mealTiming ?? {},
    nutrition_entries: wellness.nutritionEntries ?? [],
    nutrition_last_logged_at: wellness.nutritionLastLoggedAt ?? ((wellness.nutritionEntries?.length ?? 0) > 0 ? new Date().toISOString() : null),
    nutrition_goal_override: wellness.nutritionGoalOverride ?? {},
    updated_at: new Date().toISOString(),
    wellness_date: wellness.date ?? format(new Date(), 'yyyy-MM-dd'),
  }
}

function toPrivacyPreferencesRow(preferences) {
  return {
    ai_personalization_enabled: preferences.aiPersonalizationEnabled !== false,
    display_preferences: normalizeDisplayPreferences(preferences.display),
    reminders_enabled: Boolean(preferences.remindersEnabled),
    updated_at: new Date().toISOString(),
  }
}

function withAbortSignal(query, signal) {
  return signal ? query.abortSignal(signal) : query
}

export async function loadAthleteData({ signal } = {}) {
  const { data: compatibility, error: compatibilityError } = await withAbortSignal(supabase.rpc('get_release_compatibility'), signal)
  if (compatibilityError || Number(compatibility?.schemaVersion) < 20260809000830) {
    const error = new Error('Athlete Reload needs a service update before your data can be loaded.')
    error.code = 'SCHEMA_VERSION_MISMATCH'
    throw error
  }
  const [
    scheduleResponse,
    associationsResponse,
    eventTemplatesResponse,
    checkInsResponse,
    checkoutsResponse,
    painReportsResponse,
    painIssuesResponse,
    savedRoutinesResponse,
    recoveryCompletionsResponse,
    recoveryPlansResponse,
    tournamentsResponse,
    shareAuditResponse,
    wellnessResponse,
  ] = await Promise.all([
    withAbortSignal(supabase
      .from('schedule_events')
      .select('*')
      .order('event_date', { ascending: true })
      .order('event_time', { ascending: true }), signal),
    withAbortSignal(supabase
      .from('athlete_associations')
      .select('*')
      .order('name', { ascending: true }), signal),
    withAbortSignal(supabase
      .from('event_templates')
      .select('*')
      .order('updated_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('check_ins')
      .select('*')
      .order('check_in_date', { ascending: false })
      .order('created_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('training_checkouts')
      .select('*')
      .order('session_date', { ascending: false })
      .order('created_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('pain_reports')
      .select('*')
      .order('report_date', { ascending: false })
      .order('created_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('pain_issues')
      .select('*')
      .order('updated_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('saved_recovery_routines')
      .select('*')
      .order('is_favorite', { ascending: false })
      .order('updated_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('recovery_routine_completions')
      .select('*')
      .order('completed_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('recovery_plans')
      .select('*')
      .order('refreshed_at', { ascending: false })
      .limit(12), signal),
    withAbortSignal(supabase
      .from('tournaments')
      .select('*')
      .order('start_date', { ascending: true }), signal),
    withAbortSignal(supabase
      .from('share_audit_log')
      .select('*')
      .order('created_at', { ascending: false }), signal),
    withAbortSignal(supabase
      .from('daily_wellness')
      .select('*')
      .order('wellness_date', { ascending: false }), signal),
  ])

  if (scheduleResponse.error) throw scheduleResponse.error
  if (associationsResponse.error) throw associationsResponse.error
  if (eventTemplatesResponse.error) throw eventTemplatesResponse.error
  if (checkInsResponse.error) throw checkInsResponse.error
  if (checkoutsResponse.error) throw checkoutsResponse.error
  if (painReportsResponse.error) throw painReportsResponse.error
  if (painIssuesResponse.error) throw painIssuesResponse.error
  if (savedRoutinesResponse.error) throw savedRoutinesResponse.error
  if (recoveryCompletionsResponse.error) throw recoveryCompletionsResponse.error
  if (recoveryPlansResponse.error) throw recoveryPlansResponse.error
  if (tournamentsResponse.error) throw tournamentsResponse.error
  if (shareAuditResponse.error) throw shareAuditResponse.error
  if (wellnessResponse.error) throw wellnessResponse.error

  return {
    associations: associationsResponse.data.map(fromAssociationRow),
    eventTemplates: eventTemplatesResponse.data.map(fromEventTemplateRow),
    checkouts: checkoutsResponse.data.map(fromCheckoutRow),
    history: checkInsResponse.data.map(fromCheckInRow),
    painReports: painReportsResponse.data.map(fromPainReportRow),
    painIssues: painIssuesResponse.data.map(fromPainIssueRow),
    savedRoutines: savedRoutinesResponse.data.map(fromSavedRecoveryRoutineRow),
    recoveryCompletions: recoveryCompletionsResponse.data.map(fromRecoveryRoutineCompletionRow),
    recoveryPlans: recoveryPlansResponse.data.map(fromRecoveryPlanRow),
    shareAuditLogs: shareAuditResponse.data.map(fromShareAuditRow),
    schedule: scheduleResponse.data.map(fromScheduleRow),
    tournaments: tournamentsResponse.data.map(fromTournamentRow),
    wellness: wellnessResponse.data?.find((row) => row.wellness_date === format(new Date(), 'yyyy-MM-dd'))
      ? fromDailyWellnessRow(wellnessResponse.data.find((row) => row.wellness_date === format(new Date(), 'yyyy-MM-dd')))
      : null,
    wellnessHistory: (wellnessResponse.data ?? []).map(fromDailyWellnessRow),
  }
}

export async function createShareAuditLog(entry) {
  const { data, error } = await supabase
    .from('share_audit_log')
    .insert({
      recipient_label: entry.recipientLabel ?? '',
      report_reference_id: entry.reportReferenceId ?? null,
      report_type: entry.reportType,
    })
    .select('*')
    .single()

  if (error) throw error

  return fromShareAuditRow(data)
}

export async function recordLegalConsent(source) {
  const { data, error } = await supabase.rpc('record_legal_consent', {
    p_age_16_or_older_confirmed: true,
    p_categories: ['terms', 'privacy', 'sensitive_wellness_data'],
    p_policy_version: '2026-08-04',
    p_privacy_version: '2026-08-04',
    p_source: source,
    p_terms_version: '2026-08-04',
  })
  if (error) throw error
  return data
}

export async function deleteShareAuditLog(id) {
  const { error } = await supabase
    .from('share_audit_log')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function createTournament(tournament) {
  const { data, error } = await supabase
    .from('tournaments')
    .insert(toTournamentRow(tournament))
    .select('*')
    .single()

  if (error) throw error

  return fromTournamentRow(data)
}

export async function updateTournament(id, tournament) {
  const { data, error } = await supabase
    .from('tournaments')
    .update(toTournamentRow(tournament))
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error

  return fromTournamentRow(data)
}

export async function deleteTournament(id) {
  const { error } = await supabase
    .from('tournaments')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function saveTournamentWithGames(tournament, games) {
  const tournamentRow = { ...toTournamentRow(tournament), id: tournament.id }
  const gameRows = games.map((game) => ({ ...toScheduleRow(game), id: game.id }))
  const { data, error } = await supabase.rpc('save_tournament_with_games', {
    p_games: gameRows,
    p_tournament: tournamentRow,
  })
  if (error) throw error
  return {
    games: data.games.map(fromScheduleRow),
    tournament: fromTournamentRow(data.tournament),
  }
}

export async function deleteTournamentWithGames(tournamentId) {
  const { error } = await supabase.rpc('delete_tournament_with_games', { p_tournament_id: tournamentId })
  if (error) throw error
}

export async function upsertDailyWellness(wellness) {
  const { data, error } = await supabase
    .from('daily_wellness')
    .upsert(toDailyWellnessRow(wellness), { onConflict: 'user_id,wellness_date' })
    .select('*')
    .single()

  if (error) throw error

  return fromDailyWellnessRow(data)
}

export async function createPainIssue(issue) {
  const { data, error } = await supabase
    .from('pain_issues')
    .insert(toPainIssueRow(issue))
    .select('*')
    .single()

  if (error) throw error

  return fromPainIssueRow(data)
}

export async function updatePainIssue(id, issue) {
  const { data, error } = await supabase
    .from('pain_issues')
    .update(toPainIssueRow(issue))
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error

  return fromPainIssueRow(data)
}

export async function createSavedRecoveryRoutine(routine) {
  const { data, error } = await supabase
    .from('saved_recovery_routines')
    .insert(toSavedRecoveryRoutineRow(routine))
    .select('*')
    .single()

  if (error) throw error

  return fromSavedRecoveryRoutineRow(data)
}

export async function createRecoveryRoutineCompletion(completion) {
  const session = completion.routineSession ?? completion.details?.routineSession ?? completion.details?.completion?.session ?? completion.details?.plan?.routineSession ?? {}
  const status = session.status ?? completion.status ?? 'completed'
  const { data, error } = await supabase
    .from('recovery_routine_completions')
    .insert({
      record_type: 'mobility_routine',
      completion_json: completion.details ?? {},
      routine_type: session.routineType ?? completion.routineType ?? 'mobility',
      generated_at: session.generatedAt ?? completion.generatedAt ?? null,
      started_at: session.startedAt ?? completion.startedAt ?? null,
      finished_at: ['planned', 'in_progress'].includes(status) ? null : session.finishedAt ?? completion.finishedAt ?? completion.completedAt ?? new Date().toISOString(),
      planned_duration_seconds: session.plannedDurationSeconds ?? completion.plannedDurationSeconds ?? null,
      actual_duration_seconds: session.actualDurationSeconds ?? completion.actualDurationSeconds ?? null,
      movement_ids: session.movementIds ?? completion.movementIds ?? [],
      movement_order: session.movementOrder ?? completion.movementOrder ?? session.movementIds ?? completion.movementIds ?? [],
      planned_prescription: session.plannedPrescription ?? completion.plannedPrescription ?? {},
      completed_prescription: session.completedPrescription ?? completion.completedPrescription ?? {},
      movements_completed: session.movementsCompleted ?? completion.movementsCompleted ?? [],
      movements_skipped: session.movementsSkipped ?? completion.movementsSkipped ?? [],
      completion_percentage: session.completionPercentage ?? completion.completionPercentage ?? null,
      hurt_events: session.hurtEvents ?? completion.hurtEvents ?? [],
      modifications: session.modifications ?? completion.modifications ?? [],
      associated_event_id: session.associatedEventId ?? completion.associatedEventId ?? null,
      athlete_state: session.athleteState ?? completion.athleteState ?? {},
      equipment: session.equipment ?? completion.equipment ?? [],
      stated_goal: session.statedGoal ?? completion.statedGoal ?? '',
      status,
      exercise_statuses: session.exerciseStatuses ?? completion.exerciseStatuses ?? [],
      skip_events: session.skipEvents ?? completion.skipEvents ?? [],
      selected_time_seconds: session.selectedTimeSeconds ?? completion.selectedTimeSeconds ?? session.plannedDurationSeconds ?? completion.plannedDurationSeconds ?? null,
      generation_context: session.generationContext ?? completion.generationContext ?? {},
      routine_id: completion.routineId ?? null,
      source_checkout_id: completion.sourceCheckoutId ?? null,
    })
    .select('*')
    .single()

  if (error) throw error

  return fromRecoveryRoutineCompletionRow(data)
}

export async function updateRecoveryRoutineCompletion(id, completion) {
  const session = completion.routineSession ?? completion
  const { data, error } = await supabase
    .from('recovery_routine_completions')
    .update({
      record_type: 'mobility_routine',
      completion_json: completion.details ?? {},
      routine_type: session.routineType ?? 'full_body',
      generated_at: session.generatedAt ?? null,
      started_at: session.startedAt ?? null,
      finished_at: session.finishedAt ?? completion.completedAt ?? null,
      completed_at: session.finishedAt ?? completion.completedAt ?? new Date().toISOString(),
      planned_duration_seconds: session.plannedDurationSeconds ?? null,
      actual_duration_seconds: session.actualDurationSeconds ?? null,
      movement_ids: session.movementIds ?? [],
      movement_order: session.movementOrder ?? session.movementIds ?? [],
      planned_prescription: session.plannedPrescription ?? [],
      completed_prescription: session.completedPrescription ?? [],
      movements_completed: session.movementsCompleted ?? [],
      movements_skipped: session.movementsSkipped ?? [],
      completion_percentage: session.completionPercentage ?? null,
      hurt_events: session.hurtEvents ?? [],
      modifications: session.modifications ?? [],
      associated_event_id: session.associatedEventId ?? null,
      athlete_state: session.athleteState ?? {},
      equipment: session.equipment ?? [],
      stated_goal: session.statedGoal ?? '',
      status: session.status ?? 'completed',
      exercise_statuses: session.exerciseStatuses ?? [],
      skip_events: session.skipEvents ?? [],
      selected_time_seconds: session.selectedTimeSeconds ?? session.plannedDurationSeconds ?? null,
      generation_context: session.generationContext ?? {},
      source_checkout_id: completion.sourceCheckoutId ?? session.sourceCheckoutId ?? null,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error
  return fromRecoveryRoutineCompletionRow(data)
}

export async function upsertRecoveryPlan(plan) {
  if (!supabase) return null
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!user) throw new Error('Sign in to save a recovery plan.')
  const row = {
    record_type: 'recovery_plan',
    user_id: user.id,
    source_checkout_id: plan.sourceCheckoutId ?? null,
    source_event_id: plan.sourceEventId ?? null,
    next_event_id: plan.nextEventId ?? null,
    plan_json: plan.plan ?? {},
    context_snapshot: plan.contextSnapshot ?? {},
    input_signature: plan.inputSignature,
    engine_version: plan.engineVersion ?? 'deterministic-3.0.0',
    rule_version: plan.ruleVersion ?? 'recovery-rules-1.0.0',
    prompt_version: plan.promptVersion ?? null,
    catalog_version: plan.catalogVersion ?? 'recovery-catalog-2.0.0',
    action_statuses: plan.actionStatuses ?? {},
    plan_version: plan.planVersion ?? '1',
    completed_actions: plan.completedActions ?? [],
    dismissed_actions: plan.dismissedActions ?? [],
    refreshed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
  const { data, error } = await supabase.from('recovery_plans').upsert(row, { onConflict: 'user_id,input_signature' }).select('*').single()
  if (error) throw error
  return fromRecoveryPlanRow(data)
}

export async function recordRoutinePainEvent(event) {
  if (!supabase || !event?.movementId || !event?.actionTaken) return null
  const { data, error } = await supabase.from('routine_pain_events').insert({
    routine_completion_id: event.routineCompletionId ?? null,
    routine_id: event.routineId ?? null,
    source_checkout_id: event.sourceCheckoutId ?? event.checkoutId ?? null,
    movement_id: event.movementId,
    body_region: event.bodyRegion ?? '',
    side: event.side ?? 'not_applicable',
    response: event.response ?? 'meaningful_pain',
    action_taken: event.actionTaken,
    occurred_at: event.occurredAt ?? new Date().toISOString(),
    context_json: event.context ?? {},
  }).select('*').single()
  if (error) throw error
  return data
}

function inferActivityKind(value) {
  const text = String(value ?? '').toLowerCase()
  if (isCompetition({ type: text })) return 'competition'
  if (/gym|strength|lift|weight/.test(text)) return 'strength'
  if (/conditioning|interval|tempo|hills/.test(text)) return 'conditioning'
  if (/rest|recovery|mobility|flexibility/.test(text)) return 'recovery'
  if (/practice|training|session|skills/.test(text)) return 'training'
  return 'other'
}

function legacyImportance(value) {
  if (value === 'Required max effort') return 'priority'
  if (value === 'Required') return 'important'
  return 'normal'
}

export async function deleteRecoveryRoutineCompletion(id) {
  const { error } = await supabase
    .from('recovery_routine_completions')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function deleteRecoveryPlan(id) {
  const { error } = await supabase.from('recovery_plans').delete().eq('id', id)
  if (error) throw error
}

export async function loadPrivacyPreferences({ signal } = {}) {
  const { data, error } = await withAbortSignal(supabase
    .from('privacy_preferences')
    .select('*')
    .maybeSingle(), signal)

  if (error) throw error
  if (!data) return null

  return fromPrivacyPreferencesRow(data)
}

export async function loadAthleteProfile({ signal } = {}) {
  const { data, error } = await withAbortSignal(supabase
    .from('athlete_profiles')
    .select('*')
    .maybeSingle(), signal)

  if (error) throw error
  if (!data) return null

  const profile = fromAthleteProfileRow(data)
  const { data: athlete } = await withAbortSignal(supabase.from('athletes').select('id').eq('owner_user_id', data.user_id).maybeSingle(), signal)
  if (!athlete?.id) return profile
  const { data: physiology, error: physiologyError } = await withAbortSignal(supabase
    .from('athlete_physiology_profiles')
    .select('biological_sex, menstrual_context_enabled, menstrual_symptoms')
    .eq('athlete_id', athlete.id)
    .maybeSingle(), signal)
  if (physiologyError) throw physiologyError
  return {
    ...profile,
    athleteId: athlete.id,
    physiologySex: physiology?.biological_sex ?? '',
    menstrualContextEnabled: Boolean(physiology?.menstrual_context_enabled),
    menstrualSymptoms: physiology?.menstrual_symptoms ?? {},
  }
}

export async function upsertAthleteProfile(profile, { skipPhysiology = false } = {}) {
  const { data, error } = await supabase
    .from('athlete_profiles')
    .upsert(toAthleteProfileRow(profile), { onConflict: 'user_id' })
    .select('*')
    .single()

  if (error) throw error

  const savedProfile = fromAthleteProfileRow(data)
  if (skipPhysiology) {
    return {
      ...savedProfile,
      athleteId: profile.athleteId,
      physiologySex: profile.physiologySex ?? profile.biologicalSex ?? '',
      menstrualContextEnabled: Boolean(profile.menstrualContextEnabled),
      menstrualSymptoms: profile.menstrualSymptoms ?? {},
    }
  }
  const { data: athlete, error: athleteError } = await supabase.from('athletes').select('id').eq('owner_user_id', data.user_id).single()
  if (athleteError) throw athleteError
  const { error: physiologyError } = await supabase.from('athlete_physiology_profiles').upsert({
    athlete_id: athlete.id,
    biological_sex: profile.physiologySex ?? profile.biologicalSex ?? '',
    menstrual_context_enabled: Boolean(profile.menstrualContextEnabled),
    menstrual_symptoms: profile.menstrualSymptoms ?? {},
    updated_at: new Date().toISOString(),
  }, { onConflict: 'athlete_id' })
  if (physiologyError) throw physiologyError
  return { ...savedProfile, athleteId: athlete.id, physiologySex: profile.physiologySex ?? profile.biologicalSex ?? '' }
}

export async function upsertPrivacyPreferences(preferences) {
  const { data, error } = await supabase
    .from('privacy_preferences')
    .upsert(toPrivacyPreferencesRow(preferences), { onConflict: 'user_id' })
    .select('*')
    .single()

  if (error) throw error

  return fromPrivacyPreferencesRow(data)
}

export async function createRecommendationRecord({ athleteId, sourceType, sourceId, recommendation, contextSnapshot = {} }) {
  if (!athleteId || !recommendation) return null
  const { data, error } = await supabase.from('recommendations').insert({
    athlete_id: athleteId,
    source_type: sourceType,
    source_id: sourceId ?? null,
    schema_version: Number(recommendation.schemaVersion ?? 1),
    engine_version: recommendation.engineVersion ?? 'legacy',
    status: recommendation.status ?? 'adjust',
    confidence: Math.max(0, Math.min(1, Number(recommendation.confidence ?? 0.5))),
    score: Number.isFinite(Number(recommendation.score)) ? Number(recommendation.score) : null,
    result_json: recommendation,
    context_snapshot: contextSnapshot,
  }).select('*').single()
  if (error) throw error
  return data
}

export async function upsertRecommendationFeedback({ athleteId, recommendationId, usefulness, followedAction = null, comment = '' }) {
  if (!athleteId || !recommendationId) throw new Error('Recommendation feedback requires an athlete and recommendation.')
  const { data, error } = await supabase.from('recommendation_feedback').upsert({
    athlete_id: athleteId,
    recommendation_id: recommendationId,
    usefulness,
    followed_action: followedAction,
    comment,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'athlete_id,recommendation_id' }).select('*').single()
  if (error) throw error
  return data
}

export async function createRecoveryResponse({ athleteId, routineCompletionId, sourceCheckoutId, timing, response }) {
  if (!athleteId) throw new Error('Recovery response requires an athlete.')
  const { data, error } = await supabase.from('recovery_responses').insert({
    athlete_id: athleteId,
    routine_completion_id: routineCompletionId ?? null,
    source_checkout_id: sourceCheckoutId ?? null,
    response_timing: timing,
    fatigue: Number(response?.fatigue) || null,
    soreness: Number(response?.soreness) || null,
    pain_change: response?.painChange ?? 'unchanged',
    response_json: response ?? {},
  }).select('*').single()
  if (error) throw error
  return data
}

export async function upsertAthleteBaselines({ athleteId, records = [] }) {
  if (!athleteId || records.length === 0) return []
  const rows = records.map((record) => ({
    athlete_id: athleteId,
    metric_key: record.metricKey,
    cohort_key: record.cohortKey ?? 'all',
    window_days: record.windowDays ?? 28,
    sample_size: record.sampleSize ?? 0,
    baseline_value: record.value,
    confidence: record.confidence ?? 0,
    calculation_version: record.calculationVersion ?? 'baseline-2.0.0',
    calculated_at: new Date().toISOString(),
  }))
  const { data, error } = await supabase.from('athlete_baselines').upsert(rows, { onConflict: 'athlete_id,metric_key,cohort_key,window_days' }).select('*')
  if (error) throw error
  return data ?? []
}

export async function upsertAthleteInsights({ athleteId, insights = [] }) {
  if (!athleteId) return []
  const { error: expireError } = await supabase
    .from('athlete_insights')
    .update({ status: 'expired', updated_at: new Date().toISOString() })
    .eq('athlete_id', athleteId)
    .eq('status', 'active')
  if (expireError) throw expireError
  if (insights.length === 0) return []
  const rows = insights.map((insight) => ({
    athlete_id: athleteId,
    insight_key: insight.id,
    status: 'active',
    sample_size: insight.sampleSize ?? 0,
    confidence: insight.confidence ?? 0,
    window_start: insight.windowStart,
    window_end: insight.windowEnd,
    insight_json: insight,
    calculation_version: insight.version ?? 'insights-2.0.0',
    updated_at: new Date().toISOString(),
  }))
  const { data, error } = await supabase.from('athlete_insights').upsert(rows, {
    onConflict: 'athlete_id,insight_key,window_start,window_end',
  }).select('*')
  if (error) throw error
  return data ?? []
}

export async function createAssociation(name) {
  const { data, error } = await supabase
    .from('athlete_associations')
    .insert({ name })
    .select('*')
    .single()

  if (error) throw error

  return fromAssociationRow(data)
}

export async function createEventTemplate({ athleteId, name, template }) {
  const { data, error } = await supabase
    .from('event_templates')
    .insert({
      ...(athleteId ? { athlete_id: athleteId } : {}),
      name: name.trim(),
      template_json: template,
      updated_at: new Date().toISOString(),
    })
    .select('*')
    .single()

  if (error) throw error
  return fromEventTemplateRow(data)
}

export async function deleteEventTemplate(id) {
  const { error } = await supabase.from('event_templates').delete().eq('id', id)
  if (error) throw error
}

export async function updateAssociation(id, name) {
  const { data, error } = await supabase
    .from('athlete_associations')
    .update({ name, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error

  return fromAssociationRow(data)
}

export async function deleteAssociation(id) {
  const { error } = await supabase.from('athlete_associations').delete().eq('id', id)

  if (error) throw error
}

export async function createScheduleEvent(event) {
  const row = toScheduleRow(event)
  let { data, error } = await supabase
    .from('schedule_events')
    .insert(row)
    .select('*')
    .single()

  if (isUnreleasedScheduleColumnError(error)) {
    const retry = await supabase.from('schedule_events').insert(withoutUnreleasedScheduleColumns(row)).select('*').single()
    data = retry.data
    error = retry.error
  }

  if (error) throw error

  return fromScheduleRow(data)
}

export async function updateScheduleEvent(id, event) {
  const row = toScheduleRow(event)
  let { data, error } = await supabase
    .from('schedule_events')
    .update(row)
    .eq('id', id)
    .select('*')
    .single()

  if (isUnreleasedScheduleColumnError(error)) {
    const retry = await supabase.from('schedule_events').update(withoutUnreleasedScheduleColumns(row)).eq('id', id).select('*').single()
    data = retry.data
    error = retry.error
  }

  if (error) throw error

  return fromScheduleRow(data)
}

export function isUnreleasedScheduleColumnError(error) {
  if (!error) return false
  const details = `${error.code ?? ''} ${error.message ?? ''} ${error.details ?? ''}`
  return /PGRST204|schema cache/i.test(details)
    && /athlete_id|event_subtype|position_or_event|activity_kind|importance|expected_intensity|recurrence_rule|template_source_id|location_lat|location_lon/i.test(details)
}

export function withoutUnreleasedScheduleColumns(row) {
  const compatibleRow = { ...row }
  delete compatibleRow.athlete_id
  delete compatibleRow.event_subtype
  delete compatibleRow.position_or_event
  delete compatibleRow.activity_kind
  delete compatibleRow.importance
  delete compatibleRow.expected_intensity
  delete compatibleRow.recurrence_rule
  delete compatibleRow.template_source_id
  delete compatibleRow.location_lat
  delete compatibleRow.location_lon
  return compatibleRow
}

export async function deleteScheduleEvent(id) {
  const { error } = await supabase.rpc('delete_schedule_event_complete', { p_event_id: id })

  if (isMissingAtomicWriteRpc(error, 'delete_schedule_event_complete')) {
    await deleteScheduleEventLegacy(id)
    return
  }
  if (error) throw error
}

async function deleteScheduleEventLegacy(id) {
  const [checkInsResult, checkoutsResult] = await Promise.all([
    supabase.from('check_ins').select('id').eq('schedule_event_id', id),
    supabase.from('training_checkouts').select('id').eq('schedule_event_id', id),
  ])
  if (checkInsResult.error) throw checkInsResult.error
  if (checkoutsResult.error) throw checkoutsResult.error

  const sourceIds = [
    ...(checkInsResult.data ?? []).map((row) => row.id),
    ...(checkoutsResult.data ?? []).map((row) => row.id),
  ]
  if (sourceIds.length) {
    const { error: painError } = await supabase.from('pain_reports').delete().in('source_id', sourceIds)
    if (painError) throw painError
  }

  const { error: checkInError } = await supabase.from('check_ins').delete().eq('schedule_event_id', id)
  if (checkInError) throw checkInError
  const { error: checkoutError } = await supabase.from('training_checkouts').delete().eq('schedule_event_id', id)
  if (checkoutError) throw checkoutError
  const { error: eventError } = await supabase.from('schedule_events').delete().eq('id', id)
  if (eventError) throw eventError
}

export async function deleteHistoryEntryComplete(kind, id) {
  const { error } = await supabase.rpc('delete_history_entry_complete', { p_kind: kind, p_entry_id: id })
  if (error) throw error
}

export async function createCheckIn(checkIn, recommendation) {
  const { data, error } = await supabase
    .from('check_ins')
    .insert(toCheckInRow(checkIn, recommendation))
    .select('*')
    .single()

  if (error) throw error

  return fromCheckInRow(data)
}

export async function updateCheckIn(id, checkIn, recommendation) {
  const { data, error } = await supabase
    .from('check_ins')
    .update(toCheckInRow(checkIn, recommendation))
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error

  return fromCheckInRow(data)
}

export async function saveCheckInWithPainReports(checkIn, recommendation, reports, id = null) {
  const { data, error } = await supabase.rpc('save_checkin_with_pain_reports', {
    p_check_in: toCheckInRow(checkIn, recommendation),
    p_pain_reports: reports.map(toPainReportRow),
    p_check_in_id: id,
  })
  if (isMissingAtomicWriteRpc(error, 'save_checkin_with_pain_reports')) {
    const row = withoutUnknownCheckInFields(toCheckInRow(checkIn, recommendation))
    const query = id
      ? supabase.from('check_ins').update(row).eq('id', id)
      : supabase.from('check_ins').insert(row)
    const legacy = await query.select('*').single()
    if (legacy.error) throw legacy.error
    const record = fromCheckInRow(legacy.data)
    const painReports = await replaceLegacyPainReports('check_in', record.id, reports)
    return { record, painReports }
  }
  if (error) throw error
  return {
    record: fromCheckInRow(data.record),
    painReports: (data.painReports ?? []).map(fromPainReportRow),
  }
}

export async function deleteCheckInsForEvent(eventId) {
  if (!eventId) return

  const { error } = await supabase
    .from('check_ins')
    .delete()
    .eq('schedule_event_id', eventId)

  if (error) throw error
}

export async function deleteCheckIn(checkInId) {
  if (!checkInId) return

  const { error } = await supabase
    .from('check_ins')
    .delete()
    .eq('id', checkInId)

  if (error) throw error
}

export async function deleteCheckInsForDate(date) {
  const { error } = await supabase
    .from('check_ins')
    .delete()
    .eq('check_in_date', date)

  if (error) throw error
}

export async function clearCheckIns(cutoffDate) {
  let query = supabase.from('check_ins').delete()

  query = cutoffDate
    ? query.gte('check_in_date', cutoffDate)
    : query.not('id', 'is', null)

  const { error } = await query

  if (error) throw error
}

export async function clearTrainingCheckouts(cutoffDate) {
  let query = supabase.from('training_checkouts').delete()

  query = cutoffDate
    ? query.gte('session_date', cutoffDate)
    : query.not('id', 'is', null)

  const { error } = await query

  if (error) throw error
}

export async function deleteTrainingCheckoutsForEvent(eventId) {
  if (!eventId) return

  const { error } = await supabase
    .from('training_checkouts')
    .delete()
    .eq('schedule_event_id', eventId)

  if (error) throw error
}

export async function deleteTrainingCheckout(checkoutId) {
  if (!checkoutId) return

  const { error } = await supabase
    .from('training_checkouts')
    .delete()
    .eq('id', checkoutId)

  if (error) throw error
}

export async function clearPainReports(cutoffDate) {
  let query = supabase.from('pain_reports').delete()

  query = cutoffDate
    ? query.gte('report_date', cutoffDate)
    : query.not('id', 'is', null)

  const { error } = await query

  if (error) throw error
}

export async function createTrainingCheckout(event, checkout) {
  const { data, error } = await insertTrainingCheckout(event, checkout, true)

  if (isMissingRecommendationColumn(error) && checkout.recommendation) {
    const retry = await insertTrainingCheckout(event, checkout, false)

    if (retry.error) throw retry.error

    return {
      ...fromCheckoutRow(retry.data),
      recommendation: checkout.recommendation,
      recommendationNotPersisted: true,
    }
  }

  if (error) throw error

  return fromCheckoutRow(data)
}

export async function updateTrainingCheckout(id, event, checkout) {
  const { data, error } = await updateTrainingCheckoutRow(id, event, checkout, true)

  if (isMissingRecommendationColumn(error) && checkout.recommendation) {
    const retry = await updateTrainingCheckoutRow(id, event, checkout, false)

    if (retry.error) throw retry.error

    return {
      ...fromCheckoutRow(retry.data),
      recommendation: checkout.recommendation,
      recommendationNotPersisted: true,
    }
  }

  if (error) throw error

  return fromCheckoutRow(data)
}

export async function saveCheckoutWithPainReports(event, checkout, reports, id = null) {
  const { data, error } = await supabase.rpc('save_checkout_with_pain_reports', {
    p_checkout: toCheckoutRow(event, checkout),
    p_pain_reports: reports.map(toPainReportRow),
    p_checkout_id: id,
  })
  if (isMissingAtomicWriteRpc(error, 'save_checkout_with_pain_reports') || isCheckoutAtomicWritePermissionError(error)) {
    const row = withoutUnknownCheckoutFields(toCheckoutRow(event, checkout))
    const query = id
      ? supabase.from('training_checkouts').update(row).eq('id', id)
      : supabase.from('training_checkouts').insert(row)
    const legacy = await query.select('*').single()
    if (legacy.error) throw legacy.error
    const record = fromCheckoutRow(legacy.data)
    const painReports = await replaceLegacyPainReports('checkout', record.id, reports)
    return { record, painReports }
  }
  if (error) throw error
  return {
    record: fromCheckoutRow(data.record),
    painReports: (data.painReports ?? []).map(fromPainReportRow),
  }
}

function insertTrainingCheckout(event, checkout, includeRecommendation) {
  return supabase
    .from('training_checkouts')
    .insert(toCheckoutRow(event, checkout, { includeRecommendation }))
    .select('*')
    .single()
}

function updateTrainingCheckoutRow(id, event, checkout, includeRecommendation) {
  return supabase
    .from('training_checkouts')
    .update(toCheckoutRow(event, checkout, { includeRecommendation }))
    .eq('id', id)
    .select('*')
    .single()
}

function isMissingRecommendationColumn(error) {
  if (!error) return false

  return String(error.message ?? error.details ?? '')
    .toLowerCase()
    .includes('recommendation_json')
}

export function isMissingAtomicWriteRpc(error, functionName) {
  if (!error) return false
  const details = `${error.code ?? ''} ${error.message ?? ''} ${error.details ?? ''}`
  return /PGRST202|schema cache/i.test(details) && details.includes(functionName)
}

export function isCheckoutAtomicWritePermissionError(error) {
  if (!error || String(error.code ?? '') !== '42501') return false
  const details = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase()
  return details.includes('save_checkout_with_pain_reports_base')
}

export function withoutUnknownCheckInFields(row) {
  const compatibleRow = { ...row }
  for (const field of ['leg_heaviness', 'ready', 'stress', 'expected_difficulty']) {
    if (compatibleRow[field] == null) delete compatibleRow[field]
  }
  return compatibleRow
}

export function withoutUnknownCheckoutFields(row) {
  const compatibleRow = { ...row }
  for (const field of ['post_fatigue', 'post_soreness', 'mental_focus', 'motivation']) {
    if (compatibleRow[field] == null) delete compatibleRow[field]
  }
  return compatibleRow
}

async function replaceLegacyPainReports(sourceType, sourceId, reports) {
  const { error: deleteError } = await supabase.from('pain_reports').delete().eq('source_type', sourceType).eq('source_id', sourceId)
  if (deleteError) throw deleteError
  if (reports.length === 0) return []
  return createPainReports(reports.map((report) => ({ ...report, sourceId, sourceType })))
}

function normalizeLegacySportWorkload(workload = {}, units) {
  if (units === 'canonical-v1') return workload
  return Object.fromEntries(Object.entries(workload ?? {}).map(([key, value]) => [
    key,
    /yardage/i.test(key) && value !== ''
      ? yardsToMeters(value)
      : /distance/i.test(key) && value !== '' ? milesToMeters(value) : value,
  ]))
}

export async function createPainReports(reports) {
  if (reports.length === 0) return []

  const { data, error } = await supabase
    .from('pain_reports')
    .insert(reports.map(toPainReportRow))
    .select('*')

  if (error) throw error

  return data.map(fromPainReportRow)
}

export async function deletePainReport(id) {
  const { error } = await supabase.from('pain_reports').delete().eq('id', id)
  if (error) throw error
}

export async function deletePainReportsForSource(sourceType, sourceId) {
  if (!sourceId) return

  const { error } = await supabase
    .from('pain_reports')
    .delete()
    .eq('source_type', sourceType)
    .eq('source_id', sourceId)

  if (error) throw error
}

export async function deletePainReportsForSourceId(sourceId) {
  if (!sourceId) return
  const { error } = await supabase.from('pain_reports').delete().eq('source_id', sourceId)
  if (error) throw error
}
