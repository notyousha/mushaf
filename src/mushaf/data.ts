/**
 * The mushaf page layout and the word timings that address it.
 *
 * Both are large and neither is needed to start playing, so they load as lazy
 * chunks and are shared: the page view and Talqeen Mode read the same copy
 * rather than each pulling 2.6 MB of layout.
 */

/** One word: its Uthmani text, and the key timings address it by. An ayah-end
 *  marker has no key. */
export type Word = [string] | [string, string]
export type Line = { n: number; w: Word[] }
export type Layout = { version: string; pages: Line[][] }
/**
 * How finely a recitation is timed.
 *
 * `word` is what the mushaf wants and what almost nobody publishes: a start
 * time for every word of every ayah. `ayah` is a start time per verse and
 * nothing inside it — far cheaper to produce, and enough to shade the verse
 * being recited even though it cannot box the word.
 *
 * The two share a file format, which is deliberate: an ayah-timed surah is a
 * word-timed one whose `starts` happen to hold a single number. Everything
 * that reads a verse start works on both without knowing which it has.
 */
export type Granularity = 'word' | 'ayah'

/** Per surah: [ayah, [word start times in ms]] */
export type Timings = {
  unit: string
  source: string
  /** Absent means `word`, which is what every file predating this was. */
  granularity?: Granularity
  /** Surahs of a word-timed reciter whose ayahs alone are timed. */
  byAyah?: number[]
  /** In those surahs, the ayahs with every word timed all the same: for reading a slip out, not for following. */
  words?: Record<string, [number, number[]][]>
  surahs: Record<string, [number, number[]][]>
}

/**
 * The layouts, by edition.
 *
 * One today, and the map stays because the shape is the point: a layout is
 * two and a half megabytes and a reader opens one, so they are lazy chunks
 * keyed by name rather than a single bundled file. `loadLayout()` falls back
 * to the Madani layout for any name it does not know, so an edition can name
 * a layout that has not been built yet without stranding the reader.
 */
const LAYOUTS: Record<string, () => Promise<Layout>> = {
  madani: () =>
    import('../../data/mushaf-layout.json').then((m) => m.default as unknown as Layout),
}

const layoutCache = new Map<string, Promise<Layout>>()
const timingCache = new Map<string, Promise<Timings | null>>()
/** Resolved timings, once loaded, so other parts of the app can step by ayah
 *  without forcing the download themselves. */
const loadedTimings = new Map<string, Timings>()

/**
 * Forget a promise that rejected, so asking again can succeed.
 *
 * These caches hold the promise, not the value — which is right, because two
 * callers arriving at once should share one 2.6 MB download. But a rejection
 * is cached just as firmly as a result, and the chunk is excluded from the
 * precache: open the app offline, touch the Translation tab, and the import
 * fails once and then fails identically for the rest of the session. Coming
 * back online did not help; only killing the app did, and inside a TWA there
 * is no reload to pull for.
 */
function forgetOnFailure<T>(cache: Map<string, Promise<T>>, key: string, p: Promise<T>) {
  const guarded = p.catch((e) => {
    cache.delete(key)
    throw e
  })
  cache.set(key, guarded)
  return guarded
}

export const loadLayout = (which = 'madani') => {
  const key = which in LAYOUTS ? which : 'madani'
  const hit = layoutCache.get(key)
  if (hit) return hit
  return forgetOnFailure(layoutCache, key, LAYOUTS[key]())
}

/**
 * Reciters we have word timings for.
 *
 * Barhaji's come from the Quranic Universal Audio project. Al-Dosari's are
 * our own, produced by forced alignment against the Uthmani text, and cover
 * only the surahs that have been through it so far — a full mushaf is more
 * than a day of compute on a laptop, so coverage grows rather than arriving
 * complete.
 */
