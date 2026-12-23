import { useEffect } from 'react'

/** Keeps the phone lit while `on`. The system drops the lock whenever the app is left, so it is asked for again on return. */
export function useAwake(on: boolean) {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
    if (!on || !wl) return
    let live = true
    let lock: { release: () => Promise<void> } | null = null
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      // Refused in battery saver: the screen then sleeps as usual.
      wl.request('screen').then((l) => {
        if (!live) return void l.release()
        lock = l
      }, () => {})
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', ask)
      void lock?.release().catch(() => {})
    }
  }, [on])
}
