// Runs inside the app in Apple's simulator (iphone-moves.yml, input `words`): the full player over a word-timed surah and over
// another reading, with each thing it can be asked for. watch.js says if the page stops drawing.
;(async () => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['words', ...x].join(' ') }))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (q) => document.querySelector(q)
  const until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms; await wait(100)) if (f()) return true; return false }
  const press = (name) => { const b = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') ?? x.textContent).trim().startsWith(name)); b?.click(); return !!b }
  const ayah = () => Number($('.pl-ayah-n')?.textContent.replace(/\D/g, '') ?? 0)
  const on = () => document.querySelectorAll('.pl-ayah .cur [data-is=on]')
  const rate = async () => {
    let [n, go] = [0, true]
    const f = () => go && (n++, requestAnimationFrame(f))
    requestAnimationFrame(f)
    await wait(2000)
    go = false
    return Math.round(n / 2)
  }
  // The sound itself, to say how it stands when no word comes.
  const P = HTMLMediaElement.prototype, was = P.play
  let au
  P.play = function () { au = this; return was.call(this) }
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  for (const from of ['dosari', 'husary-warsh']) {
    location.hash = `#/2/reciter/${from}`
    await until(() => document.querySelectorAll('.sh-surah').length > 66, 15000)
    await wait(1200)
    document.querySelectorAll('.sh-surah')[66].click()
    await wait(700)
    location.hash = '#/2/player'
    say((await until(() => on().length === 1, 60000)) ? 'ok' : 'FAIL', from, 'a word is lit')
    if (!on().length) say(from, 'sound', JSON.stringify(au && { t: au.currentTime, d: au.duration, ready: au.readyState, net: au.networkState, paused: au.paused, seeking: au.seeking, error: au.error?.message, host: au.src.split('/')[2] }), 'words there', !!$('.pl-ayah-text'))
    const seen = new Set()
    let most = 0
    for (let i = 0; i < 50; i++) (on()[0] && seen.add(`${ayah()}:${on()[0].dataset.w}`), (most = Math.max(most, on().length)), await wait(100))
    say(seen.size > 2 && most === 1 ? 'ok' : 'FAIL', from, 'it goes on with the voice:', [...seen].join(' '))
    say(from, await rate(), 'frames a second', getComputedStyle($('.pl-ayah-text')).fontFamily.slice(0, 30))
    const a = ayah()
    press('Next ayah')
    await wait(2500)
    say(ayah() > a ? 'ok' : 'FAIL', from, 'next ayah', a, ayah())
    $('.pl-ayah .cur [data-w="0"]')?.click()
    await wait(2000)
    press('Playback speed')
    await wait(2200)
    press('Ayahs')
    await wait(2200)
    press('1.25×')
    await wait(1200)
    const sw = $('.pb-line:not(.pb-turn) input')
    if (sw) sw.click()
    await wait(1200)
    press('Done') || press('Close')
    await wait(3500)
    say($('.pl-bar').textContent.includes('1.25×') ? 'ok' : 'FAIL', from, 'speed kept;', $('.pl-bar').textContent, $('.pl-said') ? 'translation shown' : 'no translation')
    $('.pl-face').click()
    await wait(5000)
    $('.pl-face').click()
    await wait(1500)
    press('1.25×') || press('Playback speed')
    await wait(900)
    press('1×')
    await wait(500)
    press('Done') || press('Close')
    await wait(900)
  }
  // An ayah over again, the reader's turn after it in silence, and on over the Mushaf: nobody touches the screen to have the sound back.
  location.hash = '#/2/reciter/dosari'
  await until(() => document.querySelectorAll('.sh-surah').length > 111, 15000)
  await wait(800)
  document.querySelectorAll('.sh-surah')[111].click()
  await wait(700)
  location.hash = '#/2/player'
  await until(() => on().length === 1, 60000)
  press('Playback speed')
  await wait(1200)
  press('This ayah')
  await wait(900)
  press('5×')
  await wait(700)
  // It is kept from one launch to the next: after a second launch it is on already, and a tap would put it off.
  if (!$('.pb-turn input')?.checked) $('.pb-turn input')?.click()
  await wait(1500)
  press('Done') || press('Close')
  say((await until(() => au.muted, 30000)) ? 'ok' : 'FAIL', 'again: silent for the reader')
  await wait(900)
  say($('.pl-where small').textContent === 'Your turn' ? 'ok' : 'FAIL', 'again:', $('.pl-where small').textContent)
  say((await until(() => !au.muted, 30000)) && !au.paused ? 'ok' : 'FAIL', 'again: and heard again by itself')
  location.hash = '#/2/mushaf/604'
  const turns = []
  let was2 = au.muted
  // What came late: the page's own code, or the place the recording says it is at.
  const odd = []
  // A word is lit at every moment: on the way back to the ayah none was, and the whole page flashed (film, 1 January).
  let [lit, dark] = [false, 0]
  let [at, place] = [Date.now(), au.currentTime]
  for (const t = at; Date.now() - t < 26000; await wait(50)) {
    if ($('.pg-page')?.dataset.said) lit = true
    else if (lit) dark++
    if (au.muted !== was2) turns.push(`${(was2 = au.muted) ? 'turn' : 'he'} ${au.currentTime.toFixed(1)}`)
    const [gone, went] = [(Date.now() - at) / 1000, au.currentTime - place]
    if (gone > 0.6 || went > 0.6) odd.push(`${gone.toFixed(1)} s later ${went.toFixed(1)} s on, at ${au.currentTime.toFixed(1)}`)
    ;[at, place] = [Date.now(), au.currentTime]
  }
  say(lit && !dark ? 'ok' : 'FAIL', 'again: a word is lit at every moment; looks without one:', dark)
  say('again: late', odd.join('; ') || 'never')
  say(turns.length >= 3 && !au.paused ? 'ok' : 'FAIL', 'again: over the Mushaf', turns.join(', '), au.paused ? 'PAUSED' : '')
  say('ok END')
})().catch((e) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: `words FAIL ${e.message} END` })))
