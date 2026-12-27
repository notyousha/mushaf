// Runs inside the app in Apple's simulator (iphone-moves.yml, input `keep`), filmed: the page changed between translation, word
// by word and print stays at the ayah the reader was on, in Read and Recite (Hifz has the eye in that button's place).
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['keep', ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const $ = (q) => document.querySelector(q)
addEventListener('error', (e) => say('ERROR', e.message))
;(async () => {
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => /Skip/.test(b.textContent))
  if (skip) (skip.click(), await wait(2500))
  if ($('.hi')) return say('FAIL the welcome covers everything END')
  const change = async () => ($('.rd-tools [aria-label^="View:"]').click(), await wait(4500))
  const topOf = (k) => {
    const b = $('.pg-page')
    const el = b.querySelector(`[data-ayah="${k}"]`)
    return el && Math.round(el.getBoundingClientRect().top - b.getBoundingClientRect().top - (parseFloat(getComputedStyle(b).paddingTop) || 0))
  }
  for (const mode of ['mushaf', 'recite']) {
    location.hash = `#/2/${mode}/50`
    await wait(5000)
    if (!$('.rd-tools [aria-label^="View:"]')) {
      say('FAIL', mode, 'has no view button')
      continue
    }
    for (let i = 0; i < 3 && !/Translation/.test($('.rd-tools [aria-label^="View:"]').ariaLabel); i++) await change()
    const b = $('.pg-page')
    const third = [...b.querySelectorAll('[data-ayah^="3:"]')][3]
    if (!third) {
      say('FAIL', mode, 'no ayahs in the translation')
      continue
    }
    const k = third.dataset.ayah
    b.scrollTop += topOf(k) - 40
    await wait(1500)
    const was = topOf(k)
    await change()
    const words = topOf(k)
    say(words !== null && Math.abs(words - was) <= 12 ? 'ok' : 'FAIL', mode, k, 'translation', was, 'word by word', words)
    await change()
    await change()
    const back = topOf(k)
    say(back !== null && Math.abs(back - was) <= 12 ? 'ok' : 'FAIL', mode, k, 'past the print, translation again', back)
  }
  say('END')
})()
