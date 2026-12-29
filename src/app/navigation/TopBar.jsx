export function TopBar({ children }) {
  return (
    <header className="top-bar">
      <strong className="top-bar-name">Athlete Reload</strong>
      {children}
    </header>
  )
}
