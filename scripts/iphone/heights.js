// Runs inside the app in Apple's simulator (.github/workflows/iphone-look.yml), once in each language: do the switch on
// Home and the reader's card keep one height, does the player stay still under Apple's own glass, does anything of Home
// hang over it. `what` is put before it: the language.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: [what, ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const $ = (q) => document.querySelector(q)
const all = (q) => [...document.querySelectorAll(q)]
const go = async (h, ms = 2500) => ((location.hash = h), await wait(ms))
const same = (name, list) => say(list.length > 1 && Math.max(...list) - Math.min(...list) <= 1 ? 'ok' : 'FAIL', name, list.join(' '))
addEventListener('error', (e) => say('ERROR', e.message))
;(async () => {
  if (what === 'first') {
    for (const k of ['v2-welcome', 'v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:' + k, '1')
    return say('END')
  }
  say('language', document.documentElement.dataset.v2Lang ?? 'en')
  await go('#/2', 3000)
  const tops = []
  for (const i of [0, 1, 2, 3]) {
    all('.hs-toggle button')[i].click()
    await wait(2200)
    tops.push(Math.round($('.hs-toggle').getBoundingClientRect().top + scrollY))
  }
  same('the switch on Home, its four places', tops)
  all('.hs-toggle button')[2].click()
  await wait(1500)
  // Madinah's year slider is Madinah's green, for Apple's slider too: that one reads accent-color.
  const slider = $('.rg .gr')
  const [r, g, b] = (slider ? getComputedStyle(slider).accentColor : '').match(/[\d.]+/g)?.map(Number) ?? []
  say(g > r && g > b ? 'ok' : 'FAIL', "Madinah's year slider is green", r, g, b)
  slider?.scrollIntoView({ block: 'center' })
  await wait(3000)
  $('button.hs-hear')?.click()
  await wait(4000)
  say('drawn by Apple on Home', all('[data-native]').length)
  location.hash = '#/2/player'
  await wait(700)
  say(all('.hs-toggle, .h-actions').length ? 'FAIL' : 'ok', 'nothing of Home left behind the player')
  await wait(4000)
  const p = $('.pl'), d = document.scrollingElement
  say(d.scrollHeight - innerHeight <= 0 && p.scrollHeight - p.clientHeight <= 0 ? 'ok' : 'FAIL', 'the player does not scroll', d.scrollHeight - innerHeight, p.scrollHeight - p.clientHeight)
  say($('.pl-bar')?.hasAttribute('data-native') && $('.pl-scrub')?.hasAttribute('data-native') ? 'ok' : 'FAIL', "the player's bar and slider are Apple's")
  say(all('.pl .g-round, .pl .pl-pair').every((x) => x.hasAttribute('data-native')) ? 'ok' : 'FAIL', 'its buttons are Apple glass', all('.pl .g-round, .pl .pl-pair').length)
  const art = $('.pl-art').getBoundingClientRect(), bar = $('.pl-bar').getBoundingClientRect()
  say(Math.abs(art.width - art.height) < 2 && bar.bottom <= innerHeight ? 'ok' : 'FAIL', 'the cover is square and the bar on the screen', Math.round(art.width), Math.round(art.height), Math.round(bar.bottom), innerHeight)
  await go('#/2/mushaf/1', 4000)
  $('.rd-where').click()
  await wait(1500)
  const cards = []
  for (const i of [0, 1, 2]) {
    all('.rd-by button')[i].click()
    await wait(1200)
    cards.push(Math.round($('.rd-pick-head').getBoundingClientRect().top))
  }
  same("the reader's card for juz, surah and page", cards)
  await go('#/2/haramain', 5000)
  const week = $('.hp-week')
  say(week && all('.hr-shelf')[0]?.querySelectorAll('li').length >= 5 ? 'ok' : 'FAIL', 'the imams of the week', location.hash, all('.hp-week').length)
  week?.scrollIntoView({ block: 'center' })
  await wait(2500)
  // Yesterday's: today's may have nothing posted yet.
  $('.hp-days button').click()
  await wait(1500)
  const posted = $('.hs-arches button')
  posted?.scrollIntoView({ block: 'center' })
  posted?.click()
  await wait(4000)
  say($('.hp-choose button') ? 'ok' : 'FAIL', 'a posted prayer: listen or watch,', all('.hp-choose button').length)
  localStorage.setItem('mushaf-preview:v2-lang', 'ar')
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
