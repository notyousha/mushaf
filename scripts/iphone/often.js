// Runs inside the app in Apple's simulator (iphone-moves.yml, input `often`): Home's "Read often" into the reader, where the tab
// bar was left lying over the page (owner, 26 December). By one tap, by a second one a moment later, and to the last page read,
// it says by the millisecond what the page was doing and what it told the shell.
const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['often', ...x].join(' ') }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let t0 = 0
let list = null
const note = (x) => list?.push(`${Math.round(performance.now() - t0)} ${x}`)
const post = UserMessageHandler.prototype.postMessage
UserMessageHandler.prototype.postMessage = function (m) {
  try {
    const { kind, payload } = JSON.parse(m)
    if (kind === 'chrome' || kind === 'tab') note(`TOLD ${kind} ${payload}`)
    if (kind === 'islands') note(`TOLD bars, ${payload.filter((i) => i.fixed && !i.play && i.kind === 'bar' && i.y > innerHeight - 170).length} at the foot of ${payload.length}, y ${payload.map((i) => i.y)} of ${innerHeight}, scrolled ${Math.round(scrollY)}`)
  } catch {}
  return post.call(this, m)
}
;(async () => {
  await wait(5000)
  const skip = [...document.querySelectorAll('.hi button')].find((b) => /Skip/.test(b.textContent))
  if (skip) (skip.click(), await wait(2500))
  if (document.querySelector('.hi')) return say('FAIL the welcome covers everything END')
  for (const [way, page] of [['one', 562], ['two', 562], ['one', 293], ['two', 440], ['last', 562], ['one', 562]]) {
    location.hash = '#/2'
    await wait(4000)
    const a = document.querySelector(`.hq-surahs a[href$="/${page}"]`)
    if (!a) return say('FAIL no surah to tap END')
    a.scrollIntoView({ block: 'center' })
    await wait(1200)
    const b = a.getBoundingClientRect()
    const [x, y] = [b.left + b.width / 2, b.top + b.height / 2]
    const tap = () => {
      const el = document.elementFromPoint(x, y) ?? document.documentElement
      for (const k of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(k, { bubbles: true, clientX: x, clientY: y, isPrimary: true, pointerType: 'touch' }))
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }))
      note(`TAP on ${el.localName}.${String(el.className.baseVal ?? el.className).split(' ')[0]}`)
    }
    t0 = performance.now()
    list = []
    let was = ''
    const id = setInterval(() => {
      const rd = document.querySelector('.rd')
      const root = document.documentElement
      const now = `${root.dataset.nav ?? 'still'}${root.classList.contains('is-bare') ? ' BARE' : ''} ${rd ? 'reader' : 'home'}`
      if (now !== was) note((was = now))
    }, 16)
    if (way === 'last') location.hash = `#/2/mushaf/${page}`
    else tap()
    if (way === 'two') (await wait(350), tap())
    await wait(6000)
    clearInterval(id)
    for (let i = 0; i < list.length; i += 6) say(way, page, i ? '...' : '', list.slice(i, i + 6).join(' | '))
    list = null
  }
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
