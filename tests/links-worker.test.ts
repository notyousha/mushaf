import { afterEach, beforeEach, expect, it, vi } from 'vitest'
// @ts-expect-error plain JS, deployed on its own
import worker from '../worker/src/index.js'
// @ts-expect-error plain JS, deployed on its own
import { KEPT } from '../worker/src/links.js'

const ctx = { waitUntil: () => {} }
const ask = (path: string) => worker.fetch(new Request(`https://w.dev${path}`, { headers: { Range: 'bytes=0-1' } }), {}, ctx) as Promise<Response>
let asked: string[] = []
/** Answers as the hosts do; `dead` are files that are gone, `down` is the site with the pages. */
const hosts = (dead: string[], down: boolean) =>
  vi.stubGlobal('fetch', (async (u: string) => {
    asked.push(String(u))
    if (String(u).includes('tilawatalharamain.com')) {
      if (down) return new Response('Bandwidth Limit Exceeded', { status: 500 })
      if (String(u).includes('/quran/c/')) return new Response('<a href="/quran/7">سورة الفاتحة | القارئ</a>')
      return new Response('<source src="https://media.haramainaudio.com/new.mp3">')
    }
    return dead.includes(String(u)) ? new Response('', { status: 404 }) : new Response('ab', { status: 206, headers: { 'Content-Range': 'bytes 0-1/9' } })
  }) as typeof fetch)
beforeEach(() => {
  asked = []
  vi.stubGlobal('caches', { default: { match: async () => undefined, put: async () => {} } })
})
afterEach(() => vi.unstubAllGlobals())

it('has 114 different files for each of the three', () => {
  for (const k of ['d', 'bu', 'qa']) expect(new Set(KEPT[k]).size, k).toBe(114)
})
it('plays them all with the site that lists them down, and does not ask it', async () => {
  hosts([], true)
  for (const k of ['d', 'bu', 'qa']) for (const n of [1, 57, 114]) expect((await ask(`/${k}/${n}.mp3`)).status, `${k} ${n}`).toBe(206)
  expect(asked.some((u) => u.includes('tilawatalharamain'))).toBe(false)
  expect(asked).toContain(KEPT.d[56])
})
it('asks the site where a file is now when the kept link is dead', async () => {
  hosts([KEPT.d[0]], false)
  expect((await ask('/d/1.mp3')).status).toBe(206)
  expect(asked.at(-1)).toBe('https://media.haramainaudio.com/new.mp3')
})
it('leaves a missing Ramadan missing, and the others as they were', async () => {
  hosts([], true)
  expect((await ask('/haram/1416/112.mp3')).status).toBe(404)
  expect((await ask('/haram/1435/112.mp3')).status).toBe(206)
})
