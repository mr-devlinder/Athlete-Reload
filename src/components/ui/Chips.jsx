// One tap to choose, instead of opening a list.
export function Chips({ label, onChange, options, showLabel = true, value }) {
  return (
    <fieldset className="chips">
      <legend className={showLabel ? '' : 'sr-only'}>{label}</legend>
      <div>
        {options.map((option) => {
          const { label: name, value: id } = typeof option === 'object' ? option : { label: option, value: option }
          return <button aria-pressed={value === id} key={id} onClick={() => onChange(value === id ? '' : id)} type="button">{name}</button>
        })}
      </div>
    </fieldset>
  )
}
