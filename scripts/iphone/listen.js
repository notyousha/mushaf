// Runs inside the app in Apple's simulator (iphone-moves.yml, input `listen`): how smoothly Listen switches: as it
// was, as it is, and with all animation off, in turns. About a minute.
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

  // Parts of the page left out in turns, to see what a switch costs: the flowers, all the rows, the slide in, and the
  // reciters in place of the surahs (`side`).
  const ways = {
    now: '',
    'no flowers': '.sh-mark { display: none !important }',
    'no rows': '.fl-list { display: none !important }',
    'all still': '*, *::before, *::after { animation: none !important; transition: none !important }',
    reciters: '',
  }
  const frames = { idle: [] }, waits = {}
  for (const k of Object.keys(ways)) (frames[k] = []), (waits[k] = [])
  const side = async (n) => {
    document.querySelectorAll('.fd-seg button')[2].click()
    await wait(500)
    document.querySelectorAll('.fl-words button')[n]?.click()
    await wait(500)
    document.querySelectorAll('.fd-seg button')[0].click()
    await wait(900)
  }
  const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]
  // In turns, not one after the other: a Mac that chokes for ten seconds then harms all alike.
  for (let round = 0; round < 3; round++) {
    const order = Object.keys(ways)
    for (const name of [...order.slice(round % 3), ...order.slice(0, round % 3)]) {
      css.textContent = ways[name]
      await side(name === 'reciters' ? 1 : 0)
      for (const i of [1, 2, 0]) {
        const r = await one(i)
        frames[name].push(+r.split('frames ')[1])
        waits[name].push(+r.split('@')[0])
      }
    }
    css.textContent = ''
    let n = 0, on = true
    const tick = () => (n++, on && requestAnimationFrame(tick))
    requestAnimationFrame(tick)
    await wait(1000)
    on = false
    frames.idle.push(n)
  }
  for (const [name, a] of Object.entries(frames)) say(name, '| middle', middle(a), 'frames a second | all', a.join(' '), waits[name] ? `| longest wait, middle ${middle(waits[name])} ms` : '')
  say('END')
})().catch((e) => say('ERROR', e.message, 'END'))
