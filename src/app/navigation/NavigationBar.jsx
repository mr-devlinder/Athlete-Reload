import { AppIcon } from '../../components/ui/AppIcon'
import { BrandMark } from '../../components/ui/BrandMark'

export function LiquidNavigation({
  activeView,
  athleteName = 'Athlete',
  className = '',
  lockedView = null,
  onSelect,
  onSignOut,
  views,
}) {
  return (
    <nav aria-label="Primary views" className={`liquid-navigation ${className}`.trim()}>
      <button aria-label="Home" className="sidebar-brand" onClick={() => onSelect('Home')} type="button">
        <span aria-hidden="true" className="sidebar-brand__mark"><BrandMark /></span>
        <span className="sidebar-brand__copy"><strong>Athlete Reload</strong><small>Performance system</small></span>
      </button>

      <p className="sidebar-section-label">Your day</p>

      <div className="sidebar-primary">
        {views.map((view) => {
          const viewKey = view.key ?? view.label
          const disabled = Boolean(lockedView && lockedView !== viewKey)
          return (
            <button
              aria-label={view.label}
              aria-current={activeView === viewKey ? 'page' : undefined}
              className={activeView === viewKey ? 'active' : ''}
              data-view={viewKey}
              disabled={disabled}
              key={viewKey}
              onClick={() => onSelect(viewKey)}
              type="button"
            >
              <span className="sidebar-nav-icon"><AppIcon name={view.icon} size={19} /></span>
              <span className="sidebar-nav-label">{view.label}</span>
              <i aria-hidden="true" />
            </button>
          )
        })}
      </div>

      <div className="sidebar-account">
        <div className="sidebar-athlete"><strong>{athleteName}</strong><small>Athlete account</small></div>
        <div className="sidebar-account-actions">
          <button aria-label="Open settings" className="sidebar-utility" onClick={() => onSelect('Settings')} type="button"><AppIcon name="status" size={17} /><span>Settings</span></button>
          <button aria-label="Sign out" className="sidebar-utility" onClick={onSignOut} type="button"><AppIcon name="arrow" size={17} /><span>Sign out</span></button>
        </div>
      </div>
    </nav>
  )
}
