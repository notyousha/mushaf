/**
 * The Haramain's daily prayers from the Presidency of Religious Affairs' own platform. Their list is 5 MB, newest first, and
 * has no CORS header: scripts/prayers.mjs copies all of it now and then, and the Worker's /prayers reads its top at once.
 */
export const SITE = 'https://haramain.prh.gov.sa'
/** Where scripts/prayers.mjs leaves its months. */
const KEPT = 'https://notyousha.github.io/mushaf-preview/prayers/'
const PRAYERS = { 'صلاة الفجر': 'fajr', 'صلاة المغرب': 'maghrib', 'صلاة العشاء': 'isha', 'صلاة الجمعة': 'jumuah' }
const PLACES = { 'المسجد الحرام': 'makkah', 'المسجد النبوي': 'madinah' }
const MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة']
/** Everyone in the list on 28 Dec 2026: his id in data/haramain.json, and his name. Someone new goes by his Arabic name until he is added. */
const IMAMS = {
  'ياسر بن راشد الدوسري': ['dosari', 'Yasser Al-Dosari'],
  'بندر بن عبدالعزيز بليلة': ['baleelah', 'Bandar Baleelah'],
  'ماهر بن حمد المعيقلي': ['muaiqly', 'Maher Al-Muaiqly'],
  'عبدالله بن عواد الجهني': ['juhany', 'Abdullah Al-Juhany'],
  'فيصل بن جميل غزاوي': ['ghazzawi', 'Faisal Ghazzawi'],
  'عبدالرحمن بن عبدالعزيز السديس': ['sudais', 'Abdurrahman As-Sudais'],
  'عبدالله بن عبدالرحمن البعيجان': ['buayjan', 'Abdullah Al-Buayjan'],
  'عبدالمحسن بن محمد القاسم': ['qasim', 'Abdul Muhsin Al-Qasim'],
  'صالح بن عبدالله بن حميد': ['binhumaid', 'Saleh bin Humaid'],
  'علي بن عبدالرحمن الحذيفي': ['hudhaify', 'Ali Al-Hudhaify'],
  'عبدالبارئ بن عواض الثبيتي': ['thubaity', 'Abdul Bari Ath-Thubaiti'],
  'خالد بن سليمان المهنا': ['muhanna', 'Khalid Al-Muhanna'],
  'الوليد بن خالد الشمسان': ['shamsaan', 'Al-Walid Ash-Shamsan'],
  'بدر بن محمد التركي': ['turki', 'Badr Al-Turki'],
  'صلاح بن محمد البدير': ['budair', 'Salah Al-Budair'],
  'حسين بن عبدالعزيز آل الشيخ': ['alalsheikh', 'Hussain Al ash-Sheikh'],
  'أحمد بن علي الحذيفي': ['hudhaify-ahmad', 'Ahmad Al-Hudhaify'],
  'عبدالله بن عبد المحسن القرافي': ['quraafi', 'Abdullah Al-Qarafi'],
  'محمد بن أحمد برهجي': ['barhaji', 'Muhammad Barhaji'],
  'صالح بن عواد بن صالح المغامسي': ['maghamsi', 'Saleh Al-Maghamsi'],
  'أسامة بن عبدالله خياط': ['khayyat-usama', 'Usama Khayyat'],
}
const plain = (s) => (s ?? '').replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/\s+/g, ' ').trim()

const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' })
/** "١٩ رجب ١٤٤٨ هـ" to "2026-12-28", in the Umm al-Qura calendar; null if it is no date. */
export function gregorian(text) {
  const m = /^(\d+) (.+) (\d{4})/.exec(plain(text))
  const month = m ? MONTHS.indexOf(m[2].replace('الثاني', 'الآخر')) + 1 : 0
  if (!month) return null
  // A close guess, then the days about it.
  const near = Date.UTC(622, 6, 19) + Math.floor((m[3] - 1) * 354.36707 + (month - 1) * 29.530589 + Number(m[1]) - 1) * 864e5
  for (let i = -4; i <= 4; i++) {
    const at = new Date(near + i * 864e5)
    if (hijri.format(at).startsWith(`${month}/${Number(m[1])}/${m[3]}`)) return at.toISOString().slice(0, 10)
  }
  return null
}

