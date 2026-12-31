const styleLoaders = {
  shared: () => import('./components.css'),
  ui: () => import('./ui.css'),
  auth: () => Promise.all([import('./auth.css'), import('./landing.css')]),
  account: () => Promise.all([import('./account.css'), import('./integrations.css')]),
  checkIn: () => import('./check-in.css'),
  today: () => Promise.all([import('./today.css'), import('./fuel.css')]),
  body: () => Promise.all([import('./recovery.css'), import('./trail.css'), import('./body.css')]),
  schedule: () => import('./schedule.css'),
  trends: () => Promise.all([import('./trail.css'), import('./trends.css')]),
}

const stylePromises = new Map()

export function loadStyles(...names) {
  return Promise.all(names.map((name) => {
    if (!styleLoaders[name]) throw new Error(`Unknown style bundle: ${name}`)
    if (!stylePromises.has(name)) stylePromises.set(name, styleLoaders[name]())
    return stylePromises.get(name)
  }))
}
