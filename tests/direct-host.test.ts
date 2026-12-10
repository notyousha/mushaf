// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { directUrl } from '../src/player/directHost'
import { lsKey } from '../src/storage/ns'

describe('archive.org node shortcut', () => {
  const url = 'https://archive.org/download/alafasy-1445-2024/067.mp3'
  it('goes straight to a node learnt today, and back to the redirect after a day', () => {
    localStorage.setItem(lsKey('ia-nodes'), JSON.stringify({ 'alafasy-1445-2024': { base: 'https://ia800.us.archive.org/3/items/alafasy-1445-2024/', at: 1000 } }))
    expect(directUrl(url, 2000)).toBe('https://ia800.us.archive.org/3/items/alafasy-1445-2024/067.mp3')
    expect(directUrl(url, 1000 + 25 * 3600 * 1000)).toBeNull()
  })
  it('leaves other hosts and unknown items alone', () => {
    expect(directUrl('https://cdn.mp3quran.net/audio/x/r1/001.mp3')).toBeNull()
    expect(directUrl('https://archive.org/download/other-item/001.mp3')).toBeNull()
  })
})