/** Their items as { "2026-12": { "2026-12-28": [...] } }, and how many could not be read. */
export function byMonth(items) {
  const months = {}
  let left = 0
  for (const x of items) {
    const date = gregorian(x.date)
    const prayer = PRAYERS[plain(x.title)]
    const place = PLACES[plain(x.place)]
    const ar = plain(x.scholars?.[0]?.name).replace(/^(?:(?:معالي|فضيلة|الشيخ|الأستاذ|الدكتور) )+/, '')
    if (!date || !prayer || !place || !ar || !/^\/media\/[\w\-./%]+\.mp4$/.test(x.videoUrl ?? '')) {
      left++
      continue
    }
    const photo = x.scholars[0].avatar
    const day = ((months[date.slice(0, 7)] ??= {})[date] ??= [])
    day.push({ id: String(x.id), date, place, prayer, im: IMAMS[ar]?.[0] ?? null, imam: IMAMS[ar]?.[1] ?? ar, ar, photo: /^\/sheikhs\/[\w\-./]+(\?v=\d+)?$/.test(photo ?? '') ? SITE + photo : null, url: SITE + x.videoUrl })
  }
  const order = ['isha', 'maghrib', 'jumuah', 'fajr']
  for (const m of Object.values(months)) for (const d of Object.values(m)) d.sort((a, b) => order.indexOf(a.prayer) - order.indexOf(b.prayer) || a.id - b.id)
  return { months, left }
}

const ask = async (path) => {
  const r = await fetch(SITE + path, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(60e3) })
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`)
  return r
}
export const get = async (path) => (await ask(path)).text()

/** Where the list is: its name changes with every edition, and the page's own scripts say which. */
export async function edition(get) {
  const scripts = [...new Set((await get('/ar/tilawat/category/4')).match(/\/assets\/[\w-]+\.js/g))].sort((a, b) => b.includes('sections') - a.includes('sections'))
  for (const s of scripts.slice(0, 40)) {
    const list = /\/assets\/prayers_live-\w+\.json/.exec(await get(s))?.[0]
    if (list) return list
  }
  throw new Error('their page no longer names its list of prayers')
}

/** What goes up on the Presidency's two channels is on their server within hours, though their list can stand still for days. */
const CHANNELS = ['Emam_moathen', 'Haramayn']
/** The second channel does not say which mosque: only the Prophet's Mosque's own imams are taken from it. */
const MADINAH = new Set(['buayjan', 'qasim', 'hudhaify', 'thubaity', 'muhanna', 'budair', 'alalsheikh', 'hudhaify-ahmad', 'quraafi', 'barhaji', 'maghamsi'])
const letters = (s) => plain(s).replace(/[أإآ]/g, 'ا').replace(/[ئى]/g, 'ي').replace(/[\u064b-\u0652\u0640\u200e\u200f]/g, '').replace(/عبد ال/g, 'عبدال')
/** "بندر بليلة" among the full names: the first name the same and the rest in it, and no one else's. */
const whose = (short) => {
  const [first, ...rest] = letters(short).split(' ')
  const hits = Object.keys(IMAMS).filter((full) => {
    const [f, ...r] = letters(full).split(' ')
    return f === first && rest.length > 0 && rest.every((w) => r.includes(w))
  })
  return hits.length === 1 ? hits[0] : null
}

/** A video's title as a prayer or a Friday khutbah (prayer: 'khutbah'); null if it is neither, or its day, place or imam is not clear. */
export function fromTitle(video, title) {
  const t = plain(title)
  const prayer = t.includes('خطبة الجمعة') ? 'khutbah' : Object.entries(PRAYERS).find(([ar]) => t.includes(ar))?.[1]
  const day = new RegExp(`(\\d{1,2}) (${MONTHS.join('|')}|ربيع الثاني|جمادى الثانية) ?(1[45]\\d\\d)`).exec(t)
  const date = day && gregorian(`${day[1]} ${day[2]} ${day[3]}`)
  const said = /الشيخ (?:(?:أ\.?\s?د|د)\s?\. ?)?([^\d\-.|#]+)/.exec(t.replace('للشيخ', 'الشيخ').replace('لمعالي', 'معالي'))?.[1].trim()
  const ar = said && whose(said)
  if (!prayer || !date || !ar) return null
  const [im, imam] = IMAMS[ar]
  const place = t.includes('الحرم المكي') ? 'makkah' : /(?:الحرم|المسجد) النبوي/.test(t) || MADINAH.has(im) ? 'madinah' : null
  return place && { ...(prayer === 'khutbah' && { hijri: `${day[1]} ${day[2]} ${day[3]}` }), id: `yt-${video}`, date, place, prayer, im, imam, ar, photo: null, url: `${SITE}/media/uploads/prh/yt/${video}.mp4` }
}

/** The channels' newest videos, read from their pages; a channel that does not answer gives none. */
export async function onChannels() {
  const pages = await Promise.all(
    CHANNELS.map((c) =>
      fetch(`https://www.youtube.com/@${c}/videos`, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ar', Cookie: 'SOCS=CAI' }, signal: AbortSignal.timeout(20e3) })
        .then((r) => (r.ok ? r.text() : ''))
        .catch(() => ''),
    ),
  )
  return pages.flatMap((text) => text.split('"lockupMetadataViewModel":{"title":{"content":').slice(1).map((part) => {
    const title = /^"(?:[^"\\]|\\.)*"/.exec(part)?.[0]
    const video = /"contentId":"([\w-]{11})"/.exec(part)?.[1]
    return title && video ? fromTitle(video, JSON.parse(title)) : null
  })).filter(Boolean)
}

