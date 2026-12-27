import { Blob as NodeBlob } from 'node:buffer'
import { beforeEach, expect, it, vi } from 'vitest'
import { dropAllVoice, dropVoice, keepVoice, setKeepsVoice, voiceOf } from '../src/v2/myVoice'

let held: Map<string, Response>
beforeEach(() => {
  localStorage.clear()
  held = new Map()
  const at = (x: string | { url: string }) => (typeof x === 'string' ? x : x.url)
  vi.stubGlobal('caches', {
    open: async () => ({
      put: async (u: string, r: Response) => void held.set(u, r),
      match: async (u: string) => held.get(u)?.clone(),
      delete: async (u: string | { url: string }) => held.delete(at(u)),
      keys: async () => [...held.keys()].map((url) => ({ url })),
    }),
    delete: async () => (held.clear(), true),
  })
})
// Node's own: its Response does not take jsdom's Blob.
const sound = (s: string) => new NodeBlob([s]) as unknown as Blob

it('gives back the latest saying of a word', async () => {
  await keepVoice('2:1:3', sound('a'))
  await keepVoice('2:1:3', sound('later'))
  expect((await voiceOf('2:1:3'))?.size).toBe(5)
  expect(await voiceOf('2:1:4')).toBeNull()
})
it('keeps the newest hundred, all of them said at once', async () => {
  await Promise.all(Array.from({ length: 105 }, (_, i) => keepVoice(`2:1:${i}`, sound('x'))))
  expect(held.size).toBe(100)
  expect(await voiceOf('2:1:4')).toBeNull()
  expect(await voiceOf('2:1:5')).not.toBeNull()
})
it('keeps nothing when it is switched off, and deletes when asked', async () => {
  await keepVoice('2:1:1', sound('x'))
  await keepVoice('2:1:2', sound('x'))
  await dropVoice(['2:1:1'])
  expect(await voiceOf('2:1:1')).toBeNull()
  expect(await dropAllVoice()).toBe(true)
  setKeepsVoice(false)
  await keepVoice('2:1:3', sound('x'))
  expect(held.size).toBe(0)
})
it('says so when they could not be deleted', async () => {
  vi.stubGlobal('caches', { delete: async () => { throw new Error('no storage') } })
  expect(await dropAllVoice()).toBe(false)
})
