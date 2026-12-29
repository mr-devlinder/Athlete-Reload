import { useMemo } from 'react'
import { findRecoveryPlanForCheckout } from '../../domain/recovery/recoveryPlanIdentity'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { PainIssues } from './PainIssues'
import { getPainIssueSummaries } from './painSummaries'
import { MobilityRoutines } from './recovery/MobilityRoutines'
import { dateValue, hasRecoveryPlan } from './recovery/recoveryRecords'
import { RecoveryPlanPanel } from './recovery/RecoveryPlanPanel'

export function BodyView({
  checkouts = [],
  generatedPlan,
  generationStatus = 'idle',
  painIssues = [],
  painReports = [],
  recoveryPlans = [],
  schedule = [],
  onGenerateRecoveryPlan,
  onSavePainIssue,
  onSharePainIssue,
  ...routineProps
}) {
  const latestCheckout = useMemo(() => [...checkouts].sort((a, b) => dateValue(b) - dateValue(a))[0] ?? null, [checkouts])
  const latestEvent = schedule.find((event) => event.id === latestCheckout?.eventId)
  const plan = getCurrentPlan(recoveryPlans, generatedPlan, latestCheckout)

  return (
    <DestinationCanvas id="body" title="Body">
      <DestinationSection destinationId="body" id="pain" label="Pain and injuries">
        <PainIssues issues={painIssues} onSaveIssue={onSavePainIssue} onShareIssue={onSharePainIssue} reportGroups={getPainIssueSummaries(painReports)} />
      </DestinationSection>

      <DestinationSection className="recovery-view" destinationId="body" id="recovery" label="Recovery plan">
        <RecoveryPlanPanel
          checkout={latestCheckout}
          event={latestEvent}
          loading={generationStatus === 'loading'}
          onGenerate={onGenerateRecoveryPlan}
          onViewMobility={() => document.getElementById('body-mobility')?.scrollIntoView({ behavior: 'smooth' })}
          plan={plan}
          status={generationStatus}
        />
      </DestinationSection>

      <DestinationSection destinationId="body" id="mobility" label="Mobility routines">
        <MobilityRoutines latestCheckout={latestCheckout} latestEvent={latestEvent} {...routineProps} />
      </DestinationSection>
    </DestinationCanvas>
  )
}

function getCurrentPlan(recoveryPlans, generatedPlan, checkout) {
  const saved = findRecoveryPlanForCheckout(recoveryPlans, checkout?.id)
  if (hasRecoveryPlan(saved?.plan)) {
    return { ...saved.plan, generatedAt: saved.generatedAt ?? saved.refreshedAt, recordType: 'recovery_plan', sourceCheckoutId: checkout.id }
  }
  const belongsHere = !generatedPlan?.sourceCheckoutId || generatedPlan.sourceCheckoutId === checkout?.id
  return belongsHere && hasRecoveryPlan(generatedPlan) ? generatedPlan : null
}
