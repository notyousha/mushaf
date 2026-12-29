/**
 * The Haramain's daily prayers from the Presidency of Religious Affairs' own platform, one small file a month for the
 * app (src/v2/salah.ts): their list is 5 MB and has no CORS header. Only the list is copied; the recordings play from them.
 *
 *   node scripts/prayers.mjs <folder>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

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

async function get(path) {
  const r = await fetch(SITE + path, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(60e3) })
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`)
  return r.text()
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2]
  // The list's name changes with every edition; the page's own scripts say which.
  const scripts = [...new Set((await get('/ar/tilawat/category/4')).match(/\/assets\/[\w-]+\.js/g))].sort((a, b) => b.includes('sections') - a.includes('sections'))
  let list
  for (const s of scripts) if ((list = /\/assets\/prayers_live-\w+\.json/.exec(await get(s))?.[0])) break
  if (!list) throw new Error('their page no longer names its list of prayers')
  const kept = `${out}/edition.txt`
  if (existsSync(kept) && readFileSync(kept, 'utf8') === list) {
    console.log('nothing new:', list)
    process.exit()
  }
  const { items } = JSON.parse(await get(list))
  const { months, left } = byMonth(items)
  // A list half read must not empty the app.
  if (items.length < 11000 || left > items.length * 0.02) throw new Error(`${left} of ${items.length} prayers could not be read`)
  mkdirSync(out, { recursive: true })
  for (const [m, days] of Object.entries(months)) writeFileSync(`${out}/${m}.json`, JSON.stringify(days))
  writeFileSync(kept, list)
  const dates = Object.values(months).flatMap(Object.keys).sort()
  console.log(`${items.length - left} prayers, ${left} not read, ${dates[0]} to ${dates.at(-1)}, ${Object.keys(months).length} months`)
}
