/**
 * Storage namespace. The preview build at /mushaf-preview/ shares the
 * notyousha.github.io origin, and so its IndexedDB, localStorage and Cache
 * Storage, with the real app. Preview builds set VITE_STORAGE_NS so nothing
 * they store can collide with, upgrade or wipe the real app's data.
 * Production leaves it unset, which keeps every name exactly as before.
 */
export const NS: string = import.meta.env.VITE_STORAGE_NS || 'mushaf'
export const IS_PREVIEW = NS !== 'mushaf'

/** localStorage key: `mushaf:theme` in production, `mushaf-preview:theme` in the preview. */
export const lsKey = (name: string, sep = ':'): string => NS + sep + name

/** Remembers a choice. A full or blocked storage must never stop what the reader was doing, so the choice is only lost. */
export function lsPut(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Nothing to do: it holds until the app is closed.
  }
}

/** Cache Storage names this build owns (Workbox runtime caches are prefixed in vite.config.ts). */
export const ownsCache = (cacheName: string): boolean =>
  !IS_PREVIEW || cacheName.startsWith(NS + '-') || cacheName.includes(import.meta.env.BASE_URL)
