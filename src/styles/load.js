const styleLoaders = {
  shared: () => import('./components.css'),
  workflows: () => import('./workflows.css'),
  auth: () => Promise.all([import('./auth.css'), import('./landing.css')]),
  account: () => Promise.all([import('./account.css'), import('./integrations.css')]),
  checkIn: () => Promise.all([import('./check-in.css'), import('./readiness.css')]),
  today: () => Promise.all([import('./today.css'), import('./readiness.css'), import('./athlete-data.css')]),
  fuel: () => import('./fuel.css'),
  recovery: () => import('./recovery.css'),
  schedule: () => import('./schedule.css'),
  progress: () => Promise.all([import('./progress.css'), import('./athlete-data.css')]),
}

const stylePromises = new Map()

export function loadStyles(...names) {
  return Promise.all(names.map((name) => {
    if (!styleLoaders[name]) throw new Error(`Unknown style bundle: ${name}`)
    if (!stylePromises.has(name)) stylePromises.set(name, styleLoaders[name]())
    return stylePromises.get(name)
  }))
}
