import { getAthleteSports, sportOptions } from '../../data/sports'

// The main sport, then any others. Each event can belong to any of them.
export function SportFields({ onChange, profile }) {
  const [main = '', ...others] = profile.sport ? getAthleteSports(profile) : []
  const save = (sport, rest) => onChange({ position: '', sport, sportProfiles: [...new Set(rest)].filter((name) => name && name !== sport).map((name) => ({ sport: name })) })
  const free = sportOptions.filter((name) => name !== main && !others.includes(name))

  return (
    <>
      <label className="select-field">
        Main sport
        <select onChange={(event) => save(event.target.value, others)} required value={main}>
          <option value="">Choose a sport</option>
          {sportOptions.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      {main && (
        <div className="select-field other-sports">
          {others.length > 0 && <div className="chips"><div>{others.map((name) => <button aria-label={`Remove ${name}`} key={name} onClick={() => save(main, others.filter((other) => other !== name))} type="button">{name} ×</button>)}</div></div>}
          <select aria-label="Add another sport" onChange={(event) => save(main, [...others, event.target.value])} value="">
            <option value="">Add another sport</option>
            {free.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
      )}
    </>
  )
}
