import { useEffect, useRef } from 'react'
import { m, useReducedMotion } from 'motion/react'
import { motionPresets, motionTiming } from '../../../lib/motionPresets'

const storagePrefix = 'athlete-reload:destination:'

export function DestinationCanvas({ children, description, id, title }) {
  const scrollSaveTimer = useRef(null)

  useEffect(() => {
    const savedPosition = Number(readSessionValue(`${storagePrefix}${id}:scroll`) ?? 0)
    requestAnimationFrame(() => window.scrollTo({ top: Math.max(0, savedPosition), behavior: 'instant' }))
    const savePosition = () => {
      window.clearTimeout(scrollSaveTimer.current)
      scrollSaveTimer.current = window.setTimeout(() => writeSessionValue(`${storagePrefix}${id}:scroll`, String(window.scrollY)), 80)
    }
    window.addEventListener('scroll', savePosition, { passive: true })
    return () => {
      window.removeEventListener('scroll', savePosition)
      window.clearTimeout(scrollSaveTimer.current)
    }
  }, [id])

  return (
    <div className={`destination-canvas destination-canvas--${id}`} data-destination={id}>
      <header className="destination-canvas__intro">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </header>
      <div className="destination-canvas__sections">{children}</div>
    </div>
  )
}

export function DestinationSection({ children, className = '', destinationId, id, label, ...props }) {
  const reduceMotion = useReducedMotion()
  const reveal = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: motionTiming.instant } }
    : { initial: motionPresets.data_reveal.initial, animate: motionPresets.data_reveal.animate, transition: motionPresets.data_reveal.transition }
  return <m.section aria-label={label} className={`destination-section ${className}`.trim()} data-destination-section={id} id={`${destinationId}-${id}`} {...reveal} {...props}>{children}</m.section>
}

function readSessionValue(key) {
  try { return globalThis.sessionStorage?.getItem(key) ?? null } catch { return null }
}

function writeSessionValue(key, value) {
  try { globalThis.sessionStorage?.setItem(key, value) } catch { /* persistence is optional when storage is unavailable */ }
}
