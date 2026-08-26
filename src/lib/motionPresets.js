export const destinationOrder = ['Home', 'Nutrition', 'Recovery', 'Schedule', 'History']

export const motionTiming = {
  instant: 0.13,
  control: 0.18,
  surface: 0.28,
  route: 0.42,
}

export const motionPresets = {
  route_forward: {
    initial: { opacity: 0, x: 18, y: 4 },
    animate: { opacity: 1, x: 0, y: 0 },
    exit: { opacity: 0, x: -12, y: -2 },
    transition: { duration: motionTiming.route, ease: [0.22, 1, 0.36, 1] },
  },
  route_backward: {
    initial: { opacity: 0, x: -18, y: 4 },
    animate: { opacity: 1, x: 0, y: 0 },
    exit: { opacity: 0, x: 12, y: -2 },
    transition: { duration: motionTiming.route, ease: [0.22, 1, 0.36, 1] },
  },
  section_change: {
    transition: { type: 'spring', stiffness: 430, damping: 38, mass: 0.7 },
  },
  popover: {
    initial: { opacity: 0, scale: 0.97 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.98 },
    transition: { duration: motionTiming.instant, ease: [0.22, 1, 0.36, 1] },
  },
  sheet: {
    initial: { opacity: 0, x: 32 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 24 },
    transition: { type: 'spring', stiffness: 390, damping: 38, mass: 0.76 },
  },
  dialog: {
    initial: { opacity: 0, scale: 0.975, y: 8 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.985, y: 5 },
    transition: { duration: motionTiming.surface, ease: [0.22, 1, 0.36, 1] },
  },
  data_reveal: {
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: motionTiming.surface, ease: [0.22, 1, 0.36, 1] },
  },
  completion: {
    initial: { opacity: 0, scale: 0.92 },
    animate: { opacity: 1, scale: 1 },
    transition: { type: 'spring', stiffness: 480, damping: 28, mass: 0.6 },
  },
}

export function getRoutePreset(previousView, nextView, reduceMotion = false) {
  if (reduceMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      transition: { duration: motionTiming.instant },
    }
  }

  const previousIndex = destinationOrder.indexOf(previousView)
  const nextIndex = destinationOrder.indexOf(nextView)
  return motionPresets[nextIndex >= previousIndex ? 'route_forward' : 'route_backward']
}
