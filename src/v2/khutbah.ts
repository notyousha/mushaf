import { foldArabic } from '../catalog/search'
import { imamPhoto } from './haramain'

/**
 * Every khutbah of the Haramain that the Presidency of Religious Affairs publishes, as scripts/khutbah/list.py keeps it.
 * Sound, video and faces come from their site; the words with their meaning, for those that have them, from public/khutbah.
 */
export const KHUTBAH_SITE = 'https://haramain.prh.gov.sa'
export const site = (path: string) => KHUTBAH_SITE + encodeURI(decodeURI(path))
export type Name = { n: string; e: string; p?: string }
/** `en`: its English title, only where its words are there to read. `far`: those words are on our server, not in the app. */
export type Khutbah = { id: string; title: string; en: string; date: string; place: 0 | 1; kind: number; who: number[]; about: number[]; sound: string; video: string; secs: number; far?: true }
/** `sounds`: the Presidency's interpreters, "146605-ur" to the second where the khutbah begins after the adhan (0: not known). */
export type Khutbahs = { sheikhs: Name[]; topics: Name[]; items: Khutbah[]; sounds: Record<string, number> }
/** The interpreters offered: the owner's two languages for now (29 Dec 2026). */
export const TONGUES = ['ur', 'en'] as const
export type Tongue = (typeof TONGUES)[number]
export const tonguesOf = (all: Khutbahs, k: Khutbah) => TONGUES.filter((l) => `${k.id}-${l}` in all.sounds)
/** Arabic, English, Urdu; or for a word of the Quran, only which one it is ("30:36:1"). */
export type Word = [string, string, string, string?]
export type Para = { w: Word[]; s: [number, string, string][]; t: (number | null)[] }
/** `ai`: the Arabic too was written down by a model. `from`: whose Arabic it is, where it is not the Presidency's. */
export type Text = { en: string; ai: boolean; from?: 'khutabaa'; p: Para[] }

export const KINDS = ['Friday', 'Eid', 'Prayer for rain', 'Eclipse', 'Qunut', 'Khatm']
/** The duas of Witr and of the khatm stand apart from the khutbahs, in a list of their own. */
export const isDua = (k: Khutbah) => k.kind >= 4
export const MOSQUES = ['Makkah', 'Madinah']
/** The khutbah's name in the language of the menus. Most have an Arabic title only: in English those go by their first topic, or their kind. The duas share two titles between them, so they go by who led. */
export function titleOf(k: Khutbah, all: Pick<Khutbahs, 'sheikhs' | 'topics'>, arabic: boolean): string {
  if (isDua(k) && k.who.length) return all.sheikhs[k.who[0]][arabic ? 'n' : 'e']
  if (arabic) return k.title
  return k.en || all.topics[k.about[0]]?.e || (k.kind === 2 || isDua(k) ? KINDS[k.kind] : `${KINDS[k.kind]} khutbah`)
}

