import { lsKey } from '../storage/ns'

/**
 * archive.org answers every audio request with a redirect to the node that holds the item,
 * which costs 0.5-1 s before the first byte (measured 10 Dec 2026: 0.9-1.4 s against
 * 0.2-0.4 s for quranicaudio and mp3quran). The node for an item is the same for all its
 * files, so it is learnt once and the next surah goes straight there. Nodes do move, so a
 * learnt one is only trusted for a day, and the original URL stays as the fallback.
 */
const KEY = lsKey('ia-nodes')
const TTL = 24 * 3600 * 1000
const IA = /^https:\/\/archive\.org\/download\/([^/]+)\/(.+)$/

type Nodes = Record<string, { base: string; at: number }>

function read(): Nodes {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Nodes
  } catch {
    return {}
  }
}

/** The same file on the node already learnt for its item, or null. */
export function directUrl(url: string, now = Date.now()): string | null {
  const m = IA.exec(url)
  if (!m) return null
  const n = read()[m[1]]
  return n && now - n.at < TTL ? n.base + m[2] : null
}

/** Learn the node for this URL's item in the background, if it is not known yet. */
export function learnNode(url: string): void {
  const m = IA.exec(url)
  if (!m || directUrl(url) || typeof fetch === 'undefined') return
  void fetch(url, { method: 'HEAD' })
    .then((r) => {
      const mark = `/items/${m[1]}/`
      const i = r.url.indexOf(mark)
      if (!r.ok || i < 0) return
      const nodes = read()
      nodes[m[1]] = { base: r.url.slice(0, i + mark.length), at: Date.now() }
      localStorage.setItem(KEY, JSON.stringify(nodes))
    })
    .catch(() => {
      /* the redirect still works; this was only a shortcut */
    })
}
