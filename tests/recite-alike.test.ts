// @vitest-environment node
/**
 * Ayahs that open or end alike, one after another, recited whole by real reciters: every word must be heard in its
 * place, none passed over (the owner, 23 December: 24:41 and 42 left blank, for 24:43 opens as 24:41 does) and none
 * called wrong. ALIKE is "surah from to"; `<reciter>.f32` in RECITE_AUDIO is those ayahs (.github/workflows/alike.yml).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createFollower } from '../src/recite/follow'
import type { ReciteEvent } from '../src/recite/events'
import { createReadings } from '../src/v2/readings'
import { MODEL, loadEngine } from './recite-engine'

const AUDIO = process.env.RECITE_AUDIO ?? ''
const [surah, from, to] = (process.env.ALIKE ?? '').split(' ').map(Number)
const files = to && existsSync(MODEL) && existsSync(AUDIO) ? readdirSync(AUDIO).filter((f) => f.endsWith('.f32')) : []
const LAYOUT = files.length ? (JSON.parse(readFileSync('data/mushaf-layout.json', 'utf8')) as { pages: { w: string[][] }[][] }) : null

describe.skipIf(!files.length)('ayahs alike', () => {
  it.each(files)('%s: every word in its place', { timeout: 20 * 60_000 }, async (file) => {
    const keys = LAYOUT!.pages.flat().flatMap((l) => l.w.map((w) => w[1]).filter((k) => k?.startsWith(`${surah}:`)))
    const ayah = (k: string) => Number(k.split(':')[1])
    const due = keys.filter((k) => ayah(k) >= from && ayah(k) <= to)
    const real = await loadEngine()
    const b = readFileSync(join(AUDIO, file))
    const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
    const heard = new Map<string, number>()
    const wrong = new Map<string, string>()
    const right = new Set<string>()
    const bad = new Set<string>()
    const reads = createReadings((ref, w, v) => void (w.length || v.length ? bad : right).add(ref))
    const at: string[] = []
    let audioS = 0
    const f = createFollower(
      real.engine,
      (e: ReciteEvent) => {
        if (e.type === 'position' && e.key) {
          const a = e.key.split(':').slice(0, 2).join(':')
          if (at[at.length - 1]?.split('@')[0] !== a) at.push(`${a}@${audioS.toFixed(1)}`)
          if (e.state === 'locked' && !heard.has(e.key)) heard.set(e.key, audioS)
        } else if (e.type === 'said') reads.said(e.key, e.of)
        else if (e.type === 'heard' && !heard.has(e.key)) heard.set(e.key, audioS)
        else if (e.type === 'mistake') {
          if (e.status === 'confirmed') reads.slip(e.id, e.key, e.kind === 'harakat')
          else if (e.status === 'resolved') reads.mended(e.id)
          else if (e.status === 'uncertain') reads.withdrawn(e.id)
          if (e.status === 'confirmed') wrong.set(e.id, `${e.kind} ${e.key} ${e.expected ?? ''}>${e.observed ?? ''}`)
          else if (e.status === 'resolved' || e.status === 'uncertain') wrong.delete(e.id)
        }
      },
      20,
      real.ears,
    )
    await f.start({ surah, fromAyah: Math.max(1, from - 5), toAyah: Math.min(Math.max(...keys.map(ayah)), to + 15) })
    // Twice as fast as it was said: the page must keep up on a phone too.
    const t0 = performance.now()
    for (let i = 0; i < pcm.length; i += 640) {
      f.push(pcm.slice(i, i + 640), 16000)
      audioS = (i + 640) / 16000
      const wait = audioS * 500 - (performance.now() - t0)
      if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    }
    await f.idle()
    await f.stop()
    // What the count towards three corrections would have been given: each ayah, read rightly or with a slip.
    reads.end()
    console.log('READ', JSON.stringify({ file, passage: `${surah}:${from}-${to}`, ayahs: to - from + 1, right: [...right], slipped: [...bad] }))
    const missed = due.filter((k) => !heard.has(k))
    console.log('ALIKE', JSON.stringify({ file, passage: `${surah}:${from}-${to}`, words: due.length, missed, wrong: [...wrong.values()], path: at }))
    // The first ayah may go by until its place is certain, and the last word is cut by the end of the file.
    const must = missed.filter((k) => ayah(k) > from && k !== due[due.length - 1])
    expect(must).toEqual([])
    // Known limit (RECITE_JUDGE.md): a vowel misheard in very slow recitation, at most three in a passage. A word said
    // to be left out that was read is never let by.
    const false_ = [...wrong.values()].filter((w) => w.split(' ')[1] !== due[due.length - 1])
    expect(false_.filter((w) => w.startsWith('omitted'))).toEqual([])
    expect(false_.length, false_.join(', ')).toBeLessThanOrEqual(3)
  })
})
