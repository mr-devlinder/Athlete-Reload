export function BrandMark({ className = '' }) {
  return (
    <svg
      aria-hidden="true"
      className={`brand-mark ${className}`.trim()}
      fill="none"
      viewBox="0 0 124 62"
    >
      <path d="M3 31h34l7 14 12-38 15 48 15-28 7 4h28" />
    </svg>
  )
}
