import { useSyncExternalStore } from 'react'
import { lsKey, lsPut } from '../storage/ns'
import { setSay } from './jsx'
import table from './words.json'

/**
 * The words of the 2.0 menus in the reader's language: the tab bar, Settings, the reading and reciting screens, Exam
 * and Home's own headings. The English is the key, so a phrase not in the table yet simply shows in English. The
 * layout turns round with it (html[dir]). Never Quran text: that comes from its sources.
 */
export type Lang2 = 'en' | 'ar' | 'ur' | 'fr' | 'hi'
/** French and Hindi have some words in the table and come back here when they are whole; whoever had one keeps the choice. */
export const LANGS2: { code: Lang2; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
  { code: 'ur', label: 'اردو' },
]
const KEY = lsKey('v2-lang')
const AT = { ar: 0, ur: 1, fr: 2, hi: 3 }
// The release of November kept its language under `lang`: whoever read in Arabic there goes on in Arabic.
let now: Lang2 = LANGS2.find((l) => l.code === (typeof localStorage === 'undefined' ? '' : (localStorage.getItem(KEY) ?? localStorage.getItem(lsKey('lang')))))?.code ?? 'en'
const subs = new Set<() => void>()
export function setLang(l: Lang2) {
  now = l
  lsPut(KEY, l)
  speak()
  subs.forEach((f) => f())
}
/** Shell remounts its screens on a change, so everything drawn with `t` follows. */
export const useLang = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => now,
  )

const WORDS = table as Record<string, string[]>
/** Surahs, reciters and mosques by their English names, in Arabic letters: known once the catalogue has loaded. */
const NAMES = new Map<string, string>()
export function addNames(pairs: Iterable<readonly [string, string]>) {
  for (const [en, ar] of pairs) if (en && ar) NAMES.set(en, ar)
}
/** One phrase as it stands on the screen; the spaces round it, which join it to a number or a name, are kept. */
function said(s: string): string {
  const k = s.trim()
  if (!k) return s
  const w = WORDS[k]?.[AT[now as Exclude<Lang2, 'en'>]] ?? (now === 'ar' || now === 'ur' ? NAMES.get(k) : undefined) ?? (now === 'ar' || now === 'ur' ? composed(k) : undefined)
  return w === undefined ? s : s.replace(k, () => w)
}

