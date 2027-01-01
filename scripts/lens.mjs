// The glass lens on every switch and on the player's scrubber: at rest, held (a press keeps the glass open, so a still
// catches it), travelling and landed. Says whether the glass drew and whether the choice went through.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
export async function films(page, go, dir, name, say) {
  const clip = async (sel, what) => {
    const b = await page.locator(sel).first().boundingBox()
    const v = page.viewportSize()
    const x = Math.max(0, b.x - 24)
    const y = Math.max(0, b.y - 24)
    await page.screenshot({ path: `${dir}/${name}-${what}.png`, clip: { x, y, width: Math.min(b.width + 48, v.width - x), height: Math.min(b.height + 60, v.height - y) } })
  }
  const run = async (id, sel, to) => {
    try {
      const host = page.locator(sel).first()
      await host.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await wait(1500)
      await clip(sel, `${id}-rest`)
      const o = await host.locator(':scope > button, :scope > a').nth(to).boundingBox()
      await page.mouse.move(o.x + o.width / 2, o.y + o.height / 2)
      await page.mouse.down()
      await wait(900)
      const held = await host.evaluate((e) => 'glassMoving' in e.dataset)
      await clip(sel, `${id}-held`)
      await page.mouse.up()
      await wait(1800)
      await clip(sel, `${id}-done`)
      const done = await host.evaluate((e) => `${[...e.querySelectorAll(':scope > button, :scope > a')].findIndex((b) => b.classList.contains('on'))}, still moving ${'glassMoving' in e.dataset}`)
      const back = host.locator(':scope > button, :scope > a').nth(0)
      await back.click()
      await wait(140)
      await clip(sel, `${id}-travel`)
      say(name, id, `glass ${held}, chose ${done}`)
    } catch (e) {
      process.exitCode = 1
      say('failed', name, id, String(e).slice(0, 200))
    }
  }
  const hold = async (id, sel) => {
    try {
      const el = page.locator(sel).first()
      await el.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await wait(1500)
      await clip(sel, `${id}-rest`)
      const b = await el.boundingBox()
      await page.mouse.move(b.x + b.width * 0.42, b.y + b.height / 2)
      await page.mouse.down()
      await wait(900)
      await clip(sel, `${id}-held`)
      const on = await el.evaluate((e) => 'lens' in e.dataset)
      await page.mouse.up()
      await wait(1500)
      await clip(sel, `${id}-done`)
      say(name, id, `glass ${on}, after ${await el.evaluate((e) => 'lens' in e.dataset)}, ${await el.locator('input').getAttribute('aria-valuetext')}`)
    } catch (e) {
      process.exitCode = 1
      say('failed', name, id, String(e).slice(0, 200))
    }
  }
  await go('#/2/haramain/imams')
  await run('mosque', '.hr-toggle', 1)
  // Listen: the Mushaf beside Home opens the reader, where the bar goes away.
  await run('dock', '.sh-dock', 2)
  await wait(3500)
  await clip('.sh-dock', 'dock-paper')
  try {
    // Dragged from Mushaf to Home: the glass follows the pointer, and letting go opens the tab.
    const at = async (i) => { const b = await page.locator('.dock-tab').nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
    const [a, b] = [await at(1), await at(0)]
    await page.mouse.move(...a)
    await page.mouse.down()
    for (let i = 1; i <= 12; i++) await page.mouse.move(a[0] + ((b[0] - a[0]) * i) / 16, a[1]), await wait(16)
    await wait(300)
    await clip('.sh-dock', 'dock-dragged')
    await page.mouse.move(...b)
    await page.mouse.up()
    await wait(2500)
    await clip('.sh-dock', 'dock-dropped')
    const box = await page.locator('.sh-dock').boundingBox()
    say(name, 'dock drag', `opened ${await page.locator('.dock-tab.on').innerText()} ${await page.evaluate(() => location.hash)}, bar ${Math.round(box.y)}-${Math.round(box.y + box.height)} of ${page.viewportSize().height}`)
  } catch (e) {
    process.exitCode = 1
    say('failed', name, 'dock drag', String(e).slice(0, 200))
  }
  await go('#/2/library/makkah')
  await run('listen', '.fd-seg', 1)
  await go('#/2/settings/look')
  await run('setting', '.sh-seg2', 1)
  await go('#/2/settings/reading')
  await hold('size', '.gr')
  await go('#/2/mushaf/6')
  await page.locator('.rd-where').click()
  await wait(600)
  await page.getByRole('button', { name: 'Search the list, or open a bookmark' }).click()
  await wait(500)
  await run('goto', '.gt-tabs', 1)
  await go('#/2/ramadan/makkah/1440')
  await page.locator('.fd-go').click()
  await wait(1500)
  await go('#/2/player')
  await hold('scrub', '.pl-scrub')
}
