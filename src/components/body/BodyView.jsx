import { useMemo, useState } from 'react'
import { getAreasToAsk, getPainTrails, getSoreAreaIds } from '../../domain/painTrail'
import { AppIcon } from '../ui/AppIcon'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { BodyFigure } from './BodyFigure'
import { LogPainDialog } from './LogPainDialog'
import { PainArea } from './PainArea'
import { AskAboutToday, TrailKey, TrailRow } from './PainTrail'
import { dateValue } from './recovery/recoveryRecords'
import { MobilityRoutines } from './recovery/MobilityRoutines'

export function BodyView({
  checkouts = [],
  history = [],
  painIssues = [],
  painReports = [],
  schedule = [],
  todayIso,
  weekStartsOn = 1,
  onLogPain,
  onRemovePainLog,
  onSavePainIssue,
  onSharePainIssue,
  ...routineProps
}) {
  const [openArea, setOpenArea] = useState(null)
  const [logging, setLogging] = useState(null)
  const trails = useMemo(() => getPainTrails({ checkouts, history, painReports, today: todayIso }), [checkouts, history, painReports, todayIso])
  const latestCheckout = useMemo(() => [...checkouts].sort((a, b) => dateValue(b) - dateValue(a))[0] ?? null, [checkouts])
  const latestEvent = schedule.find((event) => event.id === latestCheckout?.eventId)
  const listed = trails.filter((trail) => trail.current > 0 || trail.hurtCount > 0)
  const asking = getAreasToAsk(trails, { checkouts, history, painIssues, today: todayIso })
  const severities = Object.fromEntries(listed.map((trail) => [trail.id, trail.current]))
  const openTrail = trails.find((trail) => trail.id === openArea)

  function open(id) {
    if (!trails.some((trail) => trail.id === id)) {
      setLogging({ areaId: id })
      return
    }
    setOpenArea(id)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const logDialog = logging && (
    <LogPainDialog
      areaId={logging.areaId}
      onClose={() => setLogging(null)}
      onSave={onLogPain}
      severity={trails.find((trail) => trail.id === logging.areaId)?.current}
    />
  )

  if (openTrail) {
    return (
      <>
        <PainArea
          issues={painIssues}
          onBack={() => setOpenArea(null)}
          onLog={() => setLogging({ areaId: openTrail.id })}
          onRemoveLog={onRemovePainLog}
          onSaveIssue={onSavePainIssue}
          onShareIssue={onSharePainIssue}
          schedule={schedule}
          today={todayIso}
          trail={openTrail}
          weekStartsOn={weekStartsOn}
        />
        {logDialog}
      </>
    )
  }

  return (
    <DestinationCanvas
      action={<button className="primary-button compact-action" onClick={() => setLogging({ areaId: null })} type="button"><AppIcon name="plus" size={18} />Log pain</button>}
      id="body"
      title="Body"
    >
      <DestinationSection className="body-pain" destinationId="body" id="pain" label="Pain and injuries">
        {asking.length > 0 && <AskAboutToday onChange={(areaId) => setLogging({ areaId })} onLog={onLogPain} today={todayIso} trails={asking} />}
        <div className="body-figures">
          {['front', 'back'].map((view) => <BodyFigure key={view} onSelect={open} severities={severities} view={view} />)}
        </div>
        <div className="card body-trails">
          {listed.length === 0
            ? <p className="empty-note">Nothing is hurting right now. Tap the body to log something.</p>
            : <>{listed.map((trail) => <TrailRow key={trail.id} onOpen={() => open(trail.id)} today={todayIso} trail={trail} />)}<TrailKey /></>}
        </div>
      </DestinationSection>

      <DestinationSection destinationId="body" id="mobility" label="Comfort and mobility">
        <MobilityRoutines latestCheckout={latestCheckout} latestEvent={latestEvent} skippedAreas={getSoreAreaIds(trails, todayIso)} {...routineProps} />
      </DestinationSection>
      {logDialog}
    </DestinationCanvas>
  )
}
