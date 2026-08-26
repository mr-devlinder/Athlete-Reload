import { describe, expect, it } from 'vitest'
import { getProviderCapabilities, getVisibleProviderCapabilities } from './providerCapabilities'

function configured(provider, overrides = {}) {
  const prefix = `VITE_WEARABLE_${provider.toUpperCase()}`
  return {
    [`${prefix}_APPROVED`]: 'true',
    [`${prefix}_CALLBACK_VALID`]: 'true',
    [`${prefix}_CLIENT_ID`]: 'public-client-id',
    [`${prefix}_ENABLED`]: 'true',
    ...overrides,
  }
}

describe('wearable provider capability gating', () => {
  it('keeps providers hidden until every release condition is met', () => {
    expect(getVisibleProviderCapabilities({})).toEqual([])
    expect(getVisibleProviderCapabilities(configured('whoop', { VITE_WEARABLE_WHOOP_APPROVED: 'false' }))).toEqual([])
  })

  it('shows an approved web provider with valid public configuration', () => {
    expect(getVisibleProviderCapabilities(configured('oura')).map((provider) => provider.id)).toEqual(['oura'])
  })

  it('keeps native health sources hidden without a supported bridge', () => {
    const environment = configured('apple_health')
    expect(getVisibleProviderCapabilities(environment)).toEqual([])
    const apple = getProviderCapabilities(environment).find((provider) => provider.id === 'apple_health')
    expect(apple.readiness.environmentSupported).toBe(false)
  })
})

