import { getTimeParts, toStoredTime } from './timeValues'

export function TimePicker({ onChange, value }) {
  const parts = getTimeParts(value)

  function updateTime(part, nextValue) {
    onChange(toStoredTime({
      ...parts,
      [part]: nextValue,
    }))
  }

  return (
    <fieldset className="compact-field time-picker-field">
      <legend>Time</legend>
      <div className="time-picker">
        <select
          aria-label="Hour"
          value={parts.hour}
          onChange={(event) => updateTime('hour', event.target.value)}
        >
          {Array.from({ length: 12 }, (_, index) => String(index + 1)).map((hour) => (
            <option key={hour} value={hour}>{hour}</option>
          ))}
        </select>
        <span>:</span>
        <select
          aria-label="Minute"
          value={parts.minute}
          onChange={(event) => updateTime('minute', event.target.value)}
        >
          {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((minute) => (
            <option key={minute} value={minute}>{minute}</option>
          ))}
        </select>
        <select
          aria-label="AM or PM"
          value={parts.period}
          onChange={(event) => updateTime('period', event.target.value)}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </fieldset>
  )
}
