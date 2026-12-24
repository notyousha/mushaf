// Runs inside the app in Apple's simulator (START_JS, .github/workflows/iphone.yml). `what` is put before it: prefs, listen, marks or swipe.
const log = (...x) => fetch('/log', { method: 'POST', body: [what, ...x].join(' ') })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const go = async (h, ms = 2500) => ((location.hash = h), await wait(ms))
const K = 'mushaf-preview:'
let el = null
const play = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () { el = this; return play.call(this) }
addEventListener('error', (e) => log('ERROR', e.message))
const start = async (surah) => {
  await go('#/2/reciter/qdc-husary', 4000)
  document.querySelectorAll('[data-warm]')[surah - 1].click()
  for (let i = 0; i < 40 && !(el && el.currentTime > 0.5); i++) await wait(500)
  log('playing', !!el && !el.paused, 'at', el?.currentTime.toFixed(1), 'of', Math.round(el?.duration ?? 0))
}
;(async () => {
  log('START', navigator.userAgent)
  if (what === 'prefs') {
    for (const k of ['v2-welcome', 'v2-hifz-beta-seen']) localStorage.setItem(K + k, '1')
    localStorage.setItem(K + 'v2-reader', JSON.stringify({ ...JSON.parse(localStorage.getItem(K + 'v2-reader') ?? '{}'), view: 'verses', verseSize: 48 }))
    return log('done')
  }
  if (what === 'listen') {
    await start(2)
    for (let i = 1; ; i++) {
      await go('#/2/mushaf/2', 1100)
      await go('#/2/library/makkah', 1100)
      if (i % 10 === 0) log('round', i, 'playing', !el.paused, 'at', el.currentTime.toFixed(0))
    }
  }
  if (what === 'marks') {
    await start(6)
    const r = await (await fetch('https://api.qurancdn.com/api/qdc/audio/reciters/6/audio_files?chapter=6&segments=true')).json()
    const at = r.audio_files[0].verse_timings.find((v) => v.verse_key === '6:19').timestamp_from
    await go('#/2/mushaf/130', 3000)
    el.currentTime = at / 1000
    await wait(2500)
    log('FILM', location.hash, 'glass', document.querySelectorAll('.bubble').length, 'read', document.querySelectorAll('.rp-read').length)
    for (let i = 0; i < 5; i++) { await wait(10000); log('at', el.currentTime.toFixed(0), location.hash, 'read', document.querySelectorAll('.rp-read').length) }
    log('CUT')
  }
  if (what === 'swipe') {
    const r = JSON.parse(localStorage.getItem(K + 'v2-reader') ?? '{}')
    if (r.view !== 'page') { localStorage.setItem(K + 'v2-reader', JSON.stringify({ ...r, view: 'page' })); return log('again') }
    Element.prototype.setPointerCapture = () => {}
    for (const gap of [90, 250]) {
      await go('#/2/mushaf/50', 5000)
      const seen = []
      let on = true
      const f = (t) => { seen.push(t); if (on) requestAnimationFrame(f) }
      requestAnimationFrame(f)
      const fire = (type, x, id) => document.elementFromPoint(200, 420).closest('.rd-page').dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: 420 }))
      for (let i = 0; i < 10; i++) {
        fire('pointerdown', 120, i + 2)
        for (let k = 1; k <= 6; k++) { await new Promise(requestAnimationFrame); fire('pointermove', 120 + k * 25, i + 2) }
        fire('pointerup', 270, i + 2)
        await wait(gap)
      }
      await wait(2000)
      on = false
      const g = seen.slice(1).map((x, i) => x - seen[i]).sort((a, b) => b - a)
      log('ten swipes', gap, 'ms apart: now', location.hash, 'longest frames', g.slice(0, 6).map(Math.round).join(), 'over 50 ms', g.filter((x) => x > 50).length, 'of', g.length)
    }
    log('CUT')
  }
})().catch((e) => log('ERROR', e.message))
