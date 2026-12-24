import { expect, it } from 'vitest'
import { reminderLink } from '../src/native/android'

it('hands the app a minute of the day, or none', () => {
  expect(reminderLink(750)).toBe('intent://remind?at=750#Intent;scheme=almauiza;package=com.almauiza.quran;end')
  expect(reminderLink(null)).toContain('at=-1#')
})
