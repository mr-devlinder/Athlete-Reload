import { ArrowLeft } from 'lucide-react'
import '@fontsource-variable/geist'
import '@fontsource-variable/genos'
import appLogo from '../../assets/athlete-reload-logo-transparent.png'
import { useBrowserTint } from '../../hooks/useBrowserTint'

// Shared full-page frame for every signed-out account screen: logo top left, back top right, form in the middle.
export function AuthShell({ backLabel = 'Back', children, onBack, onHome = onBack }) {
  useBrowserTint('#f7f3ea')
  const brand = <><img alt="" src={appLogo} /><span>Athlete Reload</span></>

  return (
    <div className="au">
      <header>
        {onHome
          ? <button aria-label="Athlete Reload home" className="au-brand" onClick={onHome} type="button">{brand}</button>
          : <div className="au-brand">{brand}</div>}
        {onBack && <button className="au-back" onClick={onBack} type="button"><ArrowLeft aria-hidden="true" size={18} />{backLabel}</button>}
      </header>
      <main className="au-main">
        <div className="au-column">
          {children}
        </div>
      </main>
    </div>
  )
}
