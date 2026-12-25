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
// What the app tells Apple's own bar, and what the listener says, as they pass.
let bar = {}, heard = {}, loud = 0, opened = 0
const stringify = JSON.stringify
JSON.stringify = (...x) => (x[0]?.kind === 'nowPlaying' && (bar = x[0].payload ?? {}), stringify(...x))
const Plain = Worker
window.Worker = class extends Plain {
  constructor(...x) {
    super(...x)
    this.addEventListener('message', ({ data: e }) => {
      heard[e.type] = (heard[e.type] ?? 0) + 1
      if (e.type === 'level') loud = Math.max(loud, Math.round(e.db + 100))
      if (e.type === 'ready') say('listener ready after', Math.round((Date.now() - opened) / 1000), 's')
      if (e.type === 'error') say('LISTENER ERROR', e.stage, e.message)
    })
    this.addEventListener('error', (e) => say('LISTENER DIED', e.message))
  }
}
const readings = () => { const x = `loudest ${loud - 100} dB, events ${stringify(heard)}`; heard = {}; loud = 0; return x }
const row = (n) => [...document.querySelectorAll('li')].find((l) => l.querySelector('.sh-num')?.textContent.trim() === String(n))
const words = () => document.querySelectorAll('[data-k^="112:"].rp-shown').length
const file = (n) => caches.open('test-voice').then((c) => c.match('/voice-' + n)).then((r) => r?.arrayBuffer())

/** Plays a surah from the reciter's list; says whether sound moved and where it came from. */
async function hear(n, name) {
  if (!location.hash.includes('reciter/qdc-husary')) await go('#/2/reciter/qdc-husary', 3500)
  sound = null
  row(n)?.querySelector('.sh-item')?.click()
  const ok = await until(() => sound && sound.currentTime > 1, 20)
  say(ok ? 'OK' : 'FAIL', name, 'from', sound?.currentSrc.slice(0, 5), 'at', sound?.currentTime.toFixed(1), ok ? '' : /offline|connection|could not/i.test(bar.reciter) ? 'and says: ' + bar.reciter : 'nothing said')
  return ok
}
let voice
/** A microphone that hears what it is given; before that only a faint hiss, as a real room has. */
function microphone() {
  const ctx = (voice = new AudioContext()), out = ctx.createMediaStreamDestination()
  // How the app takes it up is kept: only what stands behind the microphone differs.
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
/** The second way in: the recitation is put straight where the app connects its microphone, past the phone's own streams. */
function direct() {
  let at = null
  AudioContext.prototype.createMediaStreamSource = function () { return (at = this.createGain()) }
  return async (n) => {
    const b = await at.context.decodeAudioData(await file(n)), s = at.context.createBufferSource()
    s.buffer = b; s.connect(at); s.start()
    return b.duration
  }
}
async function recite(speak, how) {
  say('recitation given by', how)
  // Straight after a recitation has played: the way that failed on the owner's phone.
  await go('#/2/hifz/604', 4000)
  const t = (opened = Date.now())
  const pill = await until(() => { const b = $('.rd-recite'); if (b && !b.disabled && !$('.listen-pill')) b.click(); return $('.listen-pill') }, 150)
  if (!pill) return say('FAIL recite never opened', $('.rd-toast')?.textContent ?? '')
  say('recite opened after', Math.round((Date.now() - t) / 1000), 's; test sound', voice.state)
  await wait(600)
  const long = await speak(112)
  const all = await until(() => words() === 15, long + 60)
  say(all ? 'OK' : 'FAIL', 'Al-Ikhlas followed:', words(), 'of 15 words', $('.rd-toast')?.textContent ?? '', readings())
  $('.listen-pill')?.click()
  if (!all) return false
  await go('#/2/recite/604', 3500)
  if (!(await until(() => { const b = $('.rd-recite'); if (b && !b.disabled && !$('.listen-pill')) b.click(); return $('.listen-pill') }, 20))) return say('FAIL recite did not open a second time')
  await wait(600)
  const l = await speak(106)
  say((await until(() => /\/602/.test(location.hash), l + 40)) ? 'OK' : 'FAIL', 'reciting Quraysh turns to page 602: now', location.hash, readings())
  return true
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
    const from = Date.now()
    let n = 0
    while ((n = (await (await caches.open('mushaf-preview-qf-fonts')).keys()).length) < 605 && Date.now() - from < 300000) await wait(3000)
    say(n >= 605 ? 'OK' : 'FAIL', 'King Fahd files kept:', n, 'of 605 after', Math.round((Date.now() - from) / 1000), 's more')
  } else {
    say(document.body.innerText.length > 100 ? 'OK' : 'FAIL', 'opens')
    for (const p of [1, 77, 300, 604]) {
      await go('#/2/mushaf/' + p, 2500)
      const n = document.querySelectorAll('.pg-page [data-k]').length
      const fonts = [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family)
      const print = [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'qf4-' + p && f.status === 'loaded') && !!document.querySelector('.qf [data-k]')
      say(n > 20 && !fonts.length && print ? 'OK' : 'FAIL', 'page', p, n, 'words, King Fahd print', print, 'fonts missing:', fonts.join() || 'none')
      // Long enough for the picture that is taken every 20 seconds.
      if (p === 300) await wait(21000)
    }
    await go('#/2/reciter/qdc-husary', 3500)
  }
  await hear(112, 'plays the saved surah')
  if (what !== 'online') await hear(3, 'a surah never saved (FAIL is right here, if it says why)')
  sound?.pause()
  await hear(112, 'plays it again')
  if ((await recite(speak, 'a stream')) === false) await go('#/2/me'), await recite(direct(), 'hand')
  say('END')
})().catch((e) => (say('ERROR', e.message), say('END')))
