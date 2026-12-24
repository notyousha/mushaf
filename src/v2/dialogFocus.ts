import { useEffect, useRef, type RefObject } from 'react'

/** A dialog takes the focus when it opens (and when `step` changes inside it), and gives it back where it was. */
export function useDialogFocus(el: RefObject<HTMLElement | null>, step?: unknown) {
  const before = useRef<Element | null>(null)
  useEffect(() => {
    before.current = document.activeElement
    return () => {
      const b = before.current
      if (b instanceof HTMLElement && b.isConnected) b.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    const d = el.current
    if (!d || d.contains(document.activeElement)) return
    d.tabIndex = -1
    d.focus({ preventScroll: true })
  }, [step])
}
