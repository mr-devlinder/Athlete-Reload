import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion } from 'motion/react'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/newsreader'
import './styles/app.css'
import { loadStyles } from './styles/load.js'
import App from './app/App.jsx'
import { AppErrorBoundary } from './components/ui/AppErrorBoundary.jsx'
import { OverlayProvider } from './components/ui/overlays/OverlayProvider.jsx'

const loadMotionFeatures = () => import('./lib/motionFeatures.js').then((module) => module.default)

loadStyles('shared', 'workflows').then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <LazyMotion features={loadMotionFeatures} strict>
        <OverlayProvider>
          <AppErrorBoundary feature="app-shell"><App /></AppErrorBoundary>
        </OverlayProvider>
      </LazyMotion>
    </StrictMode>,
  )
})
