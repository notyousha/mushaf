// @vitest-environment node
/**
 * Fath on real recitations, with the real recognition model, through the app's own follower and rules.
 *
 *  - stopped: a sheikh is cut off after a word in the middle of an ayah, and the room goes quiet. The first help must be
 *    exactly the next word.
 *  - whole: a sheikh recites on, breaths and all. Any help is an interruption that nobody asked for.
 *
 * Runs only where the model and the audio are (.github/workflows/fath.yml): `<id>-<surah>.f32` in $RECITE_AUDIO, 16 kHz
 * mono, recited by one whose every word is timed (data/timings-<id>.json).
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createHearing } from '../src/fath/hearing'
import { createStuck, type Prompt } from '../src/fath/stuck'
import { createFollower } from '../src/recite/follow'
import { MODEL, loadEngine } from './recite-engine'

const AUDIO = process.env.RECITE_AUDIO ?? ''
const SPEED = Number(process.env.RECITE_SPEED ?? 2)
const files = AUDIO && existsSync(MODEL) && existsSync(AUDIO) ? readdirSync(AUDIO).filter((f) => /^[\w-]+-\d+\.f32$/.test(f)) : []
const RATE = 16000
const STEP = RATE / 10

type Word = { key: string; from: number }
const wordsOf = (id: string, surah: number): Word[] =>
  (JSON.parse(readFileSync(`data/timings-${id}.json`, 'utf8')).surahs[surah] as [number, number[]][]).flatMap(([a, w]) => w.map((ms, i) => ({ key: `${surah}:${a}:${i + 1}`, from: ms / 1000 })))

/** What Fath says while this is heard, and when. Everything it says is over at once: nothing is played here. */
async function hear({ engine, ears }: Awaited<ReturnType<typeof loadEngine>>, words: Word[], surah: number, fromAyah: number, pcm: Float32Array, once: boolean) {
  const keys = words.filter((w) => Number(w.key.split(':')[1]) >= fromAyah).map((w) => w.key)
  const stuck = createStuck(keys)
  const passage = { surah, fromAyah, toAyah: Number(keys[keys.length - 1].split(':')[1]) }
  let now = 0
  const hearing = createHearing(stuck, () => void f.retarget(passage))
  const f = createFollower(engine, (e) => hearing(e, now), undefined, ears)
  await f.start(passage)
  const got: (Prompt & { key: string; t: number })[] = []
  const t0 = performance.now()
  for (let i = 0; i < pcm.length; i += STEP) {
    const x = pcm.slice(i, i + STEP)
    now = ((i + x.length) / RATE) * 1000
    let sum = 0
    for (const v of x) sum += v * v
    hearing({ type: 'level', db: 10 * Math.log10(sum / x.length || 1e-10) }, now)
    f.push(x, RATE)
    const p = stuck.ask(now)
    if (p) {
      got.push({ ...p, key: keys[p.at], t: now / 1000 })
      if (once) break
      stuck.said(now)
    }
    const early = now / SPEED - (performance.now() - t0)
    if (early > 0) await new Promise((r) => setTimeout(r, early))
  }
  await f.stop()
  return got
}

const report = (s: string) => {
  console.log(s)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + '\n')
}
/** A room, not digital silence: a microphone always hears something. $RECITE_NOISE: how loud, as a share of full scale. */
const NOISE = Number(process.env.RECITE_NOISE ?? 0.0008)
let seed = 7
const hiss = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * NOISE
const inRoom = (x: Float32Array) => x.map((v) => v + hiss())

describe.runIf(files.length)('Fath on real recitations', async () => {
  const model = files.length ? await loadEngine() : null
  for (const file of files) {
    const [, id, s] = /^([\w-]+)-(\d+)\.f32$/.exec(file)!
    const surah = Number(s)
    const raw = readFileSync(join(AUDIO, file))
    const pcm = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
    const words = wordsOf(id, surah)

    it(`${file}: stopped in the middle of an ayah`, async () => {
      // Places spread over the surah: the third word of an ayah or later, with at least two to come.
      const places = words.flatMap((w, i) => {
        const [, a, n] = w.key.split(':').map(Number)
        const of = words.filter((x) => x.key.startsWith(`${surah}:${a}:`)).length
        // A sheikh who went back over his words is timed as one very long word (Barhaji, 78:40): what is next is then not
        // the word after the cut but the word after the furthest he had said.
        const back = words.some((x, j) => j < i && x.key.startsWith(`${surah}:${a}:`) && words[j + 1].from - x.from > 8)
        return n >= 3 && n <= of - 2 && a > 1 && !back ? [i] : []
      })
      const cuts = Array.from({ length: 12 }, (_, k) => places[Math.floor(((k + 0.5) * places.length) / 12)])
      let right = 0
      const lines: string[] = []
      for (const i of cuts) {
        const a = Number(words[i].key.split(':')[1])
        const from = words.find((w) => w.key === `${surah}:${a - 1}:1`)!.from
        const sound = pcm.slice(Math.max(0, from * RATE - 1600), words[i + 1].from * RATE)
        const all = new Float32Array(sound.length + 9 * RATE)
        all.set(sound)
        const [p] = await hear(model!, words, surah, a - 1, inRoom(all), true)
        const want = words[i + 1].key
        if (p?.key === want) right++
        lines.push(`${want}: ${p ? `${p.key} after ${(p.t - sound.length / RATE).toFixed(1)} s, ${p.why}` : 'nothing'}${p?.key === want ? '' : ' WRONG'}`)
      }
      report(`- **${file}** stopped: ${right} of ${cuts.length} given the right word\n${lines.map((l) => `  - ${l}`).join('\n')}`)
      expect(right).toBeGreaterThanOrEqual(cuts.length - 2)
    }, 900_000)

    it(`${file}: reciting on`, async () => {
      const got = await hear(model!, words, surah, 1, inRoom(pcm.slice(0, 240 * RATE)), false)
      report(`- **${file}** reciting on for ${Math.min(240, Math.round(pcm.length / RATE))} s: ${got.length} interruptions${got.map((p) => `\n  - at ${p.t.toFixed(1)} s, ${p.key}, ${p.why}`).join('')}`)
      expect(got.length).toBeLessThanOrEqual(2)
    }, 900_000)
  }
})
