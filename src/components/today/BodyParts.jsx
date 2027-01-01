import { useState } from 'react'

const SLEEP_NEED = 8

// Legs, upper body and sleep, each with a word and a color. Tap one to see what's behind it.
export function BodyParts({ body, sleep }) {
  const [open, setOpen] = useState('')
  const hours = sleep == null || sleep === '' ? null : Number(sleep)
  if (!body && hours == null) return null

  return (
    <section aria-label="Your body" className="body-parts card">
      {body && [['Upper body', 'upper'], ['Legs', 'legs']].map(([name, part]) => {
        const { causes, value, word } = body[part]
        const row = <><strong>{name}</strong><b className={word.toLowerCase()}>{word}</b><i aria-hidden="true" className={word.toLowerCase()}><span style={{ width: `${value}%` }} /></i></>
        return (
          <div key={part}>
            {causes.length > 0
              ? <button aria-expanded={open === part} onClick={() => setOpen(open === part ? '' : part)} type="button">{row}</button>
              : <p className="body-parts-row">{row}</p>}
            {open === part && <ul>{causes.map((cause) => <li key={cause}>{cause}</li>)}</ul>}
          </div>
        )
      })}
      {hours != null && <p className="body-parts-row"><strong>Sleep</strong><b className="sleep">{hours} hours</b><i aria-hidden="true" className="sleep"><span style={{ width: `${Math.min(100, (hours / SLEEP_NEED) * 100)}%` }} /></i></p>}
    </section>
  )
}
