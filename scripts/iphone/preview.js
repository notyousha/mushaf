// Runs inside the app in Apple's simulator (.github/workflows/iphone-preview.yml): the app moves through its screens to be
// filmed for the App Store's preview, and stands still on each for its picture. Put before it: `what` (prep, film or still),
// `lang` and `theme`. Nothing is staged but the microphone, which a simulator lacks: Al-Ikhlas by Al-Husary stands behind it.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: x.join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (f, s) => { for (let i = 0; i < s * 4; i++) { const x = await f(); if (x) return x; await wait(250) } return null }
const $ = (q) => document.querySelector(q)
const all = (q) => [...document.querySelectorAll(q)]
const go = async (h, ms = 2500) => ((location.hash = h), await wait(ms))
const K = 'mushaf-preview:'
const DAY = 864e5, now = Date.now()
let sound = null
const play = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () { sound = this; return play.call(this) }
addEventListener('error', (e) => say('ERROR', e.message))
// In Arabic the numbers are Arabic too.
const digits = (s) => s.trim().replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660)
const row = (n) => all('li').find((l) => digits(l.querySelector('.sh-num')?.textContent ?? '') === String(n))
const listen = async (n) => { await go('#/2/reciter/qdc-husary', 3500); sound = null; (await until(() => row(n), 25))?.querySelector('.sh-item')?.click(); return until(() => sound && sound.currentTime > 1, 40) }
const place = async (i) => { if (location.hash !== '#/2') await go('#/2', 2500); all('.hs-toggle button')[i].click() }
/** The recitation is put where the app connects its microphone (offline.js says why). */
let at = null
AudioContext.prototype.createMediaStreamSource = function () { return (at = this.createGain()) }
const speak = async () => {
  const b = await at.context.decodeAudioData(await (await (await caches.open('test-voice')).match('/voice-112')).arrayBuffer())
  const s = at.context.createBufferSource()
  s.buffer = b; s.connect(at); s.start()
}
const recite = async () => {
  // The meanings under the words are in English only: in Arabic the printed page is filmed.
  if (lang === 'ar') ($('.rd-tools [aria-label*=":"]')?.click(), await wait(1500))
  await go('#/2/recite/604', 3500)
  const open = await until(() => { const b = $('.rd-recite'); if (b && !b.disabled && !$('.listen-pill')) b.click(); return $('.listen-pill') }, 170)
  if (!open) say('FAIL recite never opened')
  return open
}
// Three things: how it is reached, how long it is filmed, and what moves meanwhile.
const SCENES = [
  ['home', () => go('#/2', 3500), 4],
  ['makkah', () => place(0), 1, () => place(1), 5],
  ['madinah', () => place(1), 1, () => place(2), 5],
  ['studio', () => place(2), 1, () => place(3), 5],
  ['rings', () => go('#/2/library/makkah', 4500), 1, async () => {
    const s = $('.gr input[type=range], .rg input[type=range]')
    for (let i = 0; s && i < 22; i++) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(s, String(Number(s.value) - 1))
      s.dispatchEvent(new Event('input', { bubbles: true }))
      await wait(200)
    }
  }, 1],
  ['page', () => go('#/2/mushaf/106', 4000), 3],
  ['words', () => go('#/2/mushaf/562', 4000), 1, async () => { for (let i = 0; i < 2; i++) { $('.rd-tools [aria-label*=":"]')?.click(); await wait(2200) } }, 2],
  ['recite', recite, 0.5, speak, 13],
  ['mistakes', async () => { $('.listen-pill')?.click(); await wait(800); await go('#/2/mistakes', 3000) }, 3],
  ['voices', () => go('#/2/library/studio', 4000), 1, async () => { for (let i = 0; i < 80; i++) { scrollBy(0, 5); await wait(33) } }, 1],
  ['player', async () => { await listen(67); await go('#/2/player', 3500) }, 4],
]
;(async () => {
  if (what === 'prep') {
    for (const k of ['v2-welcome', 'v2-hifz-beta-seen']) localStorage.setItem(K + k, '1')
    localStorage.setItem(K + 'v2-lang', lang)
    localStorage.setItem(K + 'v2-theme', theme)
    // An example, as the screen shows it after a few days' use.
    localStorage.setItem(K + 'v2-mistakes', JSON.stringify({
      '2:255': { page: 42, slips: [{ at: now - 3 * DAY, w: [6], v: [] }, { at: now - 4e6, w: [12], v: [] }], right: [now - 3e6], fixed: [] },
      '2:256': { page: 42, slips: [{ at: now - 2 * DAY, w: [4], v: [] }], right: [], fixed: [] },
    }))
    return say('END')
  }
  if (!(await (await caches.open('test-voice')).match('/voice-112'))) {
    if (!(await listen(112))) say('FAIL the recitation for the microphone did not play', all('.sh-num').length, 'rows, the first', $('.sh-num')?.textContent, 'at', location.hash)
    else {
      await (await caches.open('test-voice')).put('/voice-112', new Response(await (await fetch(sound.currentSrc)).arrayBuffer()))
      sound.pause()
    }
  }
  for (const [name, reach, before, act, after = 0] of SCENES) {
    // One screen that fails does not take the others with it.
    try {
      await reach()
      if (what === 'film') say('FILM', name)
      await wait(before * 1000)
      if (act) await act()
      if (what === 'still') { await wait(name === 'recite' ? 6000 : 3500); say('STILL', name); await wait(6000) }
      else { await wait(after * 1000); say('CUT', name) }
      if (name === 'recite') say('followed', all('[data-k^="112:"].rp-shown').length, 'of 15 words')
    } catch (e) { say('FAIL', name, e.message) }
  }
  sound?.pause()
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
