// Goes before moves.js and still.js: says when the page has drawn nothing for three seconds though its code runs on
// (on film on 26 December: 46 s on Home). iphone-moves.yml then records what every process is doing.
;(() => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['STILL', ...x].join(' ') }))
  let last = performance.now(), since = 0
  const tick = () => ((last = performance.now()), requestAnimationFrame(tick))
  tick()
  setInterval(() => {
    const now = performance.now()
    if (!since && now - last > 3000 && !document.hidden) {
      since = last
      say('begin at', (last / 1000).toFixed(1), location.hash, 'scrolled', Math.round(scrollY), 'pictures', document.querySelectorAll('canvas').length)
    } else if (since && now - last < 1000) (say('FAIL drew nothing for', ((last - since) / 1000).toFixed(1), 's'), (since = 0))
  }, 500)
})()
