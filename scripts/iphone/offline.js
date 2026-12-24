// Runs inside the app itself, on its own live address, in Apple's simulator (.github/workflows/iphone-offline.yml).
// `what` is put before it: first, online, dead (connected, but nothing answers) or plane (no connection at all).
// The simulator has no microphone: a real recitation is given to the app in its place. All after that is the app's own work.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: [what, ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (f, s) => { for (let i = 0; i < s * 4; i++) { const x = await f(); if (x) return x; await wait(250) } return null }
const $ = (q) => document.querySelector(q)
const go = async (h, ms = 2500) => ((location.hash = h), await wait(ms))
let sound = null
const play = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () { sound = this; return play.call(this) }
addEventListener('error', (e) => say('ERROR', e.message))
const row = (n) => [...document.querySelectorAll('li')].find((l) => l.querySelector('.sh-num')?.textContent.trim() === String(n))
const words = () => document.querySelectorAll('[data-k^="112:"].rp-shown').length
const file = (n) => caches.open('test-voice').then((c) => c.match('/voice-' + n)).then((r) => r?.arrayBuffer())

/** Plays a surah from the reciter's list; says whether sound moved and where it came from. */
async function hear(n, name) {
  if (!location.hash.includes('reciter/qdc-husary')) await go('#/2/reciter/qdc-husary', 3500)
  sound = null
  row(n)?.querySelector('.sh-item')?.click()
  const ok = await until(() => sound && sound.currentTime > 1, 20)
  say(ok ? 'OK' : 'FAIL', name, 'from', sound?.currentSrc.slice(0, 5), 'at', sound?.currentTime.toFixed(1), ok ? '' : document.body.innerText.match(/[^\n]*(internet|connection|could not|offline)[^\n]*/i)?.[0] ?? 'nothing said')
  return ok
}
let voice
/** A microphone that hears what it is given; before that only a faint hiss, as a real room has. */
function microphone() {
  const ctx = (voice = new AudioContext()), out = ctx.createMediaStreamDestination()
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = hiss.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() - 0.5) / 500
  const s = ctx.createBufferSource(); s.buffer = hiss; s.loop = true; s.connect(out); s.start()
  navigator.mediaDevices.getUserMedia = async () => (await ctx.resume(), new MediaStream(out.stream.getAudioTracks().map((t) => t.clone())))
  return async (n) => {
    const b = await ctx.decodeAudioData(await file(n)), s = ctx.createBufferSource()
    s.buffer = b; s.connect(out); s.start()
    return b.duration
  }
}
async function recite(speak) {
  // Straight after a recitation has played: the way that failed on the owner's phone.
  await go('#/2/hifz/604', 4000)
  const t = Date.now()
  const pill = await until(() => { const b = $('.rd-recite'); if (b && !b.disabled && !$('.listen-pill')) b.click(); return $('.listen-pill') }, 150)
  if (!pill) return say('FAIL recite never opened', $('.rd-toast')?.textContent ?? '')
  say('recite opened after', Math.round((Date.now() - t) / 1000), 's; test sound', voice.state)
  await wait(600)
  const long = await speak(112)
  const all = await until(() => words() === 15, long + 25)
  say(all ? 'OK' : 'FAIL', 'Al-Ikhlas followed:', words(), 'of 15 words', $('.rd-toast')?.textContent ?? '')
  $('.listen-pill')?.click()
  await go('#/2/recite/604', 3500)
  if (!(await until(() => { const b = $('.rd-recite'); if (b && !b.disabled && !$('.listen-pill')) b.click(); return $('.listen-pill') }, 20))) return say('FAIL recite did not open a second time')
  await wait(600)
  const l = await speak(106)
  say((await until(() => /\/602/.test(location.hash), l + 20)) ? 'OK' : 'FAIL', 'reciting Quraysh turns to page 602: now', location.hash)
}
;(async () => {
  say('START', location.href, 'online', navigator.onLine, 'worker', !!navigator.serviceWorker?.controller)
  if (what === 'first') {
    for (const k of ['v2-welcome', 'v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:' + k, '1')
    await navigator.serviceWorker?.ready
    await until(() => navigator.serviceWorker.controller, 60)
    say('worker', !!navigator.serviceWorker.controller, 'caches', (await caches.keys()).length)
    return say('END')
  }
  const speak = microphone()
  if (what === 'online') {
    for (const n of [112, 106]) {
      await hear(n, 'streams surah ' + n)
      const r = await fetch(sound.currentSrc)
      await (await caches.open('test-voice')).put('/voice-' + n, new Response(await r.arrayBuffer()))
      const b = row(n).querySelector('.sv-one')
      if (!b.classList.contains('on')) b.click()
      say((await until(() => row(n).querySelector('.sv-one.on'), 60)) ? 'OK' : 'FAIL', 'saves surah', n)
    }
  } else {
    say(document.body.innerText.length > 100 ? 'OK' : 'FAIL', 'opens')
    for (const p of [1, 77, 300, 604]) {
      await go('#/2/mushaf/' + p, 2500)
      const n = document.querySelectorAll('.pg-page [data-k]').length
      const fonts = [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family)
      say(n > 20 && !fonts.length ? 'OK' : 'FAIL', 'page', p, n, 'words, fonts missing:', fonts.join() || 'none')
    }
    await go('#/2/reciter/qdc-husary', 3500)
  }
  await hear(112, 'plays the saved surah')
  if (what !== 'online') await hear(3, 'a surah never saved (FAIL is right here, if it says why)')
  sound?.pause()
  await hear(112, 'plays it again')
  await recite(speak)
  say('END')
})().catch((e) => (say('ERROR', e.message), say('END')))
