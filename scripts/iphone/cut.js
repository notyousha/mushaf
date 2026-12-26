// Runs inside the app in Apple's simulator (iphone-moves.yml, input `cut`): a recitation whose connection breaks off half a
// minute in. Every recording is the server's own (cut.py). The surah must stay the same, and go on once the server does.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['cut', ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
addEventListener('error', (e) => say('ERROR', e.message))
;(async () => {
  // The app is opened twice. A surah begun at the first opening is on the player before this can listen to it at the second.
  if (!localStorage.getItem('cut-opened')) return localStorage.setItem('cut-opened', '1')
  await wait(4000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  await fetch('/mushaf-preview/cut-new').catch(() => {})
  const src = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')
  const played = []
  let el
  const from = performance.now()
  const at = () => `${((performance.now() - from) / 1000).toFixed(1)} s:`
  const tell = (e) => say(at(), e.type, 'time', el.currentTime.toFixed(1), 'length', el.duration, 'error', el.error?.code ?? 'none', el.ended ? 'ENDED' : '')
  Object.defineProperty(HTMLMediaElement.prototype, 'src', {
    ...src,
    set(v) {
      if (!/^https/.test(v)) return src.set.call(this, v)
      if (el !== this) for (const t of ['ended', 'error', 'stalled', 'waiting', 'playing', 'pause', 'durationchange']) this.addEventListener(t, tell)
      el = this
      played.push(v.split('/').pop())
      say(at(), 'asked for', v.split('/').pop())
      src.set.call(this, `/mushaf-preview/cut.mp3?n=${played.length}`)
    },
  })
  location.hash = '#/2/ramadan/madinah/1447'
  await wait(3500)
  const row = [...document.querySelectorAll('.sh-list li button, .hr-list li button')].find((b) => /Baqara/.test(b.textContent))
  ;(row ?? document.querySelector('.fd-go')).click()
  await wait(3000)
  location.hash = '#/2/player'
  const name = () => document.querySelector('.sh-main h1')?.textContent
  for (let i = 0; i < 40 && !(el?.currentTime > 1); i++) await wait(500)
  await wait(2000)
  if (!el) return say('FAIL', 'the test has no hold of the sound', 'END')
  const first = name(), begun = played.length
  say(at(), 'begun:', first, el?.currentTime.toFixed(1))
  for (let i = 0; i < 18; i++) {
    await wait(5000)
    say(at(), name(), 'time', el?.currentTime.toFixed(1), el?.paused ? 'paused' : 'playing')
  }
  say(played.length === begun && name() === first ? 'ok' : 'FAIL', 'the surah stays:', first, '->', name(), 'recordings asked for', played.join(', '))
  say(el.currentTime > 40 && !el.paused ? 'ok' : 'NOTE', 'it went on by itself, now at', el.currentTime.toFixed(1), el.paused ? 'paused' : 'playing')
  if (el.paused) {
    document.querySelector('[aria-label^="Play"]')?.click()
    await wait(6000)
    say(el.currentTime > 25 && !el.paused && name() === first ? 'ok' : 'FAIL', 'tapped play, it goes on from its place:', name(), el.currentTime.toFixed(1))
  }
  say('END')
})().catch((e) => say('ERROR', e.message, 'END'))
