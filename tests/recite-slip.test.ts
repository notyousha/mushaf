/** A slip into the like verse of another surah is a mistake, not a new place (owner, 25 December). The listener itself, given each ayah's sounds plainly in place of the model's. */
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { createEars } from '../src/recite/ears'
import type { ReciteEvent } from '../src/recite/events'

const ref = JSON.parse(readFileSync('node_modules/@tilawa/core/assets/ref-v3.json', 'utf8'))
const tokens: string[] = ref.inventory.vocab.slice(1).map((v: { char: string }) => v.char)
const V = tokens.length + 1
const soundsOf = (ayah: string, words = Infinity): string => {
  const [s, a] = ayah.split(':').map(Number)
  const x = ref.ayahs.find((y: { s: number; a: number }) => y.s === s && y.a === a)
  return x.p.slice(0, x.o[words] ?? x.p.length)
}

/** What is told while `read` is recited, `passage` being the one followed. */
async function recite(passage: [number, number, number], read: string[]) {
  let next: number[] = []
  const layer = () => {
    const d = new Float32Array(next.length * V).fill(-12)
    next.forEach((k, f) => (d[f * V + k] = -0.01))
    return { data: d }
  }
  const ears = createEars({ name: 'plain', run: async () => ({ log_probs: layer(), inter1_log_probs: layer() }), release: async () => {} } as never, ref)
  const wrong = new Map<string, string>()
  const ever = new Set<string>()
  const heard = new Set<string>()
  const away: string[] = []
  const [surah, fromAyah, toAyah] = passage
  ears.fresh()
  ears.open({ surah, fromAyah, toAyah }, 1, (e: ReciteEvent) => {
    if (e.type === 'heard') heard.add(e.key)
    if (e.type !== 'mistake') return
    if (e.status === 'confirmed') wrong.set(e.id, e.key), ever.add(e.key)
    else wrong.delete(e.id)
  }, () => {}, (f) => away.push(`${f.s}:${f.a}`))
  const frames = read.flatMap((p) => [...[...p].flatMap((c) => { const k = tokens.indexOf(c) + 1; return [k, k, 0] }), 0, 0, 0, 0])
  for (let i = 0; i < frames.length; i += 8) {
    next = frames.slice(i, i + 8)
    await ears.backend.run({} as never)
  }
  ears.close()
  return { away, wrong: [...wrong.values()], ever: [...ever], heard }
}

it('stays, and marks the word due, when a like verse of another surah is read on', async () => {
  const r = await recite([2, 170, 286], [soundsOf('2:172'), soundsOf('16:115'), soundsOf('16:116')])
  expect(r.away).toEqual([])
  expect(r.wrong.filter((k) => /^2:17[34]:/.test(k)).length).toBeGreaterThan(0)
})

it('hears the reader again once they are back', async () => {
  const r = await recite([2, 170, 286], [soundsOf('2:172'), soundsOf('16:115'), soundsOf('16:116'), soundsOf('2:174')])
  expect(r.away).toEqual([])
  expect([...r.heard].filter((k) => k.startsWith('2:174:')).length).toBeGreaterThan(20)
  expect(r.ever.length).toBeGreaterThan(0)
})

// Page followed, what is read of it, and the like verse of another surah read on instead, with the one after it.
it.each([
  [[2, 53, 286], ['2:57', '2:58'], ['7:162', '7:163']],
  [[2, 58, 286], ['2:60', '2:61'], ['5:69', '5:70']],
  [[6, 147, 165], ['6:150'], ['17:31', '17:32']],
  [[23, 75, 118], ['23:80', '23:81'], ['27:68', '27:69']],
  [[26, 20, 227], ['26:31', '26:32'], ['7:108', '7:109', '7:110']],
] as [[number, number, number], string[], string[]][])('%j: %j, then %j', async (passage, right, slip) => {
  const r = await recite(passage, [...right, ...slip].map((a) => soundsOf(a)))
  expect(r.away).toEqual([])
  expect(r.ever.length).toBeGreaterThan(0)
})

it('still finds a reader who began somewhere else', async () => {
  const r = await recite([2, 6, 286], [soundsOf('49:11')])
  expect(r.away[0]).toBe('49:11')
  expect(r.wrong).toEqual([])
})

it('goes along to a surah begun from its first ayah, and on from the end of the one read', async () => {
  expect((await recite([2, 170, 286], [soundsOf('2:172'), soundsOf('67:1')])).away[0]).toBe('67:1')
  expect((await recite([1, 1, 7], [2, 3, 4, 5, 6, 7].map((a) => soundsOf(`1:${a}`)).concat(soundsOf('59:22')))).away[0]).toBe('59:22')
})