/** Is the recording on the Presidency's own server? */
export const isThere = (url) =>
  fetch(url, { headers: { Range: 'bytes=0-1', 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15e3) })
    .then((r) => (void r.body?.cancel(), r.status === 206 && /^video\//.test(r.headers.get('content-type') ?? '')))
    .catch(() => false)

const ORDER = ['isha', 'maghrib', 'jumuah', 'fajr']
/** `days` with what the channels have and it lacks. `ask` says whether a file is there; the newest are asked for first, 30 at most. */
export async function fillIn(days, found, there = isThere) {
  const has = (x) => days[x.date]?.some((y) => y.place === x.place && y.prayer === x.prayer)
  const want = new Map()
  for (const x of found) if (x.prayer !== 'khutbah' && !has(x) && !want.has(x.url)) want.set(x.url, x)
  const first = [...want.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)
  const on = await Promise.all(first.map((x) => there(x.url)))
  const faces = new Map(Object.values(days).flat().filter((x) => x.im && x.photo).map((x) => [x.im, x.photo]))
  first.forEach((x, i) => {
    if (!on[i] || has(x)) return
    const day = (days[x.date] ??= [])
    day.push({ ...x, photo: faces.get(x.im) ?? null })
    day.sort((a, b) => ORDER.indexOf(a.prayer) - ORDER.indexOf(b.prayer) || a.place.localeCompare(b.place))
  })
  return days
}

/** The whole items in the first part of the list's text. */
export function itemsIn(text) {
  const from = text.indexOf('"items":[')
  const to = text.lastIndexOf('},{"id":"')
  if (from < 0 || to < from) throw new Error('their list of prayers is not as it was')
  return JSON.parse(`${text.slice(from + 8, to)}}]`)
}

/** About the last fortnight, by day; the oldest may be cut short, so it is left out. */
export async function recentDays() {
  const r = await ask(await edition(get))
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
  let text = ''
  while (text.length < 48e3) {
    const { done, value } = await reader.read()
    if (done) break
    text += value
  }
  void reader.cancel().catch(() => {})
  const items = itemsIn(text)
  const { months, left } = byMonth(items)
  const days = Object.assign({}, ...Object.values(months))
  const dates = Object.keys(days).sort()
  if (left > items.length / 10 || dates.length < 3) throw new Error(`${left} of ${items.length} prayers could not be read`)
  delete days[dates[0]]
  // The days already filled in by scripts/prayers.mjs, so that only the newest files are asked for here.
  const last = dates.at(-1)
  const kept = await Promise.all([...new Set([last, new Date().toISOString()].map((d) => d.slice(0, 7)))].map((m) => fetch(`${KEPT}${m}.json`).then((k) => (k.ok ? k.json() : {})).catch(() => ({}))))
  for (const [d, x] of kept.flatMap(Object.entries)) if (d > last && !days[d]) days[d] = x
  return fillIn(days, await onChannels())
}
