import { useEffect, useState } from 'react'

/**
 * The 604 pages as small pictures in one file (scripts/page-thumbs.*), so the row of pages is full however fast it is
 * flicked: drawn as they came by, each took its own font and words. The file is kept with the app itself and works offline.
 */
let file: Promise<ArrayBuffer | null> | null = null
let whole: ArrayBuffer | null = null
const urls = new Map<number, string>()

/** Asked for as the reader opens; what fails is asked again the next time. */
export function loadThumbs(): Promise<ArrayBuffer | null> {
  return (file ??= fetch(`${import.meta.env.BASE_URL}page-thumbs.bin`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null)
    .then((b) => {
      // Something else answered in its place: the pages are drawn as before.
      whole = b && b.byteLength > 605 * 4 && new DataView(b).getUint32(0, true) === 605 * 4 && new DataView(b).getUint32(604 * 4, true) === b.byteLength ? b : null
      if (!whole) file = null
      return whole
    }))
}

/** The picture of a page: its ink as alpha, to be filled with the paper's own ink. */
export function thumbOf(n: number): string | null {
  if (!whole || n < 1 || n > 604) return null
  let url = urls.get(n)
  if (!url) {
    const at = new DataView(whole)
    url = URL.createObjectURL(new Blob([whole.slice(at.getUint32((n - 1) * 4, true), at.getUint32(n * 4, true))], { type: 'image/webp' }))
    urls.set(n, url)
  }
  return url
}

export function useThumbs(): boolean {
  const [there, setThere] = useState(!!whole)
  useEffect(() => {
    let live = true
    if (!there) void loadThumbs().then((b) => live && setThere(!!b))
    return () => {
      live = false
    }
  }, [])
  return there
}
