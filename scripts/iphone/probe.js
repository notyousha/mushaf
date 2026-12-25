// What a sound stream does to a pure 1000 Hz tone inside the app on an iPhone (.github/workflows/iphone-offline.yml).
// peak: the pitch that comes out; breaks: how far it is from a clean tone (0 clean, 1 broken up).
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['probe', ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function out(ctx, node) {
  const a = ctx.createAnalyser(); a.fftSize = 8192; node.connect(a)
  await wait(700)
  const f = new Float32Array(a.frequencyBinCount), t = new Float32Array(8192)
  let peak = 0, bad = 0, loud = 0
  for (let k = 0; k < 8; k++) {
    a.getFloatFrequencyData(f); a.getFloatTimeDomainData(t)
    peak = (f.indexOf(Math.max(...f)) * ctx.sampleRate) / a.fftSize
    // A clean tone obeys x[n] = 2cos(w)x[n-1] - x[n-2]; what is left over is damage.
    const c = 2 * Math.cos((2 * Math.PI * peak) / ctx.sampleRate)
    let e = 0, p = 0
    for (let i = 2; i < t.length; i++) { e += (t[i] - c * t[i - 1] + t[i - 2]) ** 2; p += t[i] ** 2 }
    bad = Math.max(bad, Math.sqrt(e / (p || 1))); loud = Math.max(loud, Math.sqrt(p / t.length))
    await wait(130)
  }
  return `peak ${Math.round(peak)} Hz, breaks ${bad.toFixed(3)}, loud ${loud.toFixed(3)}`
}
const made = []
const context = (rate) => { const c = new AudioContext(rate ? { sampleRate: rate } : undefined); made.push(c); return c }
function tone(ctx) {
  const o = ctx.createOscillator(), g = ctx.createGain(), d = ctx.createMediaStreamDestination()
  o.frequency.value = 1000; g.gain.value = 0.3; o.connect(g); g.connect(d); o.start()
  return { g, d }
}
async function one(name, from, to, { clone = false, mono = false } = {}) {
  try {
    const a = context(from), { g, d } = tone(a)
    if (mono) { d.channelCount = 1; d.channelCountMode = 'explicit' }
    const b = context(to)
    await Promise.race([Promise.all([a.resume(), b.resume()]), wait(1500)])
    const s = clone ? new MediaStream(d.stream.getAudioTracks().map((x) => x.clone())) : d.stream
    const set = s.getAudioTracks()[0].getSettings()
    say(name, `from ${a.sampleRate} to ${b.sampleRate}, track ${set.sampleRate ?? '?'} Hz ${set.channelCount ?? '?'} ch, ${a.state}/${b.state}:`, await out(b, b.createMediaStreamSource(s)), '| before the stream', await out(a, g))
  } catch (e) { say(name, 'ERROR', e.message) }
  while (made.length) await made.pop().close().catch(() => {})
}
;(async () => {
  say('START', navigator.userAgent.match(/OS [\d_]+/)?.[0], 'session', navigator.audioSession?.type)
  await one('plain')
  await one('cloned', 0, 0, { clone: true })
  await one('mono', 0, 0, { mono: true })
  await one('rates apart', 48000, 44100)
  await one('rates apart', 44100, 48000)
  await one('rates apart', 24000, 48000)
  await one('rates apart', 48000, 24000)
  await one('low', 16000, 16000)
  // As in the app: a recording has just played.
  const n = 88200, wav = new DataView(new ArrayBuffer(44 + n * 2))
  ;[0x52494646, 0, 0x57415645, 0x666d7420].forEach((x, i) => wav.setUint32(i * 4, x))
  wav.setUint32(4, 36 + n * 2, true); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true)
  wav.setUint32(24, 44100, true); wav.setUint32(28, 88200, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true)
  wav.setUint32(36, 0x64617461); wav.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) wav.setInt16(44 + i * 2, 3000 * Math.sin(i / 20), true)
  const el = new Audio(URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })))
  await el.play().then(() => wait(1500), (e) => say('no recording', e.message)); el.pause()
  await one('after a recording')
  // A drag on the lock screen: where a real recording lands when it is asked for a place, the fast way and the exact way.
  const q = new Audio('https://server13.mp3quran.net/husr/002.mp3')
  await q.play().catch((e) => say('seek: no recording', e.message))
  await wait(4000)
  for (const [way, to] of [['fast', 1800], ['exact', 1800], ['fast', 600], ['exact', 600]]) {
    const from = q.currentTime
    const landed = new Promise((r) => q.addEventListener('seeked', r, { once: true }))
    if (way === 'fast') q.fastSeek(to); else q.currentTime = to
    await Promise.race([landed, wait(10000)]); await wait(300)
    say(`seek ${way}: from ${from.toFixed(1)} asked ${to} landed ${q.currentTime.toFixed(1)} of ${q.duration.toFixed(0)}`)
    q.currentTime = 1200; await wait(3000)
  }
  q.pause()
  say('END')
})()
