import { useEffect, useEffectEvent, useState } from 'react'
import appLogo from '../../assets/athlete-reload-logo-transparent.png'

export function StartupLoader({ isReady, motion = 'full', onComplete }) {
  const [cycleComplete, setCycleComplete] = useState(false)
  const [isExiting, setIsExiting] = useState(false)
  const completeStartup = useEffectEvent(onComplete)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.documentElement.classList.add('startup-active')
    document.body.classList.add('startup-active')
    document.body.style.overflow = 'hidden'
    return () => {
      document.documentElement.classList.remove('startup-active')
      document.body.classList.remove('startup-active')
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setCycleComplete(true), 2200)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!isReady || !cycleComplete || isExiting) return undefined
    setIsExiting(true)
    }, [cycleComplete, isExiting, isReady])

  useEffect(() => {
    if (!isExiting) return undefined
    const timer = window.setTimeout(completeStartup, 650)
    return () => window.clearTimeout(timer)
  }, [isExiting])

  return (
    <div className={`startup-loader motion-${motion}${isExiting ? ' is-exiting' : ''}`} role="status" aria-label="Loading Athlete Reload">
      <div className="startup-loader-glow" aria-hidden="true" />
      <div className="startup-loader-mark" aria-hidden="true">
        <span className="startup-loader-orbit orbit-one" />
        <span className="startup-loader-orbit orbit-two" />
        <span className="startup-loader-scan" />
        <img src={appLogo} alt="" />
      </div>
      <div className="startup-loader-copy">
        <p>ATHLETE</p>
        <h1>RELOAD</h1>
        <span>Preparing your performance hub</span>
      </div>
      <div className="startup-loader-meter" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i />
      </div>
    </div>
  )
}
