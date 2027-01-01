import { useSyncExternalStore } from 'react'
import { loan, setPlaybackState } from '../player/mediaSession'
import { CITY_NAME, CITY_PLACE, type City } from './haramain'
import { quiet } from './playTime'
import { t } from './words'

/**
 * The mosques' live channels, heard without their picture: an audio element plays the sound of the broadcast alone, goes on
 * from screen to screen, and is shown on the lock screen. One sound at a time: it pauses the recitation, and the shell
 * calls `hushLive` whenever anything else sounds or listens.
 */
const FROM = 'https://cdn-globecast.akamaized.net/live/eds/'
/** The smallest picture first, as it is never shown (the sound is the same in both); then whatever the channel offers. */
export const liveUrls = (c: City) => {
  const name = c === 'mk' ? 'saudi_quran' : 'saudi_sunnah'
  return [`${FROM}${name}/hls_roku/${name}-avc1_249984=1-mp4a_145600_ara=3.m3u8`, `${FROM}${name}/hls_roku/index.m3u8`]
}

export type Live = { city: City | null; state: 'off' | 'wait' | 'on' | 'bad' }
let now: Live = { city: null, state: 'off' }
let el: HTMLAudioElement | null = null
let tried = 0
let had: MediaMetadata | null = null
const subs = new Set<() => void>()
const say = (next: Live) => {
  if (next.city === now.city && next.state === now.state) return
  now = next
  subs.forEach((f) => f())
}
export const useLive = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => now)

const begin = () => {
  if (!el || !now.city) return
  el.src = liveUrls(now.city)[tried]
  // A failure to load comes as the element's own `error`; this is the phone refusing, or a pause before it began.
  el.play().catch((e: Error) => e.name === 'NotAllowedError' && stop('bad'))
}

/** Lets the broadcast go: paused, it would still be fetched. */
function stop(state: 'off' | 'bad') {
  if (!now.city || now.state === 'off' || now.state === 'bad') return
  say({ city: now.city, state })
  el!.pause()
  el!.removeAttribute('src')
  el!.load()
  setPlaybackState('paused')
}

const handlers = { play: () => now.city && playLive(now.city), pause: () => stop('off'), stop: () => stop('off'), seek: () => {}, step: () => {}, next: () => {}, prev: () => {} }

export function playLive(city: City) {
  quiet.now()
  if (!el) {
    el = new Audio()
    el.addEventListener('playing', () => {
      if (!now.city || now.state === 'off') return
      say({ city: now.city, state: 'on' })
      setPlaybackState('playing')
    })
    el.addEventListener('waiting', () => now.state === 'on' && say({ city: now.city, state: 'wait' }))
    // The phone itself pauses it for a call.
    el.addEventListener('pause', () => now.state === 'on' && stop('off'))
    el.addEventListener('error', () => {
      if (now.state !== 'wait' && now.state !== 'on') return
      if (++tried < 2) begin()
      else stop('bad')
    })
  }
  tried = 0
  say({ city, state: 'wait' })
  const session = (navigator as { mediaSession?: MediaSession }).mediaSession
  if (session && typeof MediaMetadata !== 'undefined') {
    if (loan.current !== handlers) had = session.metadata
    session.metadata = new MediaMetadata({
      title: t(`Live from ${CITY_NAME[city]}`),
      artist: t('Saudi Broadcasting Authority'),
      artwork: [{ src: `${import.meta.env.BASE_URL}place-${CITY_PLACE[city]}.webp` }],
    })
  }
  loan.current = handlers
  begin()
}

export const toggleLive = (city: City) => (now.city === city && (now.state === 'on' || now.state === 'wait') ? stop('off') : playLive(city))

/** Something else sounds or listens: the broadcast ends and the lock screen goes back to it. */
export function hushLive() {
  stop('off')
  if (loan.current !== handlers) return
  loan.current = null
  const session = (navigator as { mediaSession?: MediaSession }).mediaSession
  if (session) session.metadata = had
}