const TIMED: Record<string, { granularity: Granularity; load: () => Promise<Timings> }> = {
  'burhaji-nabawi': {
    granularity: 'word',
    load: () =>
      import('../../data/timings-burhaji-nabawi.json').then(
        (m) => m.default as unknown as Timings,
      ),
  },
  /*
   * Verse timings, from the Quranic Universal Library.
   *
   * These three and no others, because a timing file belongs to a *recording*
   * rather than to a reciter, and almost none of ours are the recordings the
   * published data was made against. Surah 114 runs 52 seconds in our
   * As-Sudais and 26 in the one that was timed: the same sheikh, a different
   * take, and the timings would point confidently at the wrong word.
   *
   * Both survivors were checked file against file, every surah: our copy and
   * the source's differ in length by 0.00 s across all 113 kept. That exact
   * zero is the signature of the same recording, and nothing weaker will do.
   *
   * Ali Jaber was here and has been removed, which is the whole lesson. He
   * was admitted on "within a second across five short surahs" — and on the
   * five short surahs it was true. Measured across all 114, seventy-three
   * differ by more than a second and Al-Baqarah differs by twenty-seven
   * minutes: two performances by one sheikh, not one recording. The timing
   * file's last verse of Al-Baqarah began 7,786 s into a recording of ours
   * that ends at 6,228, so the last quarter of the longest surah in the
   * Quran could never have highlighted at all.
   *
   * A sample of short surahs is not a match. Short surahs are where two
   * takes by the same reciter agree; the length of Al-Baqarah is where they
   * do not.
   */
  // By the word since 29 Dec 2026: our own alignment, its ayah starts within 0.7 s of the published ones in all 112 surahs.
  budair: {
    granularity: 'word',
    load: () =>
      import('../../data/timings-budair.json').then((m) => m.default as unknown as Timings),
  },
  // The Quranic Universal Library's word times, for the very file we play: 0.00 s apart on all 114 surahs.
  fares: {
    granularity: 'word',
    load: () =>
      import('../../data/timings-fares.json').then((m) => m.default as unknown as Timings),
  },
  // By the word since 1 Jan 2027: our own alignment inside QUL's ayah starts (`scripts/align/inside.py`).
  'juhany-hafs': {
    granularity: 'word',
    load: () =>
      import('../../data/timings-juhany-hafs.json').then(
        (m) => m.default as unknown as Timings,
      ),
  },
  /**
   * Al-Dosari, back — the file has something in it now.
   *
   * He was deliberately absent while data/timings-dosari.json held an empty
   * `surahs` object: listing him then made the app claim word timings for the
   * reciter it opens with, so a first-time listener met three features that
   * each failed on contact. The note here said to put him back the day the
   * file had something in it, and that day has come — thirty-six surahs of
   * the last juz, aligned here against the Uthmani text, none of them empty.
   *
   * Coverage is partial and stays partial, which is fine: surahTimed answers
   * per surah, so al-Fatihah simply reports no word timing while an-Naba
   * reports one. Registration was never the thing that had to be complete.
   */
  /*
   * By the word since 28 Dec 2026, at the owner's asking. Our own alignment; against published times for Al-Husary's
   * last 37 surahs it puts 89% of words within 0.2 s and 95% within 0.5 s. Every surah of his was then held against the
   * sound itself, and those that parted from it are in the file's `byAyah` (`scripts/align/accept.py`).
   */
  dosari: {
    granularity: 'word',
    load: () =>
      import('../../data/timings-dosari.json').then((m) => m.default as unknown as Timings),
  },
}

/**
 * Every Taraweeh compilation is absent, and always will be from this route.
 *
 * No word or verse timings exist for any Makkah or Madinah Taraweeh
 * recording, from any published source — QUL lists the recitations and
 * reports no segments for a single one of them. They are one MP3 per surah
 * per year, recorded in the mosque, and nobody has aligned them. The only
 * route is forced alignment here, which is why scripts/align exists.
 */

/*
 * Every other data/timings-<id>.json, as the alignment workflow commits them: followed a verse at a time, until the
 * recording has been held against its sound (`times.yml`): each third of a surah starts its ayahs where the voice rises,
 * within 0.2 s. Then it is named here and followed by the word, but for the surahs in the file's `byAyah`.
 */
const HEARD = 'banna-mujawwad jaber ghilan maasrawi zahrani bukhatir jileel matroud shamsan hani-rifai thubaiti luhaidan minshawi-mujawwad baleela qarafi qasim ayyub ghamdi-saad idrees-abkar haram-1420 haram-1429 nabawi-1444 nabawi-1445 abdulbasit abdulbasit-mujawwad abu-zaid afasy buayjan hudhaify husary-muallim husary-warsh husary-duri husary-qalun maasrawi-warsh maasrawi-qalun maasrawi-duri maasrawi-susi maasrawi-shubah maasrawi-bazzi juhany minshawi muaiqly raad-kurdi shatri shuraim sudais turki turki-abdulaziz haram-1414 haram-1415 haram-1417 haram-1418 haram-1419 haram-1421 haram-1422 haram-1423 haram-1424 haram-1425 haram-1426 haram-1427 haram-1428 haram-1431 haram-1432 haram-1433 haram-1434 haram-1435 haram-1436 haram-1437 haram-1438 haram-1439 haram-1440 haram-1441 haram-1442 haram-1444 haram-1445 haram-1446 haram-1447 nabawi-1440 nabawi-1441 nabawi-1442 nabawi-1446 nabawi-1447'.split(' ')
const FOUND = import.meta.glob<{ default: Timings }>('../../data/timings-*.json')
for (const [path, load] of Object.entries(FOUND)) {
  const id = path.slice(path.lastIndexOf('/timings-') + 9, -5)
  if (!TIMED[id]) TIMED[id] = { granularity: HEARD.includes(id) ? 'word' : 'ayah', load: () => load().then((m) => m.default) }
}

