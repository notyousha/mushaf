// Runs inside the app in Apple's simulator (.github/workflows/iphone-moves.yml, input `bar`): into the reader and out again
// from several screens. Islands.swift says where the reader's bars stand 1.2 s after each, and the job takes a picture.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: x.join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => /Skip|تخط/.test(b.textContent))
  if (skip) (skip.click(), await wait(2500))
  if (document.querySelector('.hi')) return say('FAIL the welcome covers everything END')
  localStorage.setItem('mushaf-preview:v2-lang', lang)
  if (document.documentElement.dataset.v2Lang !== lang) return say('the next opening is in', lang)
  for (const from of ['#/2/library/makkah', '#/2', '#/2/me', '#/2/library/makkah'])
    for (const to of ['#/2/mushaf/106', '#/2/recite/106']) {
      location.hash = from
      await wait(3000)
      say('in', lang, from, 'to', to)
      location.hash = to
      await wait(6000)
      const bar = document.querySelector('.rd-tools')
      say('page:', bar ? (bar.hasAttribute('data-native') ? 'given to the app' : 'NOT GIVEN') : 'NO BAR', getComputedStyle(bar ?? document.body).opacity)
    }
  // Home's switch stands still when the playing bar comes, and the room iOS then says it takes at the foot.
  location.hash = '#/2/haramain/makkah'
  await wait(4000)
  const foot = Object.assign(document.createElement('i'), { style: 'position:fixed;visibility:hidden;height:env(safe-area-inset-bottom)' })
  document.body.append(foot)
  const stands = () => `switch at ${Math.round(document.querySelector('.hs-toggle').getBoundingClientRect().top)}, foot ${foot.offsetHeight}`
  const before = stands()
  document.querySelector('.hs-do button')?.click()
  await wait(5000)
  say('still:', before, '| playing:', stands())
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
