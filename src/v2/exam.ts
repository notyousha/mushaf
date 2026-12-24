import { lsKey, lsPut } from '../storage/ns'
import type { VerseAyah } from './Verses'
import type { Mark } from './ReadingPage'

/** A question: the ayah the examiner gives, and the ones to carry on with. */
export type Question = { ask: VerseAyah; answer: VerseAyah[]; page: number }
export type Result = {
  ref: string
  page: number
  words: number
  missed: number
  tashkeel: number
  helped: number
  /** Gone past without being heard clearly: neither right nor wrong. */
  unclear?: number
  /** 0 to 100. */
  score: number
  /** Marked by the reader, not by the microphone. */
  self?: boolean
}

/**
 * Questions drawn at random and never the same ayah twice: each starts partway into a surah, with at least one ayah
 * after it to recite. `random` is given by tests.
 */
export function draw(pool: (VerseAyah & { page: number })[], count: number, follow: number, random: () => number = Math.random): Question[] {
  const starts = pool.map((x, i) => i).filter((i) => pool[i + 1]?.s === pool[i].s && pool[i + 1].a === pool[i].a + 1)
  // Shuffled as far as is needed (Fisher-Yates).
  const out: Question[] = []
  for (let i = 0; i < Math.min(count, starts.length); i++) {
    const j = i + Math.floor(random() * (starts.length - i))
    ;[starts[i], starts[j]] = [starts[j], starts[i]]
    const at = starts[i]
    const answer: VerseAyah[] = []
    for (let n = at + 1; n < pool.length && answer.length < follow && pool[n].s === pool[at].s; n++) answer.push(pool[n])
    out.push({ ask: pool[at], answer, page: pool[at].page })
  }
  return out
}

/** A word missed, wrong or shown costs the word; a slip in its tashkeel costs half. */
export function markOf(q: Question, heard: ReadonlySet<string>, marks: Record<string, Mark>, helped: ReadonlySet<string>, passed: string[] = []): Result {
  const keys = q.answer.flatMap((x) => x.w.map((w) => w[1]))
  const help = keys.filter((k) => helped.has(k)).length
  const missed = keys.filter((k) => !helped.has(k) && (marks[k] === 'mistake' || (!heard.has(k) && !passed.includes(k)))).length
  const unclear = passed.filter((k) => !helped.has(k) && marks[k] !== 'mistake').length
  const counted = keys.length - unclear
  const tashkeel = keys.filter((k) => !helped.has(k) && heard.has(k) && marks[k] === 'harakat').length
  return {
    ref: `${q.ask.s}:${q.ask.a}`,
    page: q.page,
    words: keys.length,
    missed,
    tashkeel,
    helped: help,
    unclear,
    score: counted ? Math.round((100 * Math.max(0, counted - missed - help - tashkeel / 2)) / counted) : 0,
  }
}
export const totalOf = (rs: Result[]) => (rs.length ? Math.round(rs.reduce((n, r) => n + r.score, 0) / rs.length) : 0)

/** Exams taken on this device, newest first. */
const KEY = lsKey('v2-exams')
export type Exam = { at: number; range: string; count: number; score: number }
export function examsTaken(): Exam[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? (v as Exam[]).filter((x) => typeof x?.score === 'number') : []
  } catch {
    return []
  }
}
export const recordExam = (e: Exam) => lsPut(KEY, JSON.stringify([e, ...examsTaken()].slice(0, 100)))
