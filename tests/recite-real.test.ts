// @vitest-environment node
/**
 * The real recognition engine (Tilawa v3 lite, the model the phone downloads) on real recitations of page 604,
 * al-Ikhlas, al-Falaq and an-Nas played back to back, through the worker's own follower and the page's own rule
 * for moving on. The mocked tests (v2-recitation) cannot show what the engine does at the end of a surah or while
 * one session closes and the next opens; this does.
 *
 * Runs only where the model and the audio are present: `.github/workflows/recite.yml` fetches both. Audio is
 * `<id>-604.f32` (16 kHz mono float32) in $RECITE_AUDIO. It is paced at RECITE_SPEED times real time (default 2),
 * so a switch happens while audio is still arriving, as it does from a microphone.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Engine } from '@tilawa/core'
import { createFollower, type Passage } from '../src/recite/follow'
import type { Ears } from '../src/recite/ears'
import { MODEL, loadEngine } from './recite-engine'
import type { ReciteEvent } from '../src/recite/events'

const AUDIO = process.env.RECITE_AUDIO ?? ''
const SPEED = Number(process.env.RECITE_SPEED ?? 2)
const runs = AUDIO && existsSync(MODEL) && existsSync(AUDIO) ? readdirSync(AUDIO).filter((f) => f.endsWith('-604.f32')) : []

/**
 * PageScreen's rule for moving on (src/v2/screens/PageScreen.tsx, the effect after `follow`), copied: the next
 * surah on the page once the last word of the followed one on this page has been heard. Keep the two alike.
 */
function nextSurah(keys: readonly string[], followed: number, heard: ReadonlySet<string>): number | null {
  const surahs = [...new Set(keys.map((k) => Number(k.split(':')[0])))]
  const next = surahs[surahs.indexOf(followed) + 1]
  const last = [...keys].reverse().find((k) => k.startsWith(`${followed}:`))
  return next !== undefined && last && heard.has(last) ? next : null
}

/** Page 604's word keys in order, from the printed layout, as PageScreen gets them. */
function pageKeys(page: number): string[] {
  const layout = JSON.parse(readFileSync('data/mushaf-layout.json', 'utf8')) as { pages: { w: string[][] }[][] }
  return layout.pages[page - 1].flatMap((l) => l.w.map((w) => w[1]).filter(Boolean))
}

type Report = {
  id: string
  holdMaxS: number
  seconds: number
  /** Audio time at which the page moved on to each surah. */
  moved: { surah: number; atS: number }[]
  /** Share of each surah's words on the page heard (locked) by the end. */
  heard: Record<number, { of: number; heard: number; missed: string[] }>
  mistakes: { id: string; key: string; kind: string; expected?: string; observed?: string }[]
  errors: string[]
  /** Words marked while the microphone was still open. */
  live: string[]
}