/**
 * Ayah timings published by mp3quran.net for its own files, which these reciters stream from unchanged.
 * Fetched a surah at a time while listening, never stored in the repository (mp3quran states no licence).
 * `ok` lists only the surahs whose timings were checked against our file on 10 Dec 2026: every ayah present,
 * starts rising, the last ayah ending inside the file and no more than 15 s before its end
 * (`scripts/check-mp3quran-timings.py`). A surah that failed shows no following rather than a wrong one.
 */
const MP3QURAN: Record<string, { read: number; ok: string }> = {
  'muhanna': { read: 159, ok: '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114' },
  'qatami': { read: 86, ok: '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,76,77,79,81,82,84,85,86,87,88,90,91,92,93,94,95,96,97,98,100,103,104,105,106,108,109,110,111,112,113,114' },
  'jileel': { read: 20, ok: '1,2,5,6,8,10,11,12,13,14,15,16,17,19,20,21,22,23,24,25,26,28,29,30,31,32,34,35,37,38,39,40,41,42,43,44,45,46,47,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114' },
  'salimi': { read: 245, ok: '1,2,3,4,6,7,8,9,10,11,13,15,19,23,26,27,28,29,30,31,32,34,36,38,41,42,43,44,51,52,53,54,55,56,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114' },
  'bukhatir': { read: 46, ok: '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114' },
  'matroud': { read: 59, ok: '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,111,112,114' },
  'zahrani': { read: 56, ok: '1,2,3,4,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,70,71,72,73,74,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,107,108,109,110,111,112,113,114' },
  'idrees-abkar': { read: 12, ok: '1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,26,27,29,30,31,32,33,34,35,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,104,107,108,109,110,111,112,114' },
  'banna-mujawwad': { read: 122, ok: '1,2,3,4,5,9,10,11,13,15,16,17,18,19,20,21,22,23,24,25,26,27,29,30,31,32,33,34,35,36,37,38,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,58,59,61,62,63,64,66,67,68,69,70,71,72,73,74,75,76,77,79,80,81,82,83,84,85,86,87,88,89,90,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113' },
  // Checked 23 Dec 2026.
  'tunaiji': { read: 24, ok: '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114' },
}
for (const id of Object.keys(MP3QURAN))
  if (!TIMED[id]) TIMED[id] = { granularity: 'ayah', load: async () => ({ unit: 'ms', source: 'mp3quran.net', granularity: 'ayah', surahs: {} }) }

/**
 * Word timings from mp3quran's API v4, for the recordings we stream from its own folders: the owner's choice, 28 December
 * 2026. No licence is stated, so they too are fetched a surah at a time while listening and never stored. Each surah is
 * held against the printed page as it arrives (`mp3quranWords`); one that does not fit is followed by the ayah as before.
 * `scripts/check-mp3quran-words.py`: 103 to 109 surahs of each fit, before the joins below.
 */
const MP3QURAN_WORDS: Record<string, string> = {
  'muhanna': 'khalid-mohanna/r1',
  'qatami': 'nasser-qatami/r1',
  'jileel': 'khalid-jalil/r1',
  'salimi': 'mansour-salimi/r1',
  'bukhatir': 'salah-bukhatir/r1',
  'matroud': 'abdullah-matrood/r1',
  'zahrani': 'abdulaziz-zahrani/r1',
  'idrees-abkar': 'idrees-abkar/r1',
  'banna-mujawwad': 'mahmoud-banna/r2',
  'tunaiji': 'khalifa-tunaiji/r1',
  'minshawi-mujawwad': 'muhammad-minshawi/r2',
  'qurashi': 'yasser-qurashi/r1',
  'maasrawi': 'ahmad-masarawi/r1',
  'luhaidan': 'muhammad-luhaidan/r1',
  // Every surah held against our file by its sound, 28 Dec 2026 (`check-times-by-ear.py more`). Raad Al-Kurdi is another recording.
  'hani-rifai': 'hani-rifai/r1',
  'jaber': 'ali-jaber/r1',
  'shamsan': 'waleed-shamsan/r1',
  'husary': 'mahmoud-husary/r1',
  'ajmy': 'ahmad-ajmi/r1',
  'thubaiti': 'abdulbari-thubaiti/r1',
  'ayyub': 'muhammad-ayyub/r2',
  'ossi': 'abdulrahman-oosi/r1',
  'baleela': 'bandar-baleela/r1',
  'ghamdi-saad': 'saad-ghamdi/r1',
  'qarafi': 'abdullah-qarafi/r1',
  'ghilan': 'abdullah-ghailan/r1',
  'qasim': 'abdulmohsen-qasim/r1',
}
for (const id of Object.keys(MP3QURAN_WORDS)) {
  // A file of ours for the same recording is what there is to follow by, by the ayah, until its words arrive.
  const ours = FOUND[`../../data/timings-${id}.json`]
  TIMED[id] = {
    granularity: 'word',
    load: async () => {
      const file = ours ? (await ours()).default : null
      const surahs = file?.surahs ?? {}
      // Where theirs will not do, our own words are followed, if they were held against the sound.
      const byAyah = HEARD.includes(id) ? (file?.byAyah ?? []) : Object.keys(surahs).map(Number)
      return { unit: 'ms', source: 'mp3quran.net', granularity: 'word', surahs, byAyah }
    },
  }
}

