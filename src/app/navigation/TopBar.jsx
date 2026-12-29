import { AppIcon } from '../../components/ui/AppIcon'
import { Menu } from '../../components/ui/overlays/OverlayPrimitives'
import { ThemeControl } from '../../components/ui/ThemeControl'

export function TopBar({ athleteName, isMenuOpen, onMenuOpenChange, onSettings, onSignOut, onThemeChange, theme }) {
  const trigger = <button aria-label="Account menu" className="top-bar-button" type="button"><AppIcon name="account" size={20} /></button>
  return (
    <header className="top-bar">
      <strong className="top-bar-name">Athlete Reload</strong>
      <div className="top-bar-actions">
        <ThemeControl compact onChange={onThemeChange} value={theme} />
        <Menu className="account-menu" label="Account menu" onOpenChange={onMenuOpenChange} open={isMenuOpen} placement="bottom-end" trigger={trigger}>
          <p className="account-menu-name">{athleteName}</p>
          <button onClick={onSettings} role="menuitem" type="button"><AppIcon name="settings" size={18} />Settings</button>
          <button onClick={onSignOut} role="menuitem" type="button"><AppIcon name="signout" size={18} />Sign out</button>
        </Menu>
      </div>
    </header>
  )
}
