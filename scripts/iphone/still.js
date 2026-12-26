// Runs inside the app in Apple's simulator (iphone-moves.yml, input `still`): down Home and between the mosques, again
// and again for about two and a half minutes. watch.js says if the page stops drawing.
;(async () => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['still', ...x].join(' ') }))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  let n = 0
  while (performance.now() < 150000) {
    document.querySelectorAll('.hs-toggle button')[[1, 2, 1, 0][n % 4]].click()
    await wait(1800)
    for (let y = 300; y <= 2400; y += 300) (scrollTo({ top: y, behavior: 'smooth' }), await wait(450))
    scrollTo(0, 0)
    await wait(500)
    n++
  }
  say('ok', n, 'times down Home END')
})()
