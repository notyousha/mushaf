import { describe, expect, it } from 'vitest'
import { IS_PREVIEW, NS, lsKey, ownsCache } from '../src/storage/ns'
import { THEME_KEY, MODE_KEY } from '../src/ui/theming'
import { LANG_KEY } from '../src/i18n'

// Production must keep every storage name exactly as shipped, or users lose settings and downloads.
describe('storage namespace in production', () => {
  it('keeps the shipped names', () => {
    expect(NS).toBe('mushaf')
    expect(IS_PREVIEW).toBe(false)
    expect([THEME_KEY, MODE_KEY, LANG_KEY]).toEqual(['mushaf:theme', 'mushaf:mode', 'mushaf:lang'])
    expect(lsKey('remotelog', '.')).toBe('mushaf.remotelog')
    expect(ownsCache('workbox-precache-v2-anything')).toBe(true)
  })
})
