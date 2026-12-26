// Runs inside the app in Apple's simulator (iphone-moves.yml, input `listen`): what Listen's switch waits for. The same six
// switches with one thing left out at a time; plain at both ends shows how much the Mac itself wavers. About a minute.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['listen', ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
addEventListener('error', (e) => say('ERROR', e.message))
;(async () => {
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  location.hash = '#/2/library/makkah'
  await wait(5000)
  const css = document.head.appendChild(document.createElement('style'))
  const animate = Element.prototype.animate
  const glass = window.MushafNative
  let told = 0
  addEventListener('hashchange', () => (told = performance.now()))
  const one = async (i) => {
    await wait(100)
    let last = performance.now(), most = 0, at = 0, on = true, n = 0
    const from = last
    const tick = (t) => {
      const now = performance.now()
      if (now - last > most) (most = now - last), (at = last - from)
      last = now
      n++
      if (on) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    told = 0
    document.querySelectorAll('.fd-seg button')[i].click()
    const js = () => (told ? Math.round(told - from) : -1)
    await wait(1000)
    on = false
    return `${Math.round(most)}@${Math.round(at)} js ${js()} frames ${n}`
  }
  const quiet = '*, *::before, *::after { animation: none !important; transition: none !important }'
  const ways = {
    plain: '',
    'no rows sliding': '.fd-tab :is(.fd-grid, .fd-strip) > * { animation: none !important }',
    'lit ring still': '.rg-stage * { animation: none !important; transition: none !important }',
    'year still': '.rg-num *, .rg-who * { animation: none !important }',
    'rings, fade and rows still': '.rg-stage *, .fd-tab, .fd-tab :is(.fd-grid, .fd-strip) > * { animation: none !important; transition: none !important }',
    'no style animations': quiet,
    'nothing drawn': '.fd-tab { display: none !important }',
    'plain again': '',
  }
  for (const [name, w] of Object.entries(ways)) {
    css.textContent = w.length > 6 ? w : ''
    if (w === 'JS') Element.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {}, onfinish: null })
    if (w === 'GLASS') window.MushafNative = { ...glass, glass: false }
    await wait(300)
    const out = []
    for (const i of [1, 2, 0, 2, 1, 0]) out.push(`${'KDS'[i]} ${await one(i)}`)
    Element.prototype.animate = animate
    window.MushafNative = glass
    say(name, '|', out.join(' | '))
  }
  say('END')
})().catch((e) => say('ERROR', e.message, 'END'))
