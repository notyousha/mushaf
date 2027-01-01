/** The portraits, fetched once the app has settled, so a list of reciters opens with its faces already there. */
const kept: HTMLImageElement[] = []
export function warmFaces(urls: string[]) {
  if (kept.length || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
  const rest = [...new Set(urls)]
  // A few at a time: what the reader has asked for meanwhile goes first.
  const next = () => {
    const src = rest.shift()
    if (!src) return
    const img = new Image()
    img.onload = img.onerror = next
    img.src = src
    kept.push(img)
  }
  for (let i = 0; i < 4; i++) next()
}
