const PROVIDERS = [
  { id: 'apple_health', label: 'Apple Health', nativeOnly: true, nativePlatform: 'ios' },
  { id: 'health_connect', label: 'Health Connect', nativeOnly: true, nativePlatform: 'android' },
  { id: 'whoop', label: 'WHOOP' },
  { id: 'garmin', label: 'Garmin' },
  { id: 'oura', label: 'Oura' },
  { id: 'coros', label: 'COROS' },
]

const CAPABILITIES = [
  'Sleep and timing',
  'Resting heart rate',
  'HRV',
  'Workouts and training demand',
]

function readFlag(value) {
  return String(value ?? '').toLowerCase() === 'true'
}

function prefixFor(providerId) {
  return `VITE_WEARABLE_${providerId.toUpperCase()}`
}

export function getProviderCapabilities(environment = import.meta.env) {
  const nativeBridgeEnabled = readFlag(environment.VITE_NATIVE_HEALTH_BRIDGE_ENABLED)

  return PROVIDERS.map((provider) => {
    const prefix = prefixFor(provider.id)
    const featureEnabled = readFlag(environment[`${prefix}_ENABLED`])
    const approved = readFlag(environment[`${prefix}_APPROVED`])
    const callbackValid = readFlag(environment[`${prefix}_CALLBACK_VALID`])
    const publicClientConfigured = Boolean(String(environment[`${prefix}_CLIENT_ID`] ?? '').trim())
    const environmentSupported = !provider.nativeOnly || nativeBridgeEnabled
    const visible = featureEnabled && approved && callbackValid && publicClientConfigured && environmentSupported

    return {
      ...provider,
      capabilities: CAPABILITIES,
      visible,
      readiness: {
        approved,
        callbackValid,
        environmentSupported,
        featureEnabled,
        publicClientConfigured,
      },
    }
  })
}

export function getVisibleProviderCapabilities(environment = import.meta.env) {
  return getProviderCapabilities(environment).filter((provider) => provider.visible)
}

export const DATA_SOURCE_STATUS = {
  available: 'Available',
  connected: 'Connected',
  paused: 'Paused',
  permission_expired: 'Permission expired',
  sync_problem: 'Sync problem',
  not_supported: 'Not supported',
  revoked: 'Disconnected',
}

