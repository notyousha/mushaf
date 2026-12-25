// Runs inside the app in Apple's simulator (.github/workflows/iphone-glass.yml): the live page is left, and its pill of
// glass must go with it. What is said is also written on the screen, in case the shell has stopped listening.
const board = document.createElement('pre')
board.style.cssText = 'position:fixed;left:8px;right:8px;bottom:180px;z-index:99999;background:#fff;color:#000;font:11px/1.35 monospace;white-space:pre-wrap;padding:6px;pointer-events:none'
const post = (kind, payload) => webkit.messageHandlers.mushaf.postMessage(stringify({ kind, payload }))
const stringify = JSON.stringify
const say = (...x) => {
  const line = ['glass', ...x].join(' ')
  board.textContent += line + '\n'
  document.documentElement.append(board)
  try { post('say', line) } catch (e) { board.textContent += `NOT SENT: ${e}\n` }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
addEventListener('error', (e) => say('ERROR', e.message))
let told = [], times = 0
JSON.stringify = (...x) => {
  if (x[0]?.kind === 'islands') { told = x[0].payload.map((i) => `${i.kind}:${i.pieces.map((p) => p.label).join('/')}@${i.x},${i.y}`); times++ }
  return stringify(...x)
}
;(async () => {
  if (localStorage.getItem('mushaf-preview:v2-welcome') !== '1') {
    for (const k of ['v2-welcome', 'v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:' + k, '1')
    location.reload()
    return
  }
  // Opened on the live page itself, as the taps are: there the pill once stayed behind.
  const pairs = location.hash.startsWith('#/2/live') ? [[location.hash, '#/2/me'], ['#/2/live/makkah', '#/2']] : [['#/2/salah', '#/2/me'], ['#/2/live/makkah', '#/2/me'], ['#/2/live/madinah', '#/2/mushaf/2']]
  for (const [from, to] of pairs) {
    location.hash = from
    await wait(9000)
    say(from, 'told', stringify(told))
    times = 0
    location.hash = to
    await wait(4000)
    say(to, 'told', times, 'times, last', stringify(told), 'marked', document.querySelectorAll('[data-native]').length, 'nav', document.documentElement.dataset.nav, 'at', location.hash)
    say('PICTURE')
    await wait(5000)
    board.textContent = ''
  }
  say('END')
})().catch((e) => say('FAIL', e.message, 'END'))