/** One listening run, as the page drives it: start on the first surah, move on when its last word is heard. */
async function listen({ engine, ears }: { engine: Engine; ears: Ears }, id: string, pcm: Float32Array, holdMaxS: number): Promise<Report> {
  const keys = pageKeys(604)
  const passageOf = (s: number): Passage => {
    const first = keys.find((k) => k.startsWith(`${s}:`))!
    return { surah: s, fromAyah: Number(first.split(':')[1]), toAyah: Math.max(...keys.filter((k) => k.startsWith(`${s}:`)).map((k) => Number(k.split(':')[1]))) }
  }
  const heard = new Set<string>()
  const mistakes = new Map<string, Report['mistakes'][number]>()
  const errors: string[] = []
  const moved: Report['moved'] = []
  let followed = Number(keys[0].split(':')[0])
  let audioS = 0
  // useRecitation's handling of the same events.
  const f = createFollower(
    engine,
    (e: ReciteEvent) => {
      if (e.type === 'position' && e.state === 'locked' && e.key) {
        heard.add(e.key)
        for (const w of e.withdrawn) heard.delete(w)
        const next = nextSurah(keys, followed, heard)
        if (next !== null) {
          followed = next
          moved.push({ surah: next, atS: +audioS.toFixed(2) })
          void f.retarget(passageOf(next))
        }
      } else if (e.type === 'heard') heard.add(e.key)
      else if (e.type === 'mistake') {
        if (e.status === 'confirmed') mistakes.set(e.id, { id: e.id, key: e.key, kind: e.kind, expected: e.expected, observed: e.observed })
        else if (e.status === 'resolved' || e.status === 'uncertain') mistakes.delete(e.id)
      } else if (e.type === 'error') errors.push(e.message)
    },
    holdMaxS,
    ears,
  )
  await f.start(passageOf(followed))
  const chunk = 640 // 40 ms at 16 kHz, as the microphone tap sends
  const t0 = performance.now()
  for (let i = 0; i < pcm.length; i += chunk) {
    f.push(pcm.slice(i, i + chunk), 16000)
    audioS = (i + chunk) / 16000
    const due = (audioS * 1000) / SPEED - (performance.now() - t0)
    if (due > 0) await new Promise((r) => setTimeout(r, due))
  }
  await f.idle()
  const live = [...new Set([...mistakes.values()].map((m) => m.key))]
  await f.stop()
  const bySurah: Report['heard'] = {}
  for (const k of keys) {
    const s = Number(k.split(':')[0])
    bySurah[s] ??= { of: 0, heard: 0, missed: [] }
    bySurah[s].of++
    if (heard.has(k)) bySurah[s].heard++
    else bySurah[s].missed.push(k)
  }
  return { id, holdMaxS, seconds: +(pcm.length / 16000).toFixed(1), moved, heard: bySurah, mistakes: [...mistakes.values()], errors, live }
}

describe.skipIf(!runs.length)('real engine on page 604, three surahs back to back', () => {
  it('moves on to each surah and hears its words', { timeout: 30 * 60_000 }, async () => {
    const engine = await loadEngine()
    const reports: Report[] = []
    for (const file of runs) {
      const id = file.replace('-604.f32', '')
      const b = readFileSync(join(AUDIO, file))
      const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
      // As shipped, and with audio during a switch dropped (as before 11 December), for comparison.
      reports.push(await listen(engine, id, pcm, 20))
      reports.push(await listen(engine, id, pcm, 0))
    }
    writeFileSync(process.env.RECITE_REPORT ?? 'recite-report.json', JSON.stringify(reports, null, 2))
    for (const r of reports) console.log(JSON.stringify(r))
    for (const r of reports.filter((r) => r.holdMaxS > 0)) {
      expect(r.errors, r.id).toEqual([])
      // A clean recitation shows no mistake of any kind.
      expect(r.mistakes, r.id).toEqual([])
      expect(r.moved.map((m) => m.surah), r.id).toEqual([113, 114])
      for (const [s, h] of Object.entries(r.heard)) expect(h.heard / h.of, `${r.id} surah ${s}`).toBeGreaterThanOrEqual(0.9)
    }
  })

  // يَلِدْ cut out of Al-Husary's al-Ikhlas (112:3, word 2): the word the engine alone paints as heard.
  it.runIf(runs.includes('husary-604.f32'))('marks a word that was left out', { timeout: 10 * 60_000 }, async () => {
    const engine = await loadEngine()
    const b = readFileSync(join(AUDIO, 'husary-604.f32'))
    const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
    const cut = new Float32Array([...pcm.subarray(0, 19.7 * 16000), ...pcm.subarray(20.7 * 16000, 40 * 16000)])
    const r = await listen(engine, 'husary, 112:3:2 cut out', cut, 20)
    console.log(JSON.stringify(r))
    // Once or twice: the engine and the second listener may each find it.
    expect([...new Set(r.mistakes.map((m) => m.key))]).toEqual(['112:3:2'])
  })

  // The same word with another of his, ٱلصَّمَدُ from the ayah before, in its place.
  it.runIf(runs.includes('husary-604.f32'))('marks a word that was said wrong', { timeout: 10 * 60_000 }, async () => {
    const engine = await loadEngine()
    const b = readFileSync(join(AUDIO, 'husary-604.f32'))
    const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
    const at = (a: number, z: number) => pcm.subarray(a * 16000, z * 16000)
    const swapped = new Float32Array([...at(0, 19.7), ...at(15.1, 16.5), ...at(20.7, 40)])
    const r = await listen(engine, 'husary, 112:3:2 swapped', swapped, 20)
    console.log(JSON.stringify(r))
    expect([...new Set(r.mistakes.map((m) => m.key))]).toEqual(['112:3:2'])
  })

  // The owner's test: say a wrong word (here one from 113:5), stop, and watch. A second of quiet, the microphone still open.
  it.runIf(runs.includes('husary-604.f32'))('marks a wrong word when the reader stops on it', { timeout: 10 * 60_000 }, async () => {
    const engine = await loadEngine()
    const b = readFileSync(join(AUDIO, 'husary-604.f32'))
    const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
    const at = (a: number, z: number) => pcm.subarray(a * 16000, z * 16000)
    const quiet = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i * i) * 3e-4)
    const wrong = await listen(engine, 'husary, stops on a wrong word', new Float32Array([...at(0, 19.7), ...at(73.3, 75.9), ...quiet]), 20)
    console.log(JSON.stringify(wrong))
    expect(wrong.live).toEqual(['112:3:2'])
    const right = await listen(engine, 'husary, stops on a right word', new Float32Array([...at(0, 20.7), ...quiet]), 20)
    console.log(JSON.stringify(right))
    expect(right.live).toEqual([])
  })
})