const kept = new Map<string, Promise<unknown>>()
function load<T>(name: string, from = `${import.meta.env.BASE_URL}khutbah/`): Promise<T> {
  let p = kept.get(name) as Promise<T> | undefined
  if (!p) {
    p = fetch(`${from}${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`khutbah ${name}: ${r.status}`)
      return r.json() as Promise<T>
    })
    p.catch(() => kept.delete(name))
    kept.set(name, p)
  }
  return p
}
type Row = [string, string, string, 0 | 1, number, number[], number[], string, string, number, string?]
export const readList = (d: { sheikhs: Name[]; topics: Name[]; items: Row[]; sounds?: Record<string, number> }): Khutbahs => ({
  sounds: Object.fromEntries(Object.entries(d.sounds ?? {}).filter(([k, at]) => /^\d+-[a-z]{2}$/.test(k) && Number.isFinite(at) && at >= 0)),
  sheikhs: d.sheikhs,
  topics: d.topics,
  items: d.items.map(([id, title, date, place, kind, who, about, sound, video, secs, en]) => ({ id, title, date, place, kind: kind === 4 && title.includes('ختم') ? 5 : kind, who, about, sound, video, secs, en: en ?? '' })),
})
/** `texts`: khutbahs whose words were finished after the app was built, by their English titles. */
type List = Parameters<typeof readList>[0] & { texts?: Record<string, string> }
export const loadKhutbahs = () => load<List>('list').then(readList)

/** The newest khutbahs, read from the Presidency's site minutes ago by our own server: those the app was not built with. */
const SERVER = 'https://mauiza-khutbah.mushaftarteel.workers.dev'
export const interpreted = (k: Khutbah, l: Tongue) => `${SERVER}/sound/${k.id}-${l}.mp3`
export const loadNewest = () => fetch(`${SERVER}/khutbahs`).then((r) => (r.ok ? (r.json() as Promise<List>) : Promise.reject(new Error(String(r.status)))))
/** `all` with what is new in `feed` on top, whose sheikhs and topics are numbered in its own way. */
export function withNewest(all: Khutbahs, feed: List): Khutbahs {
  const have = new Set(all.items.map((k) => k.id))
  const sheikhs = [...all.sheikhs]
  const topics = [...all.topics]
  const join = (to: Name[], x: Name) => {
    const i = to.findIndex((y) => y.n === x.n)
    return i < 0 ? to.push({ ...x, e: x.e || x.n }) - 1 : i
  }
  const { items, sounds } = readList(feed)
  const fresh = items
    .filter((k) => /^\d+$/.test(k.id) && !have.has(k.id) && /^\/media\//.test(k.sound || k.video))
    .map((k) => ({ ...k, who: k.who.map((i) => join(sheikhs, feed.sheikhs[i])), about: k.about.map((i) => join(topics, feed.topics[i])) }))
  const texts = feed.texts ?? {}
  // The app's own copy comes first: it was read again before it was packed.
  const words = (k: Khutbah): Khutbah => (!k.en && Object.hasOwn(texts, k.id) && typeof texts[k.id] === 'string' && texts[k.id] ? { ...k, en: texts[k.id], far: true } : k)
  const now = fresh.length ? [...fresh, ...all.items] : all.items
  return { sheikhs, topics, items: Object.keys(texts).length ? now.map(words) : now, sounds }
}
export const loadText = (k: Khutbah) => load<Text>(k.id, k.far && `${SERVER}/text/`)

const MONTHS: Record<string, string> = {
  محرم: 'Muharram', صفر: 'Safar', 'ربيع الأول': 'Rabi al-Awwal', 'ربيع الآخر': 'Rabi al-Thani', 'ربيع الثاني': 'Rabi al-Thani', 'جمادى الأولى': 'Jumada al-Ula',
  'جمادى الآخرة': 'Jumada al-Akhirah', 'جمادى الثانية': 'Jumada al-Akhirah', رجب: 'Rajab', شعبان: 'Shaban', رمضان: 'Ramadan', شوال: 'Shawwal',
  'ذو القعدة': 'Dhul Qadah', 'ذي القعدة': 'Dhul Qadah', 'ذو الحجة': 'Dhul Hijjah', 'ذي الحجة': 'Dhul Hijjah',
}
const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
/** "١٦ رجب ١٤٤٨" as "16 Rajab 1448"; left as it is in Arabic menus. */
export function dateOf(date: string, arabic: boolean) {
  // Some old duas have only their month and year.
  const m = /^([٠-٩]+ )?(.+) ([٠-٩]+)$/.exec(date)
  return arabic || !m ? date : `${latin(m[1] ?? '')}${MONTHS[m[2]] ?? m[2]} ${latin(m[3])}`
}

/** "رجب ١٤٤٨" of "١٦ رجب ١٤٤٨". */
export const monthOf = (date: string) => date.replace(/^[٠-٩]+ /, '')
/** "1448", or nothing. */
export const yearOf = (date: string) => latin(/[٠-٩]+$/.exec(date)?.[0] ?? '')

/** What people type in English, and how the Arabic titles say it. */
const SAY: Record<string, string> = {
  patience: 'صبر', death: 'موت', parents: 'والدين', prayer: 'صلاة', salah: 'صلاة', fasting: 'صيام صوم', charity: 'صدقة إنفاق', zakat: 'زكاة', hajj: 'حج', umrah: 'عمرة', ramadan: 'رمضان',
  repentance: 'توبة', tawbah: 'توبة', forgiveness: 'مغفرة استغفار عفو', sins: 'ذنوب معاصي', tongue: 'لسان', backbiting: 'غيبة', gossip: 'نميمة', envy: 'حسد', anger: 'غضب', marriage: 'زواج نكاح',
  divorce: 'طلاق', children: 'أولاد أبناء', family: 'أسرة أسرية', women: 'مرأة نساء', youth: 'شباب', knowledge: 'علم', quran: 'قرآن', prophet: 'نبي رسول', sunnah: 'سنة', paradise: 'جنة', jannah: 'جنة',
  hell: 'نار جهنم', grave: 'قبر', hereafter: 'آخرة', judgement: 'قيامة', dua: 'دعاء', qunut: 'قنوت', khatm: 'ختم', dhikr: 'ذكر', gratitude: 'شكر', thankfulness: 'شكر', tawhid: 'توحيد', shirk: 'شرك', faith: 'إيمان', taqwa: 'تقوى',
  sincerity: 'إخلاص', trust: 'توكل أمانة', honesty: 'صدق', hope: 'رجاء أمل', fear: 'خوف خشية', love: 'محبة', joy: 'فرح', mercy: 'رحمة', justice: 'عدل', oppression: 'ظلم', wealth: 'مال', money: 'مال', riba: 'ربا',
  interest: 'ربا', health: 'صحة', illness: 'مرض', rain: 'مطر غيث استسقاء', eclipse: 'كسوف خسوف', eid: 'عيد', ashura: 'عاشوراء', palestine: 'فلسطين أقصى', aqsa: 'أقصى', neighbours: 'جار جيران', friends: 'صحبة صديق',
  brotherhood: 'أخوة', unity: 'وحدة اجتماع', manners: 'أخلاق آداب', character: 'أخلاق', modesty: 'حياء', pride: 'كبر', arrogance: 'كبر', humility: 'تواضع', time: 'وقت', happiness: 'سعادة', sadness: 'حزن', trials: 'فتن ابتلاء بلاء',
  safety: 'أمن', security: 'أمن', kindness: 'رفق إحسان', shaytan: 'شيطان', satan: 'شيطان', magic: 'سحر', drugs: 'مخدرات', alcohol: 'خمر', companions: 'صحابة', mosque: 'مسجد مساجد', travel: 'سفر', winter: 'شتاء', summer: 'صيف',
  water: 'ماء', hijrah: 'هجرة', heart: 'قلب', hearts: 'قلوب', provision: 'رزق', rizq: 'رزق', reflection: 'تفكر', testament: 'وصية', cooperation: 'تعاون',
}
/** Word by word: foldArabic drops spaces, and letters then met across two words. */
const folded = (s: string) => s.split(/\s+/).map(foldArabic).join(' ')
/** The feminine ending goes, so صلاة is found in صلاته too. */
const stem = (w: string) => foldArabic(w).replace(/ه$/, '')
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ')

/** Whether a khutbah answers all that was typed: words of its title, its topics, the sheikh, the mosque, the kind or the year, in Arabic or English. */
export function searcher(all: Khutbahs) {
  const hay = new Map<string, [string, string]>()
  const of = (k: Khutbah) => {
    let h = hay.get(k.id)
    if (!h) {
      const names = [...k.who.map((i) => all.sheikhs[i]), ...k.about.map((i) => all.topics[i])]
      h = [folded([k.title, k.date, ...names.map((x) => x.n)].join(' ')), ` ${plain([k.en, ...names.map((x) => x.e), MOSQUES[k.place], KINDS[k.kind], dateOf(k.date, false)].join(' '))}`]
      hay.set(k.id, h)
    }
    return h
  }
  return (query: string) => {
    const words = query.trim().split(/\s+/).filter(Boolean)
    const tests = words.flatMap((w) => {
      if (/[\u0600-\u06ff]/.test(w)) {
        const a = foldArabic(w)
        return a ? [(h: [string, string]) => h[0].includes(a)] : []
      }
      const e = plain(w).trim()
      if (!e) return []
      const say = e.length < 3 ? [] : Object.keys(SAY).filter((k) => k.startsWith(e) || (e.length > 4 && e.startsWith(k))).flatMap((k) => SAY[k].split(' ').map(stem))
      return [(h: [string, string]) => h[1].includes(` ${e}`) || say.some((a) => h[0].includes(a))]
    })
    return (k: Khutbah) => tests.every((is) => is(of(k)))
  }
}

/** His portrait as the Haramain pages have it, in the app and sharp: the Presidency's own, all there is for anyone new, is 192 px across. */
const FACES: Record<string, string> = {
  'Abdul Bari Ath-Thubaiti': 'thubaity', 'Usamah Khayyat': 'khayyat-usama', 'Saleh bin Humaid': 'binhumaid', 'Ali Al-Hudhaify': 'hudhaify', 'Ahmad Al-Hudhaify': 'hudhaify-ahmad',
  'Abdullah Al-Juhany': 'juhany', 'Khalid Al-Muhanna': 'muhanna', 'Abdul Rahman As-Sudais': 'sudais', 'Abdullah Al-Buayjan': 'buayjan', 'Faisal Ghazzawi': 'ghazzawi', 'Salah Al-Budair': 'budair',
  'Yasser Al-Dosari': 'dosari', 'Abdul Muhsin Al-Qasim': 'qasim', 'Bandar Baleelah': 'baleelah', 'Hussain Al Ash-Sheikh': 'alalsheikh', 'Maher Al-Muaiqly': 'muaiqly', 'Saleh Al-Maghamsi': 'maghamsi',
  'Muhammad Burhaji': 'barhaji', 'Al-Waleed Ash-Shamsan': 'shamsaan', 'Badr At-Turki': 'turki', 'Abdullah Al-Qarafi': 'quraafi',
}
export const faceOf = (s: { e: string; p?: string }, big = false) => (FACES[s.e] ? imamPhoto(FACES[s.e], big) : site(s.p!))
