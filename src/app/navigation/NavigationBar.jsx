import { AppIcon } from '../../components/ui/AppIcon'
import { BrandMark } from '../../components/ui/BrandMark'
import { views } from './views'

export function NavigationBar({ activeView, children, onSelect }) {
  return (
    <nav aria-label="Main" className="nav-bar">
      <button aria-label="Athlete Reload, go to Today" className="nav-brand" onClick={() => onSelect('Today')} type="button"><BrandMark /></button>
      <div className="nav-tabs">
        {views.map(({ icon, key }) => (
          <button aria-current={activeView === key ? 'page' : undefined} data-view={key} key={key} onClick={() => onSelect(key)} type="button">
            <AppIcon name={icon} size={21} />
            <span>{key}</span>
          </button>
        ))}
      </div>
      {children}
    </nav>
  )
}
