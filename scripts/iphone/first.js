// Runs inside the app in Apple's simulator (iphone-moves.yml, input `first`): the first surah played after the phone has started,
// from the reciter's page into the player. Says the longest times nothing was drawn, and when.
;(async () => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['first', ...x].join(' ') }))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms; await wait(100)) if (f()) return true; return false }
  await wait(4000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  const gaps = []
  let [at, last, t0] = ['page', performance.now(), 0]
  const tick = () => { const n = performance.now(); if (n - last > 250) gaps.push([Math.round(n - last), at, ((last - t0) / 1000).toFixed(1)]); last = n; requestAnimationFrame(tick) }
  tick()
  location.hash = '#/2/reciter/dosari'
  await until(() => document.querySelectorAll('.sh-surah').length > 66, 15000)
  await wait(1200)
  t0 = performance.now()
  at = 'tap'
  document.querySelectorAll('.sh-surah')[66].click()
  await wait(700)
  at = 'player'
  location.hash = '#/2/player'
  await wait(25000)
  await until(() => performance.now() - last < 200, 30000)
  const late = gaps.filter((g) => g[1] !== 'page').sort((a, b) => b[0] - a[0])
  say('longest', late[0]?.[0] ?? 0, 'ms; over a second:', late.filter((g) => g[0] > 1000).length, '; all', late.slice(0, 5).map((g) => `${g[0]}@${g[2]}s(${g[1]})`).join(' '), 'END')
})()
