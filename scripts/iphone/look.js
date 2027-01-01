// Runs inside the app in Apple's simulator (.github/workflows/iphone-moves.yml, `look`), filmed: the pages of 1 January 2027, their
// back button and title, the switches, the exam's row of surahs, and the ayah Home lights after "I stopped here".
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['look', ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const $ = (q) => document.querySelector(q)
const all = (q) => [...document.querySelectorAll(q)]
const go = async (h, ms) => (say('at', (performance.now() / 1000).toFixed(1), h), (location.hash = h), await wait(ms))
addEventListener('error', (e) => say('ERROR', e.message))
const longest = async (act) => {
  let last = performance.now(), most = 0, on = true
  const tick = (t) => ((most = Math.max(most, t - last)), (last = t), on && requestAnimationFrame(tick))
  requestAnimationFrame((t) => ((last = t), requestAnimationFrame(tick)))
  await act()
  on = false
  return Math.round(most)
}
const roll = async (to, ms = 900) => {
  const [from, t0] = [scrollY, performance.now()]
  for (let t = 0; t < 1; ) (await new Promise(requestAnimationFrame), (t = Math.min(1, (performance.now() - t0) / ms)), scrollTo(0, from + (to - from) * (1 - (1 - t) ** 3)))
}
;(async () => {
  // Kept for the second opening, which is the one filmed: the coloured letters, in light and in dark.
  localStorage.setItem('mushaf-preview:v2-script', 'tajweed')
  await wait(5000)
  const skip = all('.hi button').find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  if ($('.hi')) return say('FAIL the welcome covers everything END')
  say('ok', 'longest wait doing nothing', await longest(() => wait(1600)), 'ms')
  for (const h of ['#/2/settings', '#/2/settings/look', '#/2/me', '#/2/mistakes', '#/2/salah', '#/2/library/studio', '#/2/haramain', '#/2/search']) {
    await go(h, 2600)
    const back = $('.bk-go')
    if (back) say(back.closest('[data-native]') || back.hasAttribute('data-native') ? 'ok' : 'FAIL', h, "the back button is Apple's glass")
    say('ok', h, 'longest wait scrolling', await longest(async () => (await roll(500), await wait(500), await roll(0), await wait(300))), 'ms')
  }
  const phone = document.documentElement.dataset.v2Theme
  await go('#/2', 3000)
  for (const n of ['first', 'second', 'third']) say('ok', 'Home,', n, 'time down and up', await longest(async () => (await roll(900), await wait(600), await roll(0), await wait(400))), 'ms')
  await go('#/2/settings/look', 2500)
  for (const i of [2, 1, 0]) say('ok', 'longest wait, a choice', await longest(async () => ($('.sh-seg2').querySelectorAll('button')[i]?.click(), await wait(900))), 'ms')
  await wait(600)
  // Dark, light, then Automatic: back to what the phone itself is, all of it.
  const html = document.documentElement
  say(html.dataset.v2Theme === phone && matchMedia('(prefers-color-scheme: dark)').matches === (phone === 'dark') ? 'ok' : 'FAIL', 'Automatic is the phone again:', html.dataset.v2Theme, 'phone', phone)
  await go('#/2/challenge', 3500)
  const tape = $('.ex .sb-rail')
  say(tape ? 'ok' : 'FAIL', 'the row of surahs')
  const far = (share) => { const r = tape.getBoundingClientRect(); tape.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: r.left + r.width * share, clientY: r.top + 20 })) }
  say('ok', 'longest wait, across the surahs', await longest(async () => { for (const x of [0.95, 0.95, 0.95, 0.05, 0.05]) (far(x), await wait(800)) }), 'ms')
  const r = all('.ex .rd-main').pop()?.getBoundingClientRect()
  say(r && r.bottom <= innerHeight ? 'ok' : 'FAIL', 'Start is whole in the window', r && Math.round(r.bottom), 'of', innerHeight)
  for (const b of all('.ex-from button')) if (!b.disabled) (b.click(), await wait(1500))
  await go('#/2/mushaf/604', 3500)
  await go('#/2', 2500)
  await go('#/2/fath', 3000)
  // Where the reader stopped at the fifth ayah of Al-Mulk, Home begins from the sixth.
  localStorage.setItem('mushaf-preview:v2-last-ayah', '67:6')
  localStorage.setItem('mushaf-preview:v2-last-read', '562')
  await go('#/2', 3500)
  await roll(420)
  await wait(3000)
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
