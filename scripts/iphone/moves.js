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
  let moved = 0
  const animate = Element.prototype.animate
  Element.prototype.animate = function (...a) {
    if (this.closest('.hs') && !this.closest('.hs-stage')) moved++
    return animate.apply(this, a)
  }
  await go('#/2', 2500)
  for (const [i, name] of [[1, 'Makkah'], [2, 'Madinah'], [1, 'Makkah again']]) {
    moved = 0
    all('.hs-toggle button')[i].click()
    await wait(1800)
    const first = moved
    for (let y = 300; y <= 2400; y += 300) (scrollTo({ top: y, behavior: 'smooth' }), await wait(450))
    say(moved > 5 ? 'ok' : 'FAIL', name, 'panels that slid in:', first, 'at once,', moved, 'in all')
    scrollTo(0, 0)
    await wait(500)
  }
  await go('#/2/mushaf/106', 6000)
  await go('#/2', 2500)
  await go('#/2/ramadan/makkah/1440', 3000)
  $('.fd-go')?.click()
  await wait(5000)
  await go('#/2', 3000)
  for (const h of ['#/2/mushaf/106', '#/2/recite/106']) {
    await go(h, 6000)
    say($('[data-play]')?.closest('[data-native]') ? 'ok' : 'FAIL', h, 'the play button is there, in Apple\'s glass')
    await go('#/2', 2500)
  }
  say(JSON.parse(localStorage.getItem('mushaf-preview:v2-reader') ?? '{}').focus === false ? 'FAIL' : 'ok', 'dims by default')
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
