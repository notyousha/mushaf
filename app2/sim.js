// Runs inside the real iPhone app in Apple's simulator. PHASE 'seed' writes an example reader's data; 'go' walks the screens.
// Every "SHOT name" it says is photographed by sim.sh.
;(async () => {
  const say = (...x) => webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'say', payload: ['ig', ...x].join(' ') }))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const [theme, set] = G.split('-'), at = Date.now(), DAY = 864e5
  const day = (n) => new Date(at - n * DAY).toISOString().slice(0, 10)
  if (PHASE === 'seed') {
    const hue = { rose: 'rose', violet: 'violet' }[set], prefs = {
      'v2-lang': 'en', 'v2-welcome': '1', 'v2-hifz-beta-seen': '1', 'v2-theme': theme, 'v2-last-read': '293', 'v2-last-ayah': JSON.stringify('18:10'),
      'v2-days': JSON.stringify([1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 19, 20, 21, 23, 24].map(day)),
      'v2-history': JSON.stringify({ open: [{ r: 'dosari', s: 67, t: 300, d: 392, at }, { r: 'dosari', s: 36, t: 300, d: 1000, at }], log: [{ r: 'dosari', s: 108, at }, { r: 'dosari', s: 55, at }, { r: 'dosari', s: 1, at }], by: { dosari: [1, 55, 108, 112, 113, 114] } }),
      'v2-recent-played': '["dosari"]',
      'v2-mistakes': JSON.stringify({ '2:255': { page: 42, slips: [{ at: at - 3 * DAY, w: [6], v: [] }, { at: at - 4e6, w: [12], v: [] }], right: [at - 3e6], fixed: [] }, '2:256': { page: 42, slips: [{ at: at - 2 * DAY, w: [4], v: [] }], right: [], fixed: [] } }),
      ...(hue ? { 'v2-glass-hue': hue, 'v2-paper': theme === 'dark' ? 'black' : 'rose', 'v2-reader': JSON.stringify({ match: true }) } : {}),
      ...(set === 'taj' ? { 'v2-script': 'tajweed' } : {}),
      ...(set === 'words' ? { 'v2-reader': JSON.stringify({ view: 'words', meaning: '' }) } : {}),
    }
    for (const [k, v] of Object.entries(prefs)) localStorage.setItem('mushaf-preview:' + k, v)
    await wait(800); say('SEEDED'); return
  }
  const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)]
  const go = async (h, ms) => { location.hash = h; await wait(ms) }
  const until = async (q, ms = 15000) => { for (let i = 0; i < ms / 200 && !(typeof q === 'function' ? q() : $(q)); i++) await wait(200) }
  const text = (s, q = 'button, a') => $$(q).find((e) => e.textContent.trim() === s && e.getClientRects().length)
  const tap = async (e, ms = 1500) => { if (!e) throw Error('nothing to tap'); e.click(); await wait(ms) }
  let k = 0
  const shot = async (n) => { say('SHOT', G + '-' + n); await wait(14000) }
  const part = async (n, f) => { try { await f() } catch (e) { say('MISS', G + '-' + n, String(e).slice(0, 160)); await shot('x-' + n) } }
  const scrub = async (x, ms) => { const r = $('.pl-scrub input'); if (!r) throw Error('no scrub'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, String(Number(r.max) * x)); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); r.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await wait(ms) }
  const S = {
    home: async () => {
      await part('makkah', async () => { await go('#/2', 6000); await tap(text('Makkah'), 5000); scrollTo(0, 0); await wait(500); await shot('makkah') })
      await part('madinah', async () => { await tap(text('Madinah'), 6000); await shot('madinah') })
      await part('surah', async () => { await tap(text('Makkah'), 4000); $('.sb-box').scrollIntoView({ block: 'center' }); await wait(1500); await shot('surah'); await tap(text('Juz'), 1500); await shot('juz') })
      await part('daily', async () => { $('.nh-daily').scrollIntoView(); await wait(2500); await shot('daily') })
      await part('me', async () => { await go('#/2/me', 3500); scrollTo(0, 0); await shot('me') })
      await part('mistakes', async () => { await go('#/2/mistakes', 4000); await shot('mistakes') })
      await part('settings', async () => { await go('#/2/settings', 3000); await shot('settings'); const h = $$('h2, h3, legend, .st-h, small, b, span').find((e) => /offline/i.test(e.textContent) && e.textContent.length < 40); h.scrollIntoView({ block: 'start' }); scrollBy(0, -150); await wait(1200); await shot('offline') })
    },
    listen: async () => {
      await part('flowers', async () => { await go('#/2/library/studio', 6000); await until('.fl-list .sh-mark'); await wait(2500); scrollTo(0, 0); await shot('flowers'); $('.fl-list').scrollIntoView(); scrollBy(0, -150); await wait(2000); await shot('flowerlist') })
      await part('reciters', async () => { scrollTo(0, 0); await tap($('.fl-voice') ?? text('Reciters'), 3500); await shot('reciters') })
      await part('reciter', async () => { await go('#/2/reciter/dosari', 5000); await shot('reciter') })
      await part('years', async () => { await go('#/2/library/makkah', 5000); await shot('years'); $('.ya-marks').focus(); $('.ya-marks').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })); await wait(3500); await shot('oldest'); await go('#/2/library/madinah', 5000); await shot('yearsmd') })
      await part('y1414', async () => { await go('#/2/ramadan/makkah/1414', 6000); await shot('y1414') })
      await part('search', async () => { await go('#/2/search', 3500); await shot('search') })
    },
    player: async () => {
      const surah = async (from, s) => { await go(from, 5000); await until('.sh-surah'); await tap($$('.sh-surah')[s - 1], 1500); await go('#/2/player', 9000) }
      await part('mulk', async () => { await surah('#/2/reciter/dosari', 67); await scrub(.62, 7000); await shot('mulk') })
      await part('kahf', async () => { await surah('#/2/reciter/dosari', 18); await scrub(.4, 7000); await shot('kahf') })
      await part('rahman', async () => { await surah('#/2/ramadan/makkah/1414', 55); await scrub(.05, 8000); await shot('rahman') })
      await part('madinah', async () => { await surah('#/2/ramadan/madinah/1447', 50); await wait(5000); await shot('mdplayer') })
    },
    khutbah: async () => {
      await part('list', async () => { await go('#/2/khutbah', 6000); await shot('khutbahs') })
      await part('duas', async () => { await go('#/2/duas', 6000); await shot('duas') })
      await part('khutbah', async () => {
        await go('#/2/khutbah/136228', 8000); await shot('khutbah')
        await tap($$('.kh-foot button').find((b) => /play/i.test(b.getAttribute('aria-label') ?? '')), 30000); await shot('khutbah-words'); await wait(4000); await shot('khutbah-words2')
        await tap(text('Sentences'), 6000); await shot('khutbah-sent'); await wait(5000); await shot('khutbah-sent2')
        await tap($('.kh-aa'), 1500); await shot('khutbah-aa'); await tap(text('اردو') ?? text('Urdu'), 1500); await tap($('.kh-shut'), 6000); await shot('khutbah-urdu')
      })
      await part('fath', async () => { await go('#/2/fath/67', 4000); await shot('fath') })
      await part('who', async () => { await go('#/2/who', 4000); await shot('who') })
      await part('ayah', async () => { await go('#/2/ayah/2/255', 7000); await tap($('.oa-foot .rd-main'), 9000); await shot('ayah') })
      await part('exam', async () => { await go('#/2/challenge', 4000); await shot('examstart'); await tap($('.ex .rd-main'), 3000); await shot('exam') })
    },
    read: async () => {
      await part('page', async () => { await go('#/2/mushaf/293', 9000); await shot('page'); await go('#/2/mushaf/604', 7000); await shot('604') })
      await part('hifz', async () => { await go('#/2/hifz/604', 7000); await shot('hifz') })
    },
    taj: async () => part('taj', async () => { await go('#/2/mushaf/604', 9000); await shot('604') }),
    words: async () => part('words', async () => { await go('#/2/mushaf/562', 9000); await shot('562') }),
    rose: async () => part('card', async () => { await go('#/2/mushaf/604', 8000); await tap($('[aria-label="Reading settings"]'), 1500); await shot('settings'); await tap($('.rc-theme:not([style])'), 2000); await shot('card') }),
  }
  S.violet = S.rose
  S.ayah2 = async () => part('ayah', async () => { await go('#/2/ayah/55/13', 7000); await tap($('.oa-foot .rd-main'), 3000); await shot('ayah') })
  S.home2 = async () => {
    await part('makkah', async () => { await go('#/2', 6000); await tap(text('Makkah'), 5000); scrollTo(0, 0); await wait(500); await shot('makkah') })
    await part('madinah', async () => { await tap(text('Madinah'), 6000); await shot('madinah') })
    await part('mistakes', async () => { await go('#/2/mistakes', 4000); await shot('mistakes') })
  }
  await wait(1500)
  await S[set]()
  say('END')
})()
