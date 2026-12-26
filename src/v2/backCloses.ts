import { useEffect, useRef } from 'react'

type Watcher = { onclose: (() => void) | null; destroy: () => void }

/**
 * Android's Back closes what is open instead of leaving the screen under it (or the app). Chrome's own CloseWatcher
 * asks for it without a step in the history; Safari has no Back and no CloseWatcher, and nothing changes there.
 * `open` may be a step: each new one is asked for afresh.
 */
export function useBackCloses(open: unknown, close: () => void) {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => {
    const Watch = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher
    if (!open || !Watch) return
    const w = new Watch()
    w.onclose = () => latest.current()
    return () => w.destroy()
  }, [open])
}
