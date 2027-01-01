const painLeft = { painArea: 'Show where it hurts.', painDetails: 'Say what the pain feels like and if it changes how you move.' }

export function SubmitBar({ isSaving, label, missing }) {
  const pain = missing.map((field) => painLeft[field]).find(Boolean)
  return (
    <footer className="question-submit">
      <p aria-live="polite">{missing.length === 1 && pain ? pain : missing.length ? `${missing.length} left` : ''}</p>
      <button className="primary-button" disabled={isSaving || missing.length > 0} type="submit">{isSaving ? 'Saving…' : label}</button>
    </footer>
  )
}
