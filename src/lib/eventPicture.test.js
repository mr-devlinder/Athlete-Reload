import { expect, it } from 'vitest'
import { eventPicture, eventPictureName } from './eventPicture'

it('matches the picture to the event', () => {
  expect(eventPictureName({ type: 'Lift', eventSubtype: 'Upper body' }, 'Soccer')).toBe('lift')
  expect(eventPictureName({ type: 'Lift', eventSubtype: 'Lower body' }, 'Soccer')).toBe('legs')
  expect(eventPictureName({ type: 'Game' }, 'Soccer')).toBe('game')
  expect(eventPictureName({ type: 'Practice', surface: 'Indoor' }, 'Soccer')).toBe('futsal')
  expect(eventPictureName(null, 'Soccer')).toBe('rest')
  expect(eventPictureName({ type: 'Practice' }, 'Other')).toBe('rest')
  expect(eventPicture({ type: 'Game' }, 'Soccer')).toContain('game')
})