/*
 * Page 516 holds 49:5 to 49:11, and both 49:6 and 49:11 open with "O you who believe". A reader who starts at 49:11
 * was shown at 49:6, with the words between marked (the owner, 22 December). `<id>-49-11.f32` is a recitation of 49:11.
 */
const repeats = AUDIO && existsSync(MODEL) && existsSync(AUDIO) ? readdirSync(AUDIO).filter((f) => f.endsWith('-49-11.f32')) : []
describe.skipIf(!repeats.length)('real engine on an opening many ayahs share', () => {
  it('waits for the ayah being read, and marks nothing before it', { timeout: 20 * 60_000 }, async () => {
    const real = await loadEngine()
    for (const file of repeats) {
      const b = readFileSync(join(AUDIO, file))
      const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
      const shown: string[] = []
      const heard = new Set<string>()
      const wrong = new Set<string>()
      let firstAt = 0
      let audioS = 0
      const f = createFollower(
        real.engine,
        (e: ReciteEvent) => {
          if (e.type === 'position' && e.key) {
            firstAt ||= audioS
            shown.push(e.key)
            if (e.state === 'locked') heard.add(e.key)
          } else if (e.type === 'heard') heard.add(e.key)
          else if (e.type === 'mistake' && e.status === 'confirmed') wrong.add(`${e.kind} ${e.key}`)
        },
        20,
        real.ears,
      )
      await f.start({ surah: 49, fromAyah: 5, toAyah: 18 })
      const t0 = performance.now()
      for (let i = 0; i < pcm.length; i += 640) {
        f.push(pcm.slice(i, i + 640), 16000)
        audioS = (i + 640) / 16000
        const due = (audioS * 1000) / SPEED - (performance.now() - t0)
        if (due > 0) await new Promise((r) => setTimeout(r, due))
      }
      await f.idle()
      await f.stop()
      const early = (k: string) => Number(k.split(':')[1]) < 11
      console.log(JSON.stringify({ file, firstAt, first: shown[0], earlyShown: [...new Set(shown.filter(early))], earlyHeard: [...heard].filter(early), heard: heard.size, wrong: [...wrong] }))
      expect([...new Set(shown.filter(early))], file).toEqual([])
      expect([...heard].filter(early), file).toEqual([])
      expect([...wrong], file).toEqual([])
      expect(heard.size, file).toBeGreaterThan(12)
    }
  })
})

