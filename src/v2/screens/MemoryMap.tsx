import { pagesOfJuz } from '../../mushaf/divisions'
import { pageMemory, strengthOf } from '../practice'
import { hijriLabel } from '../haramain'
import { Sheet } from '../Sheet'

const DAY = 86400e3
const iso = (t: number) => new Date(t).toLocaleDateString('en-CA')
/** Hijri day of the month alone, for the calendar's cells. */
let hijriDay: Intl.DateTimeFormat | undefined
const hDay = (t: number) => (hijriDay ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', timeZone: 'UTC' })).format(new Date(`${iso(t)}T12:00:00Z`))

/**
 * Every page of the Mushaf as a square, juz by juz: gold where it was last recited without a slip,
 * fading over about three weeks; faint where it was recited with slips. Tap one to recite it in Hifz.
 */
export function MemoryMap({ onClose }: { onClose: () => void }) {
  const mem = pageMemory()
  const now = Date.now()
  const held = Object.values(mem).filter((m) => m.clean).length
  const due = Object.values(mem).filter((m) => m.clean && now - m.at >= 3 * DAY).length
  // The last four weeks, a cell a day: how many pages were last recited that day (a page counts on its latest day).
  const days = Array.from({ length: 28 }, (_, i) => now - (27 - i) * DAY)
  const perDay = new Map<string, number>()
  for (const m of Object.values(mem)) perDay.set(iso(m.at), (perDay.get(iso(m.at)) ?? 0) + 1)
  const most = Math.max(1, ...perDay.values())
  return (
    <Sheet label="Memorisation map" onClose={onClose}>
      <h2 className="h-h2">Memorisation map</h2>
      <p className="h-sub">
        {hijriLabel(iso(now))}. {held} of 604 pages held, {due} due for review. Gold fades as a page goes unrecited; a ring marks one not
        recited for three days. Tap a page to recite it.
      </p>
      <div className="mm-cal" role="list" aria-label="The last four weeks">
        {days.map((t) => {
          const n = perDay.get(iso(t)) ?? 0
          return (
            <span key={t} role="listitem" className="mm-day" style={n ? { ['--n' as string]: 0.25 + (0.75 * n) / most } : undefined} data-on={n ? '' : undefined} title={`${hijriLabel(iso(t))}: ${n} ${n === 1 ? 'page' : 'pages'}`} aria-label={`${hijriLabel(iso(t))}, ${n} ${n === 1 ? 'page' : 'pages'}`}>
              {hDay(t)}
            </span>
          )
        })}
      </div>
      <div className="mm-grid">
        {Array.from({ length: 30 }, (_, j) => {
          const [from, to] = pagesOfJuz(j + 1)
          return (
            <div key={j} className="mm-row" role="group" aria-label={`Juz ${j + 1}`}>
              <span className="mm-juz">{j + 1}</span>
              <span className="mm-cells">
                {Array.from({ length: to - from + 1 }, (_, i) => {
                  const p = from + i
                  const m = mem[p]
                  const s = strengthOf(m, now)
                  return (
                    <a
                      key={p}
                      href={`#/2/hifz/${p}`}
                      onClick={onClose}
                      className={`mm-cell${m && !m.clean ? ' slip' : ''}${m?.clean && now - m.at >= 3 * DAY ? ' due' : ''}`}
                      style={m?.clean ? { opacity: 0.25 + 0.75 * s } : undefined}
                      data-on={m?.clean ? '' : undefined}
                      aria-label={`Page ${p}${m ? `${m.clean ? (now - m.at >= 3 * DAY ? ', due for review' : ', held') : ', recited with slips'}, last ${hijriLabel(iso(m.at))}` : ''}`}
                    />
                  )
                })}
              </span>
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}