/** Where mp3quran counts two words and our page prints one (بعد ما, إل ياسين): the second of the two, by its own count. */
const JOINED: Record<string, number> = { '2:181': 4, '8:6': 5, '13:37': 9, '37:130': 4 }

/** And where it counts one and our page prints two (لو ما): the second of the two, by our count. */
const SPLIT: Record<string, number> = { '15:7': 2 }

/**
 * One surah of API v4 word timings, [ayah, word, start, end, occurrence], as this app's rows; null unless the printed
 * words (`counts`, by ayah) have their times and they rise. A word gone back to keeps its first start, as in `qdcSurah`.
 * A word or two without a time, in no more than one in a hundred, is passed over: it takes the start of the word after
 * it, so that the light goes from the one before to the one after. No time is guessed.
 */
export function mp3quranWords(words: number[][], surah: number, counts: number[]): [number, number[]][] | null {
  const first = new Map<string, number>()
  for (const [a, w, at] of words) if (!first.has(`${a}:${w}`)) first.set(`${a}:${w}`, at)
  const ours: { a: number; at: number | undefined }[] = []
  for (const [i, n] of counts.entries()) {
    const join = JOINED[`${surah}:${i + 1}`]
    const split = SPLIT[`${surah}:${i + 1}`]
    const theirs = n + (join ? 1 : 0) - (split ? 1 : 0)
    if (first.has(`${i + 1}:${theirs + 1}`)) return null
    for (let w = 1; w <= theirs; w++) {
      if (w === split) ours.push({ a: i + 1, at: undefined })
      if (w !== join) ours.push({ a: i + 1, at: first.get(`${i + 1}:${w}`) })
    }
  }
  let last = -1
  for (const w of ours) {
    if (w.at !== undefined && w.at < last) w.at = undefined
    last = w.at ?? last
  }
  const without = ours.filter((w) => w.at === undefined).length
  if (without > ours.length / 100 || ours.at(-1)?.at === undefined) return null
  const rows: [number, number[]][] = counts.map((_, i) => [i + 1, []])
  for (const [i, w] of ours.entries()) {
    const at = w.at ?? ours[i + 1].at ?? ours[i + 2]?.at
    if (at === undefined) return null // Three running.
    rows[w.a - 1][1].push(at)
  }
  return rows.length ? rows : null
}

/** Surahs whose published word times part from our file's sound (`scripts/check-times-by-ear.py words` and `more`, 28 Dec 2026). */
const MP3QURAN_NOT: Record<string, string> = {
  'jileel': '76,91,96,109,113',
  'zahrani': '24,91',
  'maasrawi': '7',
  'bukhatir': '86,92',
  'matroud': '86,91,96,109',
  'banna-mujawwad': '87,91,114',
  'minshawi-mujawwad': '90,91',
  'hani-rifai': '31,48,80',
  'jaber': '87,92',
  'shamsan': '53',
  'ajmy': '4,47,67,74',
  'thubaiti': '24,91,92',
  'ayyub': '31,32,52,54,87,91',
  'baleela': '1,2,19,20,21,22,23,24,29,30,31,32,33,34,35,38,39,40,41,42,44,45,46,47,48,50,52,53,54,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,103,106,108,110,112',
  'ghamdi-saad': '87,90',
  'qarafi': '1,2,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,31,33,36,37,38,39,87,103,106,108,110,112',
  'ghilan': '28',
  'qasim': '6,9,10,12,20,24,25,31,34,38,42,45,48,59,87,91,92,93,96,99,114',
}

async function fetchMp3quranWords(code: string, surah: number) {
  const [r, layout] = await Promise.all([fetch(`https://api.mp3quran.net/v4/recitations/${code}/surahs/${surah}/word-timings`), loadLayout()])
  if (!r.ok && r.status !== 404) throw new Error(`timings: HTTP ${r.status}`)
  if (!r.ok) return null
  const counts: number[] = []
  for (const [, key] of layout.pages.flat().flatMap((l) => l.w)) {
    if (!key) continue // An ayah's end.
    const [s, a] = key.split(':').map(Number)
    if (s === surah) counts[a - 1] = (counts[a - 1] ?? 0) + 1
  }
  return mp3quranWords(((await r.json()) as { data?: { words?: number[][] } }).data?.words ?? [], surah, counts)
}

