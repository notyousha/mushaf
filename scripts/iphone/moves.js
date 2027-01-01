// Runs inside the app in Apple's simulator (.github/workflows/iphone-moves.yml), filmed: Home to the Mushaf and Recite and
// back, with a recitation playing and without, and the panels under Makkah and Madinah.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['moves', ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const $ = (q) => document.querySelector(q)
const all = (q) => [...document.querySelectorAll(q)]
const go = async (h, ms) => (say('at', (performance.now() / 1000).toFixed(1), h), (location.hash = h), await wait(ms))
addEventListener('error', (e) => say('ERROR', e.message))
;(async () => {
  // The shell runs this once a launch: a reload here would be the end of it.
  await wait(5000)
  const skip = all('.hi button').find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  if ($('.hi')) return say('FAIL the welcome covers everything END')
  await go('#/2', 2500)
  for (const [i, name] of [[1, 'Madinah'], [0, 'Makkah']]) {
    all('.ab-sw button')[i].click()
    let there = 0
    const t0 = performance.now()
    while (!there && performance.now() - t0 < 20000) (await wait(100), (there = +$('.ab').style.getPropertyValue('--p') === i && performance.now() - t0))
    say(there ? 'ok' : 'FAIL', name, 'reached in', Math.round(there))
    await wait(1200)
  }
  // What it costs on Apple's own drawing: frames a second at rest.
  const rate = () => new Promise((done) => {
    let [n, t0] = [0, performance.now()]
    const tick = () => (n++, performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : done(Math.round(n / 2)))
    requestAnimationFrame(tick)
  })
  say('frames a second on Home', await rate())
  // The last ayah: heard on its card, then opened into its page; and the player, whose buttons Apple draws.
  scrollTo({ top: 420, behavior: 'smooth' })
  await wait(2500)
  const tapped = performance.now()
  $('.nh-say button').click()
  for (let i = 0; i < 270 && !$('.nh-w[data-now]'); i++) await wait(150)
  say($('.nh-w[data-now]') ? 'ok' : 'FAIL', 'the card lights the word recited after', Math.round(performance.now() - tapped))
  await wait(2500)
  await go('#/2/player', 3500)
  const own = all('.pl .g-round, .pl .pl-pair')
  say(own.length && own.every((x) => x.hasAttribute('data-native')) ? 'ok' : 'FAIL', "the player's buttons are Apple's glass", own.length)
  say('frames a second in the player', await rate())
  $('.pl-play').click()
  await wait(1500)
  await go('#/2', 1500)
  scrollTo(0, 420)
  await wait(800)
  $('.nh-open').click()
  await wait(4000)
  say(location.hash.startsWith('#/2/mushaf/') ? 'ok' : 'FAIL', 'the card opens its page')
  await go('#/2', 1500)
  // Listen's switch and the sliders among the settings stand still from their first frame: Apple's glass is laid on them.
  const steady = async (h, q) => {
    location.hash = h
    const at = []
    for (let i = 0; i < 40; i++) {
      await new Promise(requestAnimationFrame)
      const b = $(q)?.getBoundingClientRect()
      if (b) at.push(Math.round(b.left))
    }
    say(at.length && new Set(at).size === 1 ? 'ok' : 'FAIL', h, q, 'stands still, left', [...new Set(at)].join(' '))
    await wait(2500)
  }
  await steady('#/2/library/makkah', '.fd-seg')
  // A film cannot tell the app's own waits from frames its recorder left out: they are timed here, beside doing nothing.
  const longest = async (act) => {
    let last = performance.now(), most = 0, on = true
    const tick = (t) => ((most = Math.max(most, t - last)), (last = t), on && requestAnimationFrame(tick))
    requestAnimationFrame((t) => ((last = t), requestAnimationFrame(tick)))
    await act()
    on = false
    return Math.round(most)
  }
  say('ok', 'longest wait doing nothing', await longest(() => wait(1600)), 'ms')
  for (const i of [1, 2, 0, 2, 1, 0]) {
    const ms = await longest(async () => (await wait(100), all('.fd-seg button')[i].click(), await wait(1500)))
    say('ok', 'longest wait on Listen, to', ['Makkah', 'Madinah', 'Studio'][i], ms, 'ms')
  }
  await go('#/2', 2000)
  await go('#/2/settings/look', 3000)
  say($('.sh-seg2') && !$('.sh-seg2[data-native]') ? 'ok' : 'FAIL', 'the theme switch is drawn once, not exchanged')
  for (const i of [2, 1, 0]) (all('.sh-seg2')[0].children && [...all('.sh-seg2')[0].querySelectorAll('button')][i].click(), await wait(1500))
  await go('#/2', 2500)
  await go('#/2/ramadan/madinah/1447', 3000)
  $('.fd-go')?.click()
  await wait(5000)
  await go('#/2', 3000)
  for (const h of ['#/2/mushaf/106', '#/2/recite/106']) {
    await go(h, 6000)
    say($('[data-play]')?.closest('[data-native]') ? 'ok' : 'FAIL', h, 'the play button is there, in Apple\'s glass')
    await go('#/2', 2500)
  }
  // The owner's film of 25 December: Home scrolled down, the player, its Read, and Home again, in a surah far from its first page.
  MushafNative.tell('next')
  await wait(5000)
  await go('#/2/player', 4000)
  const bar = $('.v2 input[type=range]')
  if (bar) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(bar, String(Number(bar.max) * 0.55))
    for (const e of [new PointerEvent('pointerdown', { bubbles: true }), new Event('input', { bubbles: true }), new PointerEvent('pointerup', { bubbles: true })]) bar.dispatchEvent(e)
  }
  await wait(5000)
  await go('#/2', 3000)
  scrollTo({ top: 400, behavior: 'smooth' })
  await wait(2000)
  await go('#/2/player', 3500)
  const read = $('a[href^="#/2/mushaf/"].press')
  read?.click()
  for (let i = 0; i < 100 && !/mushaf/.test(location.hash); i++) await wait(50)
  const to = location.hash
  say(/mushaf/.test(to) && to !== '#/2/mushaf/2' ? 'ok' : 'FAIL', 'the player opens the page being recited:', to)
  await wait(5000)
  say(location.hash === to ? 'ok' : 'FAIL', 'and it stays there:', location.hash)
  // Away from the recitation: the way back to it stands clear of the bar.
  // Turned by hand it stays turned, though the recitation reads on (it was pulled back at the next word).
  const next = () => dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
  next()
  await wait(9000)
  say(location.hash === `#/2/mushaf/${+to.split('/').pop() + 1}` ? 'ok' : 'FAIL', 'a page turned by hand stays:', location.hash)
  next()
  await wait(2000)
  const [pill, foot] = [$('.rd-toast'), $('.rd-tools')].map((e) => e?.getBoundingClientRect())
  say(pill && foot && foot.top - pill.bottom >= 8 ? 'ok' : 'FAIL', 'the way back to the recitation, above the bar by', pill && foot && foot.top - pill.bottom)
  say(/user-scalable=no/.test($('meta[name=viewport]').content) ? 'ok' : 'FAIL', 'the system does not zoom the app')
  // Straight home from the reader opened by the player's Read, as the owner did.
  await go('#/2', 5000)
  say(JSON.parse(localStorage.getItem('mushaf-preview:v2-reader') ?? '{}').focus === false ? 'FAIL' : 'ok', 'dims by default')
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