const WEEKDAYS: Record<string, string> = { Mon: 'الاثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس', Fri: 'الجمعة', Sat: 'السبت', Sun: 'الأحد' }
const HIJRI = 'محرم,صفر,ربيع الأول,ربيع الآخر,جمادى الأولى,جمادى الآخرة,رجب,شعبان,رمضان,شوال,ذو القعدة,ذو الحجة'.split(',')
/** As Intl spells them in English, in whichever form a browser has. */
const HIJRI_EN = [/^Muharram/, /^Safar/, /^Rabi.? (I|al-Awwal)$/, /^Rabi.? (II|al-Thani|ath-Thani)$/, /^Jumada (I|al-Ula)$/, /^Jumada (II|al-Akhirah?)$/, /^Rajab/, /^Sha.?ban/, /^Ramadan/, /^Shawwal/, /^Dhu.l-Qi/, /^Dhu.l-Hij/]
const UNITS: Record<string, string> = { KB: 'ك.ب', MB: 'م.ب', GB: 'غ.ب' }
/** A counted thing as Arabic counts it: one, two, three to ten, and from eleven on. */
const many = (n: string, one: string, two: string, few: string, more: string) => (+n === 1 ? one : +n === 2 ? two : +n % 100 >= 3 && +n % 100 <= 10 ? `${n} ${few}` : `${n} ${more}`)
/** Lines put together from names, dates and numbers, by their shape. What a group holds is said in its turn. */
const SHAPES: [RegExp, (...x: string[]) => string][] = [
  [/^· (.+)$/, (x) => (/[ء-ي]/.test(x) ? `· ${x}` : '')],
  [/^(.+) ·$/, (x) => (/[ء-ي]/.test(x) ? `${x} ·` : '')],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\w*day,? (\d+) (\w{3})\w*(?: (\d{4}))?$/, (d, n, m, y) => `${WEEKDAYS[d]} ${n} ${WORDS[m]?.[0] ?? m}${y ? ` ${y}` : ''}`],
  [/^(\d+) imams$/, (n) => many(n, 'إمام واحد', 'إمامان', 'أئمة', 'إمامًا')],
  [/^(\d+) imams led this Ramadan$/, (n) => many(n, 'إمام واحد', 'إمامان', 'أئمة', 'إمامًا')],
  [/^Ramadan in (.+)$/, (x) => `رمضان في ${x}`],
  [/^(.+) now$/, (x) => (/[ء-ي]/.test(x) ? `${x} الآن` : '')],
  [/^Watch (.+) live$/, (x) => `مشاهدة ${x} مباشرة`],
  [/^Scene: (.+)\. Show the next one$/, (x) => `المشهد: ${x}. اعرض التالي`],
  [/^(\d+) of 114 lit$/, (n) => `${n} من 114 مضاءة`],
  [/^(\d+) of 114 surahs$/, (n) => `${n} من 114 سورة`],
  [/^Playing (.+)$/, (x) => `يُتلى الآن: ${x}`],
  [/^Paused at (\S+)$/, (x) => `توقف عند ${x}`],
  [/^Continue (.+)$/, (x) => (/[ء-ي]/.test(x) ? `متابعة ${x}` : '')],
  [/^(\d+:\d+) left$/, (x) => `بقي ${x}`],
  [/^from (\d+:\d+)$/, (x) => `من ${x}`],
  [/^Juz (\d+), page (\d+)$/, (j, p) => `الجزء ${j}، الصفحة ${p}`],
  // A day in a longer line: "Wed, 23 Dec".
  [/^(\d+) (\w{3})$/, (n, m) => (/[ء-ي]/.test(m) ? `${n} ${m}` : '')],
  [/^(.+) \(also (.+)\)$/, (a, b) => (/[ء-ي]/.test(a) ? `${a} (${b})` : '')],
  [/^Play from ayah (\d+)$/, (n) => `تشغيل من الآية ${n}`],
  [/^Play (.+) next$/, (x) => `تشغيل ${x} بعد هذه`],
  [/^Move (.+) up$/, (x) => `نقل ${x} إلى أعلى`],
  [/^Take (.+) off the list$/, (x) => `إزالة ${x} من القائمة`],
  [/^Repeating ayah (\S+), (\d+) of (\d+)$/, (a, n, m) => `تكرار الآية ${a}، ${n} من ${m}`],
  [/^Repeating ayah (\d+)$/, (a) => `تكرار الآية ${a}`],
  [/^Repeating ayahs (\d+) to (\d+)$/, (a, b) => `تكرار الآيات من ${a} إلى ${b}`],
  [/^Playback speed, (.+)$/, (x) => `سرعة التشغيل: ${x}`],
  [/^Sleep timer: (.+)$/, (x) => `مؤقت النوم: ${x}`],
  [/^From ayah (\d+) where both recordings are timed, otherwise from the start\.$/, (n) => `من الآية ${n} إن كان التسجيلان موقَّتين، وإلا فمن البداية.`],
  [/^(.+), another voice$/, (x) => `${x}، بصوت آخر`],
  [/^Open the player: (.+)$/, (x) => `افتح المشغّل: ${x}`],
  [/^Surah (.+)$/, (x) => `سورة ${x}`],
  [/^Ayah (\d+)$/, (n) => `الآية ${n}`],
  [/^Juz (\d+)$/, (n) => `الجزء ${n}`],
  [/^Hizb (\d+)$/, (n) => `الحزب ${n}`],
  [/^(\S) of hizb (\d+)$/, (q, n) => `${q} الحزب ${n}`],
  [/^About (.+)$/, (x) => `نبذة عن ${x}`],
  [/^(\d+) recordings?$/, (n) => many(n, 'تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلًا')],
  [/^(\d+) studio recordings?$/, (n) => many(n, 'تسجيل استوديو واحد', 'تسجيلا استوديو', 'تسجيلات استوديو', 'تسجيل استوديو')],
  [/^(\d+) Ramadans? in the app$/, (n) => `${many(n, 'رمضان واحد', 'رمضانان', 'رمضانات', 'رمضانًا')} في التطبيق`],
  // A day of the month, not a count.
  [/^(\d+) Ramadan$/, (n) => (n === '1' ? 'رمضان واحد' : `${n} رمضان`)],
  [/^(\d+) Ramadans$/, (n) => many(n, 'رمضان واحد', 'رمضانان', 'رمضانات', 'رمضانًا')],
  [/^Start, (\d+) questions?$/, (n) => `ابدأ، ${many(n, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')}`],
  [/^Page (\d+)$/, (n) => `الصفحة ${n}`],
  [/^Note for page (\d+)$/, (n) => `ملاحظة على الصفحة ${n}`],
  [/^Note for (\d+:\d+)$/, (n) => `ملاحظة على الآية ${n}`],
  [/^Remove the bookmark on (\d+:\d+)$/, (n) => `إزالة العلامة من الآية ${n}`],
  [/^Remove the bookmark on page (\d+)$/, (n) => `إزالة الإشارة المرجعية من الصفحة ${n}`],
  [/^(\d+) of (\d+) pages today$/, (n, m) => `${n} من ${m} صفحات اليوم`],
  [/^(\d+) pages? recited$/, (n) => `تُليت ${many(n, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة')}`],
  [/^Khatm · juz (\d+) of 30$/, (n) => `الختمة · الجزء ${n} من 30`],
  [/^Night (\d+) of Ramadan$/, (n) => `الليلة ${n} من رمضان`],
  [/^Taraweeh from (.+)$/, (x) => `تراويح ${x}`],
  [/^Showing what was loaded earlier\. (.+)$/, (x) => `يُعرض ما حُمِّل سابقًا. ${x}`],
  [/^Today's prayers in (.+), Saudi time$/, (x) => `صلوات اليوم في ${x}، بتوقيت السعودية`],
  [/^Watch (.+)$/, (x) => `مشاهدة ${x}`],
  [/^Imam of (.+)$/, (x) => `إمام ${x}`],
  [/^Led the prayers at (.+)$/, (x) => `أمّ المصلين في ${x}`],
  [/^Led (\d+) of the (\d+) Ramadans on record in (.+)$/, (n, m, x) => `أمّ في ${n} من ${m} رمضانًا مسجَّلًا في ${x}`],
  [/^Live from (.+)$/, (x) => `مباشر من ${x}`],
  [/^Adhan of (.+)$/, (x) => `أذان ${x}`],
  [/^of (\d+)$/, (n) => `من ${n}`],
  [/^of (Fajr|Dhuhr|Asr|Maghrib|Isha|Jumu'ah)$/, (x) => x],
  [/^last (.+)$/, (x) => `آخرها ${x}`],
  [/^None from (\d+)\. The nearest is (\d+)$/, (a, b) => `لا شيء من ${a}. الأقرب ${b}`],
  [/^(\d+(?:\.\d+)?) (KB|MB|GB) in (\d+) surahs?$/, (n, u, m) => `${n} ${UNITS[u] ?? u} في ${many(m, 'سورة واحدة', 'سورتين', 'سور', 'سورة')}`],
  [/^(\d+(?:\.\d+)?) (KB|MB|GB)$/, (n, u) => `${n} ${UNITS[u] ?? u}`],
  [/^(\d+) prayers?$/, (n) => many(n, 'صلاة واحدة', 'صلاتان', 'صلوات', 'صلاة')],
  [/^(.+): (\d+ prayers?|none recorded|loading)$/, (x, y) => `${x}: ${y}`],
  [/^(\d+ \D+(?: \d+ AH)?) to (\d+ .+ AH)$/, (a, b) => `${a} إلى ${b}`],
  [/^(\d+ .+ \d{4}) AH$/, (x) => `${x} هـ`],
  [/^Prayer by Prayer, From (.+)$/, (x) => `صلاةً بصلاة، من ${x}`],
  [/^Ramadan (\d+)$/, (n) => `رمضان ${n}`],
  [/^Open Ramadan (\d+)$/, (n) => `افتح رمضان ${n}`],
  [/^(\d+) imams$/, (n) => (+n > 10 ? `${n} إمامًا` : `${n} أئمة`)],
  [/^(\d+) min$/, (n) => `${n} د`],
  [/^(\d+) h (\d+) min$/, (h, m) => `${h} س ${m} د`],
  [/^(\d+) of 114$/, (n) => `${n} من 114`],
  [/^(\d+) of 114 surahs$/, (n) => `${n} من 114 سورة`],
  [/^See all (\d+)$/, (n) => `عرض الكل (${n})`],
  [/^(Play|Pause) (.+)$/, (a, x) => `${a === 'Play' ? 'تشغيل' : 'إيقاف'} ${x}`],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/, (d) => WEEKDAYS[d]],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun),? (\d+) (\w{3})\w*$/, (d, n, m) => `${WEEKDAYS[d]} ${n} ${WORDS[m]?.[0] ?? m}`],
  [/^(\d+) (\w{3})\w* (\d{4})$/, (n, m, y) => (/[ء-ي]/.test(m) && +y > 1600 ? `${n} ${m} ${y}` : '')],
  [/^(\d+) (.+) (\d{4})$/, (n, m, y) => (HIJRI_EN.some((r) => r.test(m)) ? `${n} ${HIJRI[HIJRI_EN.findIndex((r) => r.test(m))]} ${y}` : '')],
  // A surah with its ayahs: "Al-Anbiyaa 16-40".
  [/^(.+) (\d+(?:-\d+)?)$/, (x, n) => (/[ء-ي]/.test(x) ? `${x} ${n}` : '')],
]
const WEEKDAYS_UR: Record<string, string> = { Mon: 'پیر', Tue: 'منگل', Wed: 'بدھ', Thu: 'جمعرات', Fri: 'جمعہ', Sat: 'ہفتہ', Sun: 'اتوار' }
const HIJRI_UR = 'محرم,صفر,ربیع الاول,ربیع الثانی,جمادی الاول,جمادی الثانی,رجب,شعبان,رمضان,شوال,ذوالقعدہ,ذوالحجہ'.split(',')
const UR = /[ء-ے]/
const some = (n: string, one: string, more: string) => `${n} ${+n === 1 ? one : more}`
/** The same lines in Urdu, which puts "of", "in" and "from" after the word, not before it. */
const SHAPES_UR: typeof SHAPES = [
  [/^· (.+)$/, (x) => (UR.test(x) ? `· ${x}` : '')],
  [/^(.+) ·$/, (x) => (UR.test(x) ? `${x} ·` : '')],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\w*day,? (\d+) (\w{3})\w*(?: (\d{4}))?$/, (d, n, m, y) => `${WEEKDAYS_UR[d]} ${n} ${WORDS[m]?.[1] ?? m}${y ? ` ${y}` : ''}`],
  [/^(\d+) imams(?: led this Ramadan)?$/, (n) => some(n, 'امام', 'ائمہ')],
  [/^Ramadan in (.+)$/, (x) => `${x} میں رمضان`],
  [/^(.+) now$/, (x) => (UR.test(x) ? `${x}، ابھی` : '')],
  [/^Watch (.+) live$/, (x) => `${x} براہ راست دیکھیں`],
  [/^Scene: (.+)\. Show the next one$/, (x) => `منظر: ${x}۔ اگلا دکھائیں`],
  [/^(\d+) of 114 lit$/, (n) => `114 میں سے ${n} روشن`],
  [/^(\d+) of 114 surahs$/, (n) => `114 میں سے ${n} سورتیں`],
  [/^(\d+) of 114$/, (n) => `114 میں سے ${n}`],
  [/^Playing (.+)$/, (x) => `چل رہا ہے: ${x}`],
  [/^Paused at (\S+)$/, (x) => `${x} پر رکا`],
  [/^Continue (.+)$/, (x) => (UR.test(x) ? `${x} جاری رکھیں` : '')],
  [/^(\d+:\d+) left$/, (x) => `${x} باقی`],
  [/^from (\d+:\d+)$/, (x) => `${x} سے`],
  [/^Juz (\d+), page (\d+)$/, (j, p) => `پارہ ${j}، صفحہ ${p}`],
  [/^(\d+) (\w{3})$/, (n, m) => (UR.test(m) ? `${n} ${m}` : '')],
  [/^(.+) \(also (.+)\)$/, (a, b) => (UR.test(a) ? `${a} (${b})` : '')],
  [/^Play from ayah (\d+)$/, (n) => `آیت ${n} سے چلائیں`],
  [/^Play (.+) next$/, (x) => `اس کے بعد ${x} چلائیں`],
  [/^Move (.+) up$/, (x) => `${x} کو اوپر کریں`],
  [/^Take (.+) off the list$/, (x) => `${x} کو فہرست سے ہٹائیں`],
  [/^Repeating ayah (\S+), (\d+) of (\d+)$/, (a, n, m) => `آیت ${a} دہرائی جا رہی ہے، ${m} میں سے ${n}`],
  [/^Repeating ayah (\d+)$/, (a) => `آیت ${a} دہرائی جا رہی ہے`],
  [/^Repeating ayahs (\d+) to (\d+)$/, (a, b) => `آیات ${a} تا ${b} دہرائی جا رہی ہیں`],
  [/^Playback speed, (.+)$/, (x) => `تلاوت کی رفتار: ${x}`],
  [/^Sleep timer: (.+)$/, (x) => `سونے کا ٹائمر: ${x}`],
  [/^From ayah (\d+) where both recordings are timed, otherwise from the start\.$/, (n) => `آیت ${n} سے، اگر دونوں ریکارڈنگ میں آیات کے اوقات موجود ہوں، ورنہ شروع سے۔`],
  [/^(.+), another voice$/, (x) => `${x}، دوسری آواز میں`],
  [/^Open the player: (.+)$/, (x) => `پلیئر کھولیں: ${x}`],
  [/^Surah (.+)$/, (x) => `سورۃ ${x}`],
  [/^Ayah (\d+)$/, (n) => `آیت ${n}`],
  [/^Juz (\d+)$/, (n) => `پارہ ${n}`],
  [/^Hizb (\d+)$/, (n) => `حزب ${n}`],
  [/^(\S) of hizb (\d+)$/, (q, n) => `${q} حزب ${n}`],
  [/^About (.+)$/, (x) => `${x} کا تعارف`],
  [/^(\d+) recordings?$/, (n) => `${n} ریکارڈنگ`],
  [/^(\d+) studio recordings?$/, (n) => `${n} اسٹوڈیو ریکارڈنگ`],
  [/^(\d+) Ramadans? in the app$/, (n) => `ایپ میں ${n} رمضان`],
  [/^(\d+) Ramadans?$/, (n) => `${n} رمضان`],
  [/^Start, (\d+) questions?$/, (n) => `شروع کریں، ${some(n, 'سوال', 'سوالات')}`],
  [/^Page (\d+)$/, (n) => `صفحہ ${n}`],
  [/^Note for page (\d+)$/, (n) => `صفحہ ${n} پر نوٹ`],
  [/^Note for (\d+:\d+)$/, (n) => `آیت ${n} پر نوٹ`],
  [/^Remove the bookmark on (\d+:\d+)$/, (n) => `آیت ${n} سے نشان ہٹائیں`],
  [/^Remove the bookmark on page (\d+)$/, (n) => `صفحہ ${n} سے نشان ہٹائیں`],
  [/^(\d+) of (\d+) pages today$/, (n, m) => `آج ${m} میں سے ${n} صفحات`],
  [/^(\d+) pages? recited$/, (n) => `${some(n, 'صفحہ پڑھا', 'صفحات پڑھے')}`],
  [/^Khatm · juz (\d+) of 30$/, (n) => `ختم · 30 میں سے پارہ ${n}`],
  [/^Night (\d+) of Ramadan$/, (n) => `رمضان کی رات ${n}`],
  [/^Taraweeh from (.+)$/, (x) => `${x} کی تراویح`],
  [/^Showing what was loaded earlier\. (.+)$/, (x) => `پہلے سے لوڈ شدہ مواد دکھایا جا رہا ہے۔ ${x}`],
  [/^Today's prayers in (.+), Saudi time$/, (x) => `${x} میں آج کی نمازیں، سعودی وقت`],
  [/^Watch (.+)$/, (x) => `${x} دیکھیں`],
  [/^Imams? of (.+)$/, (x) => `امام، ${x}`],
  [/^Led the prayers at (.+)$/, (x) => `${x} میں نمازیں پڑھائیں`],
  [/^Led (\d+) of the (\d+) Ramadans on record in (.+)$/, (n, m, x) => `${x} کے ${m} ریکارڈ شدہ رمضانوں میں سے ${n} میں امامت کی`],
  [/^Live from (.+)$/, (x) => `${x} سے براہ راست`],
  [/^Adhan of (.+)$/, (x) => `${x} کی اذان`],
  [/^of (\d+)$/, (n) => `از ${n}`],
  [/^of (Fajr|Dhuhr|Asr|Maghrib|Isha|Jumu'ah)$/, (x) => x],
  [/^last (.+)$/, (x) => `آخری ${x}`],
  [/^None from (\d+)\. The nearest is (\d+)$/, (a, b) => `${a} کا کچھ نہیں۔ قریب ترین ${b} ہے`],
  [/^(\d+(?:\.\d+)?) (KB|MB|GB) in (\d+) surahs?$/, (n, u, m) => `${some(m, 'سورت', 'سورتیں')}، ${n} ${u}`],
  [/^(\d+(?:\.\d+)?) (KB|MB|GB)$/, (n, u) => `${n} ${u}`],
  [/^(\d+) prayers?$/, (n) => some(n, 'نماز', 'نمازیں')],
  [/^(.+): (\d+ prayers?|none recorded|loading)$/, (x, y) => `${x}: ${y}`],
  [/^(\d+ \D+(?: \d+ AH)?) to (\d+ .+ AH)$/, (a, b) => `${a} تا ${b}`],
  [/^(\d+ .+ \d{4}) AH$/, (x) => `${x} ہجری`],
  [/^Prayer by Prayer, From (.+)$/, (x) => `نماز بہ نماز، ${x} سے`],
  [/^Ramadan (\d+)$/, (n) => `رمضان ${n}`],
  [/^Open Ramadan (\d+)$/, (n) => `رمضان ${n} کھولیں`],
  [/^(\d+) min$/, (n) => `${n} منٹ`],
  [/^(\d+) h (\d+) min$/, (h, m) => `${h} گھنٹے ${m} منٹ`],
  [/^See all (\d+)$/, (n) => `سب دیکھیں (${n})`],
  [/^(Play|Pause) (.+)$/, (a, x) => `${x} ${a === 'Play' ? 'چلائیں' : 'روکیں'}`],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/, (d) => WEEKDAYS_UR[d]],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun),? (\d+) (\w{3})\w*$/, (d, n, m) => `${WEEKDAYS_UR[d]} ${n} ${WORDS[m]?.[1] ?? m}`],
  [/^(\d+) (\w{3})\w* (\d{4})$/, (n, m, y) => (UR.test(m) && +y > 1600 ? `${n} ${m} ${y}` : '')],
  [/^(\d+) (.+) (\d{4})$/, (n, m, y) => (HIJRI_EN.some((r) => r.test(m)) ? `${n} ${HIJRI_UR[HIJRI_EN.findIndex((r) => r.test(m))]} ${y}` : '')],
  [/^(.+) (\d+(?:-\d+)?)$/, (x, n) => (UR.test(x) ? `${x} ${n}` : '')],
]
function composed(k: string): string | undefined {
  for (const [shape, put] of now === 'ur' ? SHAPES_UR : SHAPES) {
    const m = shape.exec(k)
    const out = m && put(...m.slice(1).map((x?: string) => (x === undefined ? (x as unknown as string) : /^\d+$/.test(x) || x === 'Play' || x === 'Pause' || WEEKDAYS[x] ? x : (WORDS[x]?.[now === 'ur' ? 1 : 0] ?? NAMES.get(x) ?? composed(x) ?? x))))
    if (out) return out
  }
  // Two or more imams of one night: all of them are known, or the line stays whole.
  const both = k.split(/, | and /)
  if (k.includes(' and ') && both.every((x) => NAMES.has(x))) {
    const names = both.map((x) => NAMES.get(x)!)
    return now === 'ur' ? `${names.slice(0, -1).join('، ')} اور ${names.at(-1)}` : names.join(' و')
  }
  const cut = / · |, | & /.exec(k)
  if (!cut) return undefined
  const [a, b] = [k.slice(0, cut.index), k.slice(cut.index + cut[0].length)]
  const [x, y] = [said(a), said(b)]
  // Half a sentence is worse than an English one.
  if (cut[0] !== ' · ' && [[x, a], [y, b]].some(([s, was]) => s === was && /[A-Za-z]{3}/.test(s))) return undefined
  return x === a && y === b ? undefined : x + (cut[0] === ', ' ? '، ' : cut[0] === ' & ' ? (now === 'ur' ? ' اور ' : ' و') : cut[0]) + y
}
/** The numbers of the Arabic menus are Arabic's own (the owner, 24 December): ٠١٢٣. One joined to Latin letters, as in MP3, is part of a name, and a line still in English keeps its own. */
const figures = (s: string) => (/[A-Za-z]{2}/.test(s) && !/[\u0600-\u06ff]/.test(s)) ? s : s.replace(/[A-Za-z0-9]+/g, (x) => (/\D/.test(x) ? x : x.replace(/\d/g, (d) => String.fromCharCode(0x660 + +d))))
/** Counted nouns that stand apart from their number: plural from three to ten, otherwise the singular (30 آية). */
const ONE: Record<string, string> = { ayahs: 'آية', surahs: 'سورة', pages: 'صفحة', recordings: 'تسجيلًا', imams: 'إمامًا' }
const told = (s: string, before?: unknown) => {
  if (now !== 'ar') return said(s)
  const k = s.trim()
  const n = ONE[k] && /(\d+)\D*$/.exec(String(before ?? ''))
  return figures(n && !(+n[1] % 100 >= 3 && +n[1] % 100 <= 10) ? s.replace(k, ONE[k]) : said(s))
}
function speak() {
  setSay(now === 'en' ? null : told)
  if (typeof document === 'undefined') return
  document.documentElement.dataset.v2Lang = now
  document.documentElement.dir = now === 'ar' || now === 'ur' ? 'rtl' : 'ltr'
}
speak()
export function t(text: string, with_: Record<string, string | number> = {}): string {
  // Not in the list: a name, a date or a counted thing, said as the screen says them.
  const found = now === 'en' ? text : (WORDS[text]?.[AT[now]] ?? said(text))
  const all = found.replace(/\{(\w+)\}/g, (m, k: string) => (k in with_ ? (now === 'en' ? String(with_[k]) : said(String(with_[k]))) : m))
  return now === 'ar' ? figures(all) : all
}
