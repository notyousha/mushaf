/**
 * The Haramain's daily prayers from the Presidency of Religious Affairs' own platform. Their list is 5 MB, newest first, and
 * has no CORS header: scripts/prayers.mjs copies all of it now and then, and the Worker's /prayers reads its top at once.
 */
export const SITE = 'https://haramain.prh.gov.sa'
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
  return days
}
