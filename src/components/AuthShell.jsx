import { ArrowLeft } from 'lucide-react'
import '@fontsource-variable/geist'
import '@fontsource-variable/genos'
import appLogo from '../assets/athlete-reload-logo-transparent.png'
import runner from '../assets/landing/runner-wide.webp'
import { useBrowserTint } from '../hooks/useBrowserTint'

// Shared frame for every signed-out account screen: photo and headline on one side, the form on the other.
export function AuthShell({ backLabel = 'Back', children, onBack }) {
  useBrowserTint('#0b121b')
  const brand = <><img alt="" src={appLogo} /><span>Athlete Reload</span></>

  return (
    <div className="au">
      <div className="au-hero">
        <img alt="" className="au-photo" src={runner} />
        {onBack
          ? <button aria-label="Athlete Reload home" className="au-brand" onClick={onBack} type="button">{brand}</button>
          : <div className="au-brand">{brand}</div>}
        <div className="au-headline">
          <h1>Train with<br />intent.</h1>
          <p>Rise with insight.</p>
        </div>
      </div>
      <div className="au-main">
        <div className="au-column">
          {onBack && <button className="au-back" onClick={onBack} type="button"><ArrowLeft aria-hidden="true" size={18} />{backLabel}</button>}
          {children}
        </div>
      </div>
    </div>
  )
}
