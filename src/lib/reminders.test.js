import { describe, expect, it } from 'vitest'
import { showReminder } from './reminders'

describe('browser reminders', () => {
  it('does not crash where pages may not construct notifications', () => {
    class AndroidNotification { static permission = 'granted'; constructor() { throw new TypeError('Illegal constructor') } }
    expect(showReminder('Check in', 'a', AndroidNotification)).toBe(false)
  })

  it('stays quiet without permission', () => {
    class Denied { static permission = 'denied' }
    expect(showReminder('Check in', 'a', Denied)).toBe(false)
    expect(showReminder('Check in', 'a', undefined)).toBe(false)
  })
})
