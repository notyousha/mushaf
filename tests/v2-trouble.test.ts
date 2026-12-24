import { expect, it } from 'vitest'
import { trouble } from '../src/v2/trouble'
import table from '../src/v2/words.json'

it('tells the reader what to do, in both languages', () => {
  const all = ['tap play again to start audio', 'this surah has not been recorded yet', 'offline and not saved', 'the audio file could not be decoded', 'timed out reaching the audio host', 'waiting for the network'].map(trouble)
  expect(new Set(all).size).toBe(6)
  for (const s of all) expect((table as Record<string, string[]>)[s]?.[0], s).toBeTruthy()
  expect(trouble('')).toBe('')
})
