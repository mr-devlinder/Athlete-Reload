import { useEffect } from 'react'

const steps = {
  schedule: { title: 'Add your first event', body: 'A practice, game, lift or run. Everything else builds around it.' },
  today: { title: 'Today', body: 'What to do now. Check in before each event, check out after, and log food and water.' },
  body: { title: 'Body', body: 'What hurts and how it is going, plus recovery and mobility.' },
  trends: { title: 'Trends', body: 'How your readiness, training and pain change over time.' },
}

// A small card that never blocks the app. It names one tab at a time.
export function GuidedTour({ onBack, onFinish, onNext, phase }) {
  const step = steps[phase]
  const tab = phase === 'schedule' ? null : step?.title

  useEffect(() => {
    if (!tab) return undefined
    const button = document.querySelector(`[data-view="${tab}"]`)
    button?.classList.add('tour-highlight')
    return () => button?.classList.remove('tour-highlight')
  }, [tab])

  if (!step) return null
  return (
    <section aria-label="Quick tour" className="guided-tour" role="region">
      <h2>{step.title}</h2>
      <p>{step.body}</p>
      <div>
        <button className="text-button" onClick={onFinish} type="button">Skip</button>
        {phase === 'schedule'
          ? <button className="primary-button" onClick={() => document.querySelector('[data-tour="add-event"]')?.click()} type="button">Add event</button>
          : <>
              {phase !== 'today' && <button className="secondary-button" onClick={onBack} type="button">Back</button>}
              <button className="primary-button" onClick={onNext} type="button">{phase === 'trends' ? 'Done' : 'Next'}</button>
            </>}
      </div>
    </section>
  )
}
