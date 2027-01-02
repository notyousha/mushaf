// Brings the app in the simulator to one screen for the store, as a hand would, and says when it stands there (serve.py's log).
// WHAT, LANG and THEME come before it (store.sh).
;(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s)
  const say = (t) => fetch('/log', { method: 'POST', body: t })
  const until = async (f, s = 60) => { for (let i = 0; i < s * 5; i++) { const x = f(); if (x) return x; await wait(200) } throw new Error('never came: ' + f) }
  const go = async (h, ms) => { location.hash = '#/2' + h; await wait(ms) }
  const set = (k, v) => localStorage.setItem('mushaf-preview:' + k, v)
  const speech = async (id, w, mode) => {
    set('khutbah-mode', mode)
    await go('/khutbah/' + id, 1500)
    ;(await until(() => $(`[data-i="${w}"]`))).click()
    await until(() => Number($('.kh-words .at')?.dataset.i) > w)
    await wait(1500)
    // Held at this word while the pictures are taken: a Duo is opened and turned meanwhile, and he would speak on.
    const v = $('.kh-face video'), at = v.currentTime
    v.playbackRate = 0
    setInterval(() => { if (Math.abs(v.currentTime - at) > 0.3) v.currentTime = at }, 400)
    const near = () => { const box = $('.kh-text'), e = $('.kh-words .at'); if (!box || !e) return; const r = e.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 30 || r.bottom > b.top + b.height * 0.6) box.scrollTop += r.top - b.top - b.height * 0.24 }
    near(); setInterval(near, 500)
    await wait(1200)
  }
  const SCREENS = {
    home: async () => { await go('', 4000); document.querySelectorAll('.ab-sw button')[0].click(); await wait(12000) },
    madinah: async () => { await go('', 4000); document.querySelectorAll('.ab-sw button')[1].click(); await wait(12000) },
    day: async () => { await SCREENS.home(); const h = document.querySelector('.nh-day h2'); for (let e = h.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) || e === document.scrollingElement) { e.scrollTop += h.getBoundingClientRect().top - innerHeight * (innerWidth > 700 ? 0.085 : 0.064); break }; await wait(5000) },
    khutbah: () => speech('23166', 107, 'words'),
    'khutbah-said': () => speech('23166', 107, 'sentences'),
    'khutbah-arabic': () => speech('23166', 107, 'arabic'),
    'dua-arabic': () => speech('132339', 65, 'arabic'),
    khutbahs: () => go('/khutbah', 7000),
    dua: () => speech('132339', 65, 'words'),
    'dua-said': () => speech('132339', 65, 'sentences'),
    duas: () => go('/duas', 7000),
    fath: () => go('/fath/67', 6000),
    who: async () => {
      await go('/who', 3000)
      const d = new DataTransfer(); d.items.add(new File([await (await fetch('/who.mp3')).blob()], 'who.mp3', { type: 'audio/mpeg' }))
      const i = $('.wh-file input'); i.files = d.files; i.dispatchEvent(new Event('change', { bubbles: true }))
      await until(() => $('.wh-one'), 120); await wait(2500)
    },
    translation: async () => { await go('/mushaf/562', 8000); document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0 && e.scrollHeight > e.clientHeight) e.scrollTop = 0 }); await wait(1500) },
    words: () => go('/mushaf/562', 8000),
    page: () => go('/mushaf/106', 8000),
    'page-dark': () => go('/mushaf/293', 8000),
    archive: () => go('/library/makkah', 7000),
    player: async () => {
      await go('/reciter/dosari', 3000)
      ;(await until(() => document.querySelectorAll('.sh-surah')[66])).click()
      await go('/player', 1000)
      await until(() => $('.pl-ayah .cur .on, .pl-ayah .cur [data-w]')); await wait(18000)
    },
  }
  try {
    for (const k of ['v2-welcome', 'v2-hifz-beta-seen', 'v2-player-meaning']) set(k, '1')
    set('v2-lang', LANG)
    set('v2-reader', JSON.stringify({ view: { translation: 'translation', words: 'words' }[WHAT] ?? 'page', v: 2, glossLang: 'en' }))
    if (WHAT === 'set') return say('DONE set')
    await SCREENS[WHAT]()
    await say(`DONE ${WHAT} ${innerWidth}x${innerHeight}@${devicePixelRatio} ${document.documentElement.dataset.v2Lang ?? document.documentElement.lang} ${$('.wh-one')?.innerText.replace(/\s+/g, ' ') ?? ''}`)
  } catch (e) { await say(`MISS ${WHAT} ${e}`) }
})()