/**
 * Word timings published by the Quran Foundation (quran.com, QDC chapter recitations) for its own files, which
 * these reciters (catalog `qdc-*`, separate from our copies of the same sheikhs) play unchanged. Fetched a surah
 * at a time while listening, never stored. A segment list belongs to one file, so the API's `audio_url` must be
 * the file we play or nothing is shown. `ok` lists the surahs checked on 21 Dec 2026 by
 * `scripts/check-qdc-timings.py`: file length within 1.5 s of the API's, every ayah and every word timed, starts
 * rising, the last word ending inside the file. Not yet checked by ear.
 * `ayahs`: surahs where some word lacks a time but the file is the same (length within 1.5 s) and every ayah's start is
 * there, rising, the last ending inside the file (`scripts/check-qdc-ayahs.mjs`, 26 Dec 2026): followed ayah by ayah.
 * Al-Afasy's 30, 37 and 78 are out by seconds (a tester heard it; `scripts/check-times-by-ear.py qdc`): in neither list.
 */
const QDC: Record<string, { qdc: number; path: string; ok: string; ayahs: string }> = {
  'qdc-afasy': { qdc: 7, path: 'mishari_al_afasy/murattal', ok: '1,10,15,41,44,51,52,54,55,56,58,59,61,62,63,67,68,75,76,77,79,80,81,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114', ayahs: '2,3,4,5,6,7,8,9,11,12,13,16,17,18,19,20,21,22,23,24,25,26,27,28,29,31,32,33,34,35,36,38,39,40,42,43,45,46,47,48,49,50,53,57,60,64,65,66,69,70,71,72,73,74' },
  'qdc-sudais': { qdc: 3, path: 'abdurrahmaan_as_sudais/murattal', ok: '1,8,10,11,12,14,15,18,19,20,21,23,25,26,27,30,31,32,33,34,35,36,38,40,43,44,46,47,49,50,51,52,53,54,55,56,57,58,60,61,62,63,64,65,66,67,68,69,70,71,72,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114', ayahs: '2,6,7,9,13,16,17,22,24,37,39,41,42,45,48,59,73' },
  'qdc-husary': { qdc: 6, path: 'khalil_al_husary/murattal', ok: '1,6,8,12,14,15,16,17,18,19,20,21,22,24,25,26,27,28,29,30,31,32,33,34,35,39,41,42,43,44,45,46,47,49,51,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114', ayahs: '2,3,4,5,7,9,10,11,13,23,36,37,38,40,48,50,74' },
  'qdc-minshawi': { qdc: 9, path: 'siddiq_minshawi/murattal', ok: '1,7,8,10,15,16,17,18,19,20,21,22,25,26,27,28,30,31,32,34,35,38,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,59,60,61,62,63,64,66,67,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114', ayahs: '2,3,4,5,6,9,11,12,14,23,24,29,33,36,37,39,58,65,68,89' },
}
for (const id of Object.keys(QDC))
  if (!TIMED[id]) TIMED[id] = { granularity: 'word', load: async () => ({ unit: 'ms', source: 'Quran Foundation (quran.com)', granularity: 'word', surahs: {} }) }

export const qdcAudioUrl = (reciterId: string, surah: number) =>
  QDC[reciterId] ? `https://download.quranicaudio.com/qdc/${QDC[reciterId].path}/${surah}.mp3` : null

type QdcFile = { audio_url: string; verse_timings: { verse_key: string; timestamp_from?: number; segments: number[][] }[] }

/**
 * One QDC chapter file as this app's rows, or null if it is not the file we play or a word lacks a time.
 * As the check script reads it: entries without times are dropped, a word the reciter goes back to keeps its
 * first start (the box stays on the newest word through a repeat), and starts must rise through the surah.
 */
export function qdcSurah(file: QdcFile, url: string, surah: number): [number, number[]][] | null {
  if (file.audio_url !== url) return null
  const rows: [number, number[]][] = []
  let last = -1
  for (const v of file.verse_timings) {
    const [s, a] = v.verse_key.split(':').map(Number)
    if (s !== surah || a !== rows.length + 1) return null
    const first = new Map<number, number>()
    for (const x of v.segments) if (x.length >= 3 && !first.has(x[0])) first.set(x[0], x[1])
    const starts: number[] = []
    for (let w = 1; w <= first.size; w++) {
      const t = first.get(w)
      if (t === undefined || t < last) return null
      starts.push((last = t))
    }
    if (!starts.length) return null
    rows.push([a, starts])
  }
  return rows.length ? rows : null
}

