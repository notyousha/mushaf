// Sixty pages turned to one after another, each for the first time, on a new phone (iphone-moves.yml, turns).
;(async () => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['still', ...x].join(' ') }))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  for (let p = 100; p <= 160; p++) ((location.hash = `#/2/mushaf/${p}`), await wait(p === 100 ? 4000 : 1300))
  say('ok turned from', (performance.now() / 1000).toFixed(0), 'END')
})()
