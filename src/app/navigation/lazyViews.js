import { lazy } from 'react'
import { loadStyles } from '../../styles/load'

// Each screen brings its own styles, and loads once.
const loaders = {
  Today: () => load('today', () => import('../../components/today/TodayView')),
  Schedule: () => load('schedule', () => import('../../components/schedule/ScheduleView')),
  Body: () => load('body', () => import('../../components/body/BodyView')),
  Trends: () => load('trends', () => import('../../components/trends/TrendsView')),
  CheckIn: () => load('checkIn', () => import('../../components/check-in/CheckInView')),
  Account: () => load('account', () => import('../../components/account/AccountPrivacyView')),
  Auth: () => load('auth', () => import('../../components/auth/AuthGate')),
}
const promises = {}

function load(styleName, importModule) {
  return Promise.all([loadStyles(styleName), importModule()]).then(([, module]) => module)
}

function loadView(name) {
  promises[name] ??= loaders[name]()
  return promises[name]
}

function lazyView(name, exportName) {
  return lazy(() => loadView(name).then((module) => ({ default: module[exportName] })))
}

export function preloadViews() {
  return Promise.all(['Today', 'Schedule', 'Body', 'Trends', 'Auth'].map(loadView))
}

export const TodayView = lazyView('Today', 'TodayView')
export const ScheduleView = lazyView('Schedule', 'ScheduleView')
export const BodyView = lazyView('Body', 'BodyView')
export const TrendsView = lazyView('Trends', 'TrendsView')
export const CheckInView = lazyView('CheckIn', 'CheckInView')
export const AccountPrivacyView = lazyView('Account', 'AccountPrivacyView')
export const AuthGate = lazyView('Auth', 'AuthGate')