/** The start of each ayah in one QDC chapter file, or null if it is not the file we play or a start is missing or out of order. */
export function qdcAyahs(file: QdcFile, url: string, surah: number): [number, number[]][] | null {
  if (file.audio_url !== url || !file.verse_timings.length) return null
  let last = -1
  const rows: [number, number[]][] = []
  for (const [i, v] of file.verse_timings.entries()) {
    const t = v.timestamp_from
    if (v.verse_key !== `${surah}:${i + 1}` || t === undefined || t <= last) return null
    rows.push([i + 1, [(last = t)]])
  }
  return rows
}

/**
 * The ayahs of a chapter file with a time for each word from the first on, rising, inside the ayah. One word without a
 * time costs its own ayah, not the surah: of 6,236 ayahs, 6,235 are whole in at least one of the four (27 Dec 2026).
 */
export function qdcWords(file: QdcFile): [number, number[]][] {
  return file.verse_timings.flatMap((v, i): [number, number[]][] => {
    const first = new Map<number, number>()
    for (const x of v.segments) if (x.length >= 3 && !first.has(x[0])) first.set(x[0], x[1])
    const starts = Array.from({ length: first.size }, (_, w) => first.get(w + 1) ?? NaN)
    const from = v.timestamp_from ?? 0
    const to = file.verse_timings[i + 1]?.timestamp_from ?? Infinity
    return starts.length && starts.every((t, w) => t >= (w ? starts[w - 1] : from) && t < to) ? [[Number(v.verse_key.split(':')[1]), starts]] : []
  })
}

/**
 * A reciter's timings with this surah in them if it can be had: loadTimings, then for an mp3quran- or QDC-timed
 * reciter the one surah fetched and merged in. Rejects when the server could not answer, so that it is asked again:
 * taken for "no timings", one busy moment left the whole surah unfollowed. Resolves to the same Timings shape every consumer reads.
 */
