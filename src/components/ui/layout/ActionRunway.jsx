import { m, useReducedMotion } from 'motion/react'
import { AppIcon } from '../AppIcon'

export function ActionRunway({ items, label = 'Action runway' }) {
  const reduceMotion = useReducedMotion()
  return (
    <ol aria-label={label} className="action-runway">
      {items.map((item, index) => (
        <m.li
          animate={{ opacity: 1, x: 0 }}
          className={`action-runway__item action-runway__item--${item.tone ?? 'neutral'}${item.complete ? ' is-complete' : ''}`}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
          key={item.id}
          transition={{ delay: reduceMotion ? 0 : Math.min(index * 0.035, 0.14), duration: reduceMotion ? 0.12 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="action-runway__rail" aria-hidden="true"><i /></span>
          <div className="action-runway__time">{item.time}</div>
          <div className="action-runway__content">
            <span className="action-runway__icon"><AppIcon name={item.icon ?? (item.complete ? 'status' : 'arrow')} size={18} /></span>
            <div><strong>{item.title}</strong>{item.detail && <p>{item.detail}</p>}</div>
            {item.action && <button className="action-runway__action" onClick={item.action.onClick} type="button">{item.action.label}<AppIcon name="arrow" size={16} /></button>}
          </div>
        </m.li>
      ))}
    </ol>
  )
}
