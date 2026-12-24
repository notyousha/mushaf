import { lsKey } from '../storage/ns'

/**
 * The Android app opens the site with `?android=2` (android/app/build.gradle): that release can do what a page cannot,
 * asked for by a link the reader taps. Older releases, and a browser, never see the settings for it.
 */
const KEY = lsKey('v2-reminder')
export const inAndroidApp = (() => {
  if (typeof window === 'undefined') return false
  try {
    if (Number(new URLSearchParams(location.search).get('android')) >= 2) sessionStorage.setItem('android', '1')
    return sessionStorage.getItem('android') === '1'
  } catch {
    return false
  }
})()

/** The minute of the day the reminder was last set to here, or null. */
export const reminderAt = (): number | null => {
  const n = Number(localStorage.getItem(KEY) ?? NaN)
  return Number.isInteger(n) && n >= 0 && n < 1440 ? n : null
}

/** Opened from a tap, this hands the time to the app, which asks for notifications and sets the reminder. */
export const reminderLink = (minute: number | null) => `intent://remind?at=${minute ?? -1}#Intent;scheme=almauiza;package=com.almauiza.quran;end`

export function setReminder(minute: number | null) {
  minute === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, String(minute))
  location.href = reminderLink(minute)
}