export async function loadSurahTimings(reciterId: string, surah: number | null): Promise<Timings | null> {
  const t = await loadTimings(reciterId)
  const src = MP3QURAN[reciterId]
  const qdc = QDC[reciterId]
  const code = MP3QURAN_WORDS[reciterId]
  const had = t?.surahs[String(surah)]
  if (!t || !surah || (had && !(code && t.byAyah?.includes(surah)))) return t
  // Not to be had by the word: by the ayah, as below, where we have that; else it is asked again.
  const worded = code && !MP3QURAN_NOT[reciterId]?.split(',').includes(String(surah))
    ? await fetchMp3quranWords(code, surah).catch((e) => {
        if (!src && !had) throw e
        return null
      })
    : null
  if (had && !worded) return t
  const byAyah = !worded && (!!code || !!qdc?.ayahs.split(',').includes(String(surah)))
  if (!worded && !((byAyah && !code) || (src ?? qdc)?.ok.split(',').includes(String(surah)))) return t
  let rows: [number, number[]][] | null
  let words: [number, number[]][] | null = null
  if (worded) rows = worded
  else if (qdc) {
    const r = await fetch(`https://api.qurancdn.com/api/qdc/audio/reciters/${qdc.qdc}/audio_files?chapter=${surah}&segments=true`)
    if (!r.ok) throw new Error(`timings: HTTP ${r.status}`)
    const file = ((await r.json()) as { audio_files?: QdcFile[] }).audio_files?.[0]
    rows = file ? (byAyah ? qdcAyahs : qdcSurah)(file, qdcAudioUrl(reciterId, surah)!, surah) : null
    if (!rows) return t
    if (byAyah) words = qdcWords(file!)
  } else {
    const r = await fetch(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${surah}&read=${src!.read}`)
    if (!r.ok) throw new Error(`timings: HTTP ${r.status}`)
    rows = ((await r.json()) as { ayah: number; start_time: number }[]).filter((x) => x.ayah >= 1).map((x) => [x.ayah, [x.start_time]] as [number, number[]])
  }
  // Re-read: another caller may have merged a different surah meanwhile.
  const now = (await loadTimings(reciterId)) ?? t
  const next: Timings = { ...now, byAyah: [...(now.byAyah ?? []).filter((x) => x !== surah), ...(byAyah ? [surah] : [])], ...(words && { words: { ...now.words, [String(surah)]: words } }), surahs: { ...now.surahs, [String(surah)]: rows } }
  timingCache.set(reciterId, Promise.resolve(next))
  loadedTimings.set(reciterId, next)
  return next
}

export const loadTimings = (reciterId: string) => {
  if (!timingCache.has(reciterId)) {
    const entry = TIMED[reciterId]
    /*
     * The registry stamps its granularity onto what it loaded.
     *
     * Otherwise two sources of truth: the entry says one thing and the file's
     * own field says another, and the two are read by different code.
     * Al-Dosari is exactly that case — a file full of word times that the app
     * deliberately reads a verse at a time — and without this, wordSchedule
     * would consult the file, find no 'ayah', and hand out word positions the
     * registry had just decided were not good enough to show.
     */
    if (entry) {
      forgetOnFailure(
        timingCache,
        reciterId,
        entry.load().then((t) => ({ ...t, granularity: entry.granularity })),
      )
    } else {
      timingCache.set(reciterId, Promise.resolve(null))
    }
    void timingCache.get(reciterId)!.then(
      (t) => {
        if (t) loadedTimings.set(reciterId, t)
      },
      () => {
        /* handled by the caller; this listener exists only to fill the map */
      },
    )
  }
  return timingCache.get(reciterId)!
}

/**
 * Whether this reciter has any word timings at all.
 *
 * Registration is not coverage. Al-Dosari was listed in TIMED with an empty
 * set, so this returned true and three features — the mushaf's word
 * following, Talqeen, and the Fork Drill — each went as far as trying before
 * failing, on the reciter the app opens with. The Fork Drill even offered a
 * retry gated on this same check, which could therefore never succeed.
 *
 * A reciter counts as timed only once something has actually loaded for them,
 * so the answer is honest before the file arrives as well as after.
 */
export const hasTimings = (reciterId: string) => {
  if (TIMED[reciterId]?.granularity !== 'word') return false
  const t = loadedTimings.get(reciterId)
  // Not loaded yet: trust the registry, and surahTimed will refuse per surah.
  if (!t) return true
  return Object.keys(t.surahs).length > 0
}

/** Everyone the app can actually follow word by word, for offering a switch. */
export const timedReciters = (): string[] =>
  Object.keys(TIMED).filter((id) => {
    if (TIMED[id].granularity !== 'word') return false
    const t = loadedTimings.get(id)
    return !t || Object.keys(t.surahs).length > 0
  })

/**
 * How finely this recitation of this surah can be followed.
 *
 * The one question every following surface should ask, in place of the
 * boolean it used to. `word` boxes the word, `ayah` shades the verse, and
 * null shows nothing and says nothing.
 *
 * Per surah rather than per reciter, because coverage is per surah: an
 * alignment that has been through forty of them is not a claim about the
 * other seventy-four. It answers null until the file has actually loaded,
 * which is the honest answer at that moment — the alternative is a page that
 * promises to follow and then does not.
 */
export function timingGranularity(
  reciterId: string,
  surah: number | null,
): Granularity | null {
  const entry = TIMED[reciterId]
  if (!entry || surah === null) return null
  const t = loadedTimings.get(reciterId)
  if (!t?.surahs[String(surah)]) return null
  return t.byAyah?.includes(surah) ? 'ayah' : entry.granularity
}

/**
 * Whether a particular surah is timed.
 *
 * Coverage is per surah, not per reciter, so anything that needs word
 * positions has to ask about the surah in hand rather than assuming a timed
 * reciter is timed everywhere.
 */
export function surahTimed(reciterId: string, surah: number | null): boolean {
  if (surah === null) return false
  const t = loadedTimings.get(reciterId)
  return !!t?.surahs[String(surah)]
}

/**
 * A surah as whole ayahs, read out of the page layout.
 *
 * The app ships no running text — `data/quran-text.json` is a build input and
 * never reaches the browser. The layout is the only Quran text here, and it
 * is words in printed lines, so anything that wants an ayah has to put one
 * back together. Doing that here rather than shipping a second copy of the
 * whole Quran saves 1.4 MB and, more importantly, means the translation view
 * and the printed page can never drift apart: same words, same orthography,
 * one source.
 */
export function ayahsOfSurah(
  layout: Layout | null,
  surah: number | null,
): { ayah: number; text: string }[] {
  if (!layout || !surah) return []
  const prefix = `${surah}:`
  const out: { ayah: number; text: string }[] = []
  for (const lines of layout.pages) {
    for (const line of lines) {
      for (const w of line.w) {
        const key = w[1]
        if (!key?.startsWith(prefix)) continue
        const ayah = Number(key.split(':')[1])
        const last = out[out.length - 1]
        if (last?.ayah === ayah) last.text += ' ' + w[0]
        else out.push({ ayah, text: w[0] })
      }
    }
  }
  return out
}

/** A surah's words by ayah, as the page prints them: what word timings count. */
export function wordsOfSurah(layout: Layout, surah: number): string[][] {
  const out: string[][] = []
  for (const lines of layout.pages)
    for (const { w } of lines)
      for (const [text, key] of w) {
        if (!key?.startsWith(`${surah}:`)) continue
        ;(out[Number(key.split(':')[1]) - 1] ??= []).push(text)
      }
  return out
}

/** Ayah start times in ms for a surah, or null if timings are not loaded. */
export function ayahStartsFor(reciterId: string, surah: number): number[] | null {
  const t = loadedTimings.get(reciterId)
  const verses = t?.surahs[String(surah)]
  if (!verses) return null
  return verses.map(([, starts]) => starts[0]).filter((n) => typeof n === 'number')
}

/** Every word of a surah in order, with the time it begins, in ms. */
export function wordSchedule(
  timings: Timings | null,
  surah: number | null,
): { at: number; key: string }[] {
  if (!timings || !surah) return []
  /*
   * Nothing, for a verse-timed recitation.
   *
   * A verse-timed file is a word-timed one whose `starts` hold a single
   * number, so this would happily return one entry per ayah — and every
   * consumer would then treat the first word of each ayah as the only word
   * being recited. The mushaf would box a word and leave it boxed for a
   * minute; Talqeen would call a whole ayah of Al-Baqarah one line and ask
   * you to repeat it. Refusing here is what makes those features degrade to
   * off rather than to wrong.
   */
  if (timings.granularity === 'ayah' || timings.byAyah?.includes(surah)) return []
  const verses = timings.surahs[String(surah)]
  if (!verses) return []
  const out: { at: number; key: string }[] = []
  for (const [ayah, starts] of verses) {
    starts.forEach((at, i) => out.push({ at, key: `${surah}:${ayah}:${i + 1}` }))
  }
  return out.sort((a, b) => a.at - b.at)
}

/** A stretch of recitation with a start and an end, both in seconds. */
export type Segment = {
  /** Index of the mushaf page this line sits on. */
  page: number
  /** Line number within that page, 1–15. */
  line: number
  start: number
  end: number
}

/**
 * The lines of a surah as timed segments, in recitation order.
 *
 * A line of the printed page is the unit a hafiz actually memorises — an ayah
 * is the wrong unit here, because a single ayah of Al-Baqarah can run over a
 * minute, far past what anyone can hold and repeat back.
 *
 * A line's end is the next line's start, so the segments are contiguous and
 * nothing is skipped. The last line has no following start, so it runs to
 * `until` — the surah's duration.
 */
export function lineSegments(
  layout: Layout | null,
  timings: Timings | null,
  surah: number | null,
  until: number,
): Segment[] {
  if (!layout || !timings || !surah) return []
  const starts = new Map<string, number>()
  for (const { at, key } of wordSchedule(timings, surah)) {
    if (!starts.has(key)) starts.set(key, at)
  }
  if (!starts.size) return []

  const prefix = `${surah}:`
  const found: Omit<Segment, 'end'>[] = []
  layout.pages.forEach((lines, page) => {
    for (const line of lines) {
      // The first word of this line that belongs to this surah and is timed.
      // Lines shared with a neighbouring surah still start correctly, because
      // words of the other surah simply are not in `starts`.
      let first: number | null = null
      for (const w of line.w) {
        const key = w[1]
        if (!key || !key.startsWith(prefix)) continue
        const at = starts.get(key)
        if (at === undefined) continue
        if (first === null || at < first) first = at
      }
      if (first !== null) found.push({ page, line: line.n, start: first / 1000 })
    }
  })

  found.sort((a, b) => a.start - b.start)
  return found.map((f, i) => ({
    ...f,
    end: i + 1 < found.length ? found[i + 1].start : until,
  }))
}

/** The segment covering a moment, or the nearest one before it. */
export function segmentAt(segments: Segment[], seconds: number): number {
  let lo = 0
  let hi = segments.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (segments[mid].start <= seconds) {
      found = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return found
}

/**
 * Which printed page a word sits on, 1-based as the mushaf numbers them.
 *
 * Built once from the layout and kept, because practice records are written
 * from the player as well as from the page view, and the player has no other
 * way to know where in the mushaf it currently is.
 */
let pageIndex: Map<string, number> | null = null

export async function pageForKey(key: string): Promise<number> {
  if (!pageIndex) {
    const layout = await loadLayout()
    const m = new Map<string, number>()
    layout.pages.forEach((lines, p) => {
      for (const line of lines) for (const w of line.w) if (w[1]) m.set(w[1], p + 1)
    })
    pageIndex = m
  }
  return pageIndex.get(key) ?? 0
}

/**
 * Who can read an ayah out: the first of these reciters whose words are timed there up to word `last`, else the first
 * with the ayah's start. No one reciter is timed in every surah (Budair is not in 3), so all are asked before giving up.
 */
export async function timedReader(ids: string[], surah: number, ayah: number, last?: number, load = loadSurahTimings) {
  let whole: { id: string; rows: [number, number[]][] } | null = null
  for (const id of ids) {
    const t = await load(id, surah).catch(() => null)
    const timed = new Map(t?.words?.[String(surah)])
    const rows = t?.surahs[String(surah)]?.map(([n, at]): [number, number[]] => [n, timed.get(n) ?? at])
    const at = rows?.find(([n]) => n === ayah)?.[1]
    if (!rows || !at?.length) continue
    whole ??= { id, rows }
    if (!last || at.length >= last) return { id, rows }
  }
  return whole
}
