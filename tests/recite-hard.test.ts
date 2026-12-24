// @vitest-environment node
/**
 * The real listener away from the studio: noise, a poor microphone, slow and quick reading, a high voice, pauses, an ayah
 * said twice; and what it must not follow at all: silence, noise alone, another surah. `<reciter>~<condition>.f32` in
 * RECITE_AUDIO is the passage HARD ("surah from to") heard so (.github/workflows/hard.yml). The numbers are the report;
 * only the clean reading and the three that hold no recitation of the passage can fail.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MODEL, hear } from './recite-engine'

const AUDIO = process.env.RECITE_AUDIO ?? ''
const [surah, from, to] = (process.env.HARD ?? '').split(' ').map(Number)
const files = to && existsSync(MODEL) && existsSync(AUDIO) ? readdirSync(AUDIO).filter((f) => f.includes('~') && f.endsWith('.f32')) : []

describe.skipIf(!files.length)('in hard conditions', () => {
  it.each(files)('%s', { timeout: 15 * 60_000 }, async (file) => {
    const layout = JSON.parse(readFileSync('data/mushaf-layout.json', 'utf8')) as { pages: { w: string[][] }[][] }
    const keys = layout.pages.flat().flatMap((l) => l.w.map((w) => w[1]).filter((k) => k?.startsWith(`${surah}:`)))
    const b = readFileSync(join(AUDIO, file))
    const [who, how] = file.replace('.f32', '').split('~')
    const r = await hear(new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), { surah, from, to }, keys)
    console.log('HARD', JSON.stringify({ passage: `${surah}:${from}-${to}`, who, how, ...r }))
    // shortcut: one word may light for a moment in another surah that shares it (24:35 with ash-Sharh); more is a fault.
    if (how.startsWith('not-')) {
      expect(r.heard).toBeLessThanOrEqual(1)
      expect(r.wrong).toEqual([])
    }
    if (how === 'clean') expect(r.heard / r.words).toBeGreaterThan(0.98)
  })
})
