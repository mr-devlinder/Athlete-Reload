import { AppIcon } from '../../components/ui/AppIcon'
import { Menu } from '../../components/ui/overlays/OverlayPrimitives'
import { ThemeControl } from '../../components/ui/ThemeControl'

export function AccountControls({ app, placement }) {
  const trigger = <button aria-label="Account menu" className="account-button" type="button"><AppIcon name="account" size={20} /></button>

  function openSettings() {
    app.setIsAccountMenuOpen(false)
    app.selectNavigationView('Settings')
  }

  return (
    <div className="account-controls">
      <ThemeControl compact onChange={(theme) => app.updateDisplayPreference('theme', theme)} value={app.displayPreferences.theme} />
      <Menu className="account-menu" label="Account menu" onOpenChange={app.setIsAccountMenuOpen} open={app.isAccountMenuOpen} placement={placement} trigger={trigger}>
        <p className="account-menu-name">{app.athleteDisplayName}</p>
        <button onClick={openSettings} role="menuitem" type="button"><AppIcon name="settings" size={18} />Settings</button>
        <button onClick={app.requestSignOut} role="menuitem" type="button"><AppIcon name="signout" size={18} />Sign out</button>
      </Menu>
    </div>
  )
}