/*
 * The page shown is not where the reader recites (the owner, 23 December: "finding places can take 10 to 15 seconds").
 * The whole Quran is searched as soon as the page's own passage does not explain what is heard (locate.ts).
 */
describe.skipIf(!repeats.length)('real engine on a reader who is somewhere else in the Quran', () => {
  it('finds the place in a few seconds, and leaves no mistake on the page they were not reading', { timeout: 20 * 60_000 }, async () => {
    const real = await loadEngine()
    for (const file of repeats) {
      const b = readFileSync(join(AUDIO, file))
      const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
      const heard = new Set<string>()
      const wrong = new Map<string, string>()
      const moved: { key: string; at: number }[] = []
      const shown: string[] = []
      let audioS = 0
      const f = createFollower(
        real.engine,
        (e: ReciteEvent) => {
          if (e.type === 'moved') moved.push({ key: e.key, at: audioS })
          else if (e.type === 'position' && e.key) shown.push(e.key)
          else if (e.type === 'heard') heard.add(e.key)
          else if (e.type === 'mistake') e.status === 'confirmed' ? wrong.set(e.id, `${e.kind} ${e.key}`) : wrong.delete(e.id)
        },
        20,
        real.ears,
      )
      await f.start({ surah: 2, fromAyah: 6, toAyah: 286 })
      const t0 = performance.now()
      for (let i = 0; i < pcm.length; i += 640) {
        f.push(pcm.slice(i, i + 640), 16000)
        audioS = (i + 640) / 16000
        const due = (audioS * 1000) / SPEED - (performance.now() - t0)
        if (due > 0) await new Promise((r) => setTimeout(r, due))
      }
      await f.idle()
      await f.stop()
      console.log(JSON.stringify({ file, moved, shown: [...new Set(shown)].slice(0, 4), heard: heard.size, wrong: [...wrong.values()] }))
      expect(moved.map((m) => m.key.split(':').slice(0, 2).join(':')), file).toEqual(['49:11'])
      expect(moved[0].at, file).toBeLessThan(11.5)
      expect([...wrong.values()], file).toEqual([])
      expect([...heard].filter((k) => k.startsWith('49:11:')).length, file).toBeGreaterThan(12)
    }
  })
})

/** Mid-surah, a slip into the like verse of another surah is marked, and the page stays (owner, 25 December). */
describe.skipIf(!AUDIO || !existsSync(join(AUDIO, 'slip-2-172.f32')))('real engine on a slip into a like verse', () => {
  it('stays, marks it, and hears the reader once back', { timeout: 10 * 60_000 }, async () => {
    const real = await loadEngine()
    const b = readFileSync(join(AUDIO!, 'slip-2-172.f32'))
    const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
    const moved: string[] = []
    const shown = new Set<string>()
    const heard = new Set<string>()
    const ever = new Set<string>()
    const f = createFollower(
      real.engine,
      (e: ReciteEvent) => {
        if (e.type === 'moved') moved.push(e.key)
        else if (e.type === 'position' && e.key) shown.add(e.key)
        else if (e.type === 'heard') heard.add(e.key)
        else if (e.type === 'mistake' && e.status === 'confirmed') ever.add(`${e.kind} ${e.key}`)
      },
      20,
      real.ears,
    )
    await f.start({ surah: 2, fromAyah: 170, toAyah: 286 })
    for (let i = 0; i < pcm.length; i += 16000) {
      for (let j = i; j < Math.min(i + 16000, pcm.length); j += 640) f.push(pcm.slice(j, j + 640), 16000)
      await f.idle()
    }
    await f.stop()
    console.log(JSON.stringify({ slip: 1, moved, ever: [...ever], ayahs: [...new Set([...shown].map((k) => k.slice(0, k.lastIndexOf(':'))))] }))
    expect(moved).toEqual([])
    expect([...ever].filter((k) => / 2:17[34]:/.test(k)).length).toBeGreaterThan(0)
    expect([...heard].filter((k) => k.startsWith('2:174:')).length).toBeGreaterThan(15)
  })
})
