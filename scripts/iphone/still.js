// Runs inside the app in Apple's simulator (iphone-moves.yml, input `still`): between the two mosques and down Home, again
// and again, then pages turned and the player over a mosque's recording, with how finely each mosque is drawn.
// watch.js says if the page stops drawing.
;(async () => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['still', ...x].join(' ') }))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (q) => document.querySelector(q)
  const rate = async () => {
    let n = 0
    let on = true
    const f = () => on && (n++, requestAnimationFrame(f))
    requestAnimationFrame(f)
    await wait(2000)
    on = false
    return Math.round(n / 2)
  }
  const fine = (q) => `${($(q).width / $(q).clientWidth).toFixed(2)} of ${devicePixelRatio} device pixels`
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => b.textContent.trim() === 'Skip')
  if (skip) (skip.click(), await wait(2500))
  let n = 0
  while (performance.now() < 90000) {
    const which = (n + 1) % 2
    document.querySelectorAll('.ab-sw button')[which].click()
    await wait(7000)
    if (n < 4) say('ok', ['Makkah', 'Madinah'][which], fine('.ab canvas'), await rate(), 'frames a second')
    for (let y = 300; y <= 1500; y += 300) (scrollTo({ top: y, behavior: 'smooth' }), await wait(450))
    scrollTo(0, 0)
    await wait(500)
    n++
  }
  location.hash = '#/2/mushaf/50'
  await wait(4000)
  for (const p of [51, 52, 53, 52, 51]) ((location.hash = `#/2/mushaf/${p}`), await wait(1600))
  location.hash = '#/2'
  await wait(3500)
  const play = $('.ab-play')
  if (play) {
    play.click()
    await wait(2500)
    location.hash = '#/2/player'
    await wait(8000)
    say($('.pl-sky') ? 'ok' : 'FAIL', 'the player', $('.pl-sky') ? fine('.pl-sky') : '', await rate(), 'frames a second')
  } else say('NOTE no recording to play on Home')
  // Each mosque's card gives the sound of its newest prayer, and no picture.
  location.hash = '#/2'
  await wait(2500)
  for (const [i, place] of ['Makkah', 'Madinah'].entries()) {
    document.querySelectorAll('.nh-daily .nh-words button')[i].click()
    $('.nh-daily').scrollIntoView()
    await wait(1200)
    const card = document.querySelectorAll('.nh-mosque')[i].querySelector('.nh-live > button')
    if (!card) {
      say('FAIL no prayer on the card of', place)
      continue
    }
    if (card.getAttribute('aria-pressed') !== 'true') card.click()
    await wait(6000)
    const row = document.querySelectorAll('.nh-mosque')[i].querySelector('.nh-list button')
    say(card.getAttribute('aria-pressed') === 'true' && row.getAttribute('aria-pressed') === 'true' && !$('iframe, .nh video') ? 'ok' : 'FAIL', 'the newest prayer of', place, 'is heard and not seen')
  }
  say('ok', n, 'times down Home END')
})().catch((e) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: `still FAIL ${e.message} END` })))
