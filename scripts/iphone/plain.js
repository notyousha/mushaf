// Runs in the app's shell over an empty page (iphone-moves.yml, input `plain`), with none of our own app: a 3D picture
// opened and closed, a long list laid out and a slide between two screens, again and again for seven minutes.
// watch.js says if drawing stops. If it does here too, the standstills on film are not the app's.
;(async () => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['plain', ...x].join(' ') }))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  await wait(3000)
  let n = 0
  while (performance.now() < 420000) {
    const build = () => {
      document.body.innerHTML = '<canvas width=1179 height=1200 style="width:393px;height:400px"></canvas>' + Array.from({ length: 400 }, (_, i) => `<p style="font:16px system-ui;background:hsl(${(n * 40 + i) % 360} 60% 80%)">Row ${i} of screen ${n}</p>`).join('')
      const c = document.querySelector('canvas')
      const gl = c.getContext('webgl')
      const draw = () => {
        if (!c.isConnected) return gl?.getExtension('WEBGL_lose_context')?.loseContext()
        gl?.clearColor((performance.now() % 1000) / 1000, 0.4, 0.5, 1)
        gl?.clear(gl.COLOR_BUFFER_BIT)
        requestAnimationFrame(draw)
      }
      draw()
    }
    const turn = document.startViewTransition(build)
    turn.finished.catch(() => {})
    await wait(1500)
    for (let y = 300; y <= 2400; y += 300) (scrollTo({ top: y, behavior: 'smooth' }), await wait(400))
    scrollTo(0, 0)
    n++
  }
  say('ok', n, 'screens END')
})()
