import { AppIcon } from './AppIcon'

const options = [
  ['light', 'Light'],
  ['dark', 'Dark'],
]

export function ThemeControl({ compact = false, onChange, value = 'light' }) {
  if (compact) {
    const next = value === 'dark' ? 'light' : 'dark'
    return (
      <button
        aria-label={`Theme: ${value}. Switch to ${next}`}
        className="theme-control-compact"
        onClick={() => onChange?.(next)}
        title={`Theme: ${value}`}
        type="button"
      >
        <AppIcon name={value === 'dark' ? 'moon' : 'sun'} size={17} />
      </button>
    )
  }

  return (
    <div aria-label="Color theme" className="theme-control" role="group">
      {options.map(([option, label]) => (
        <button
          aria-pressed={value === option}
          className={value === option ? 'active' : ''}
          key={option}
          onClick={() => onChange?.(option)}
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  )
}
