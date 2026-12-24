import { useEffect, useRef, useState } from 'react'
import { surahMeta } from '../../catalog/load'
import { PLACES } from '../../catalog/mosques'
import { whenFresh } from '../haramain'
import { Embed } from './Haramain'
import { FIRST_MONTH, prayerName, loadMonth, loadPrayers, makkahToday, prayerReciter, shiftDay, type Day } from '../salah'
import { Back, isArabic, PLACE_NAME, go, plainAr, type Player } from './common'

/** "Kahf: Ayaah 32-48" by the surah's own name. */
export const passageInArabic = (p: { passage: string; surahs: number[] }) => {
  const names = p.surahs.map((s) => plainAr(surahMeta[s - 1].name))
  const ayahs = names.length === 1 ? (/[\d][\d\s&,-]*$/.exec(p.passage)?.[0] ?? '') : ''
  return `${names.join('، ')} ${ayahs}`.trim()
}

const hijri = (d: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB-u-ca-islamic-umalqura', { ...opts, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`))
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')

/** Find a day: years to scroll, months, and a month's days with the ones that have prayers marked; or type a date. */
function Calendar({ selected }: { selected: string }) {
  const today = makkahToday()
  const last = today.slice(0, 7)
  const [ym, setYm] = useState(selected.slice(0, 7))
  const [marks, setMarks] = useState<Record<string, number> | null>(null)
  const [error, setError] = useState('')
  const [typed, setTyped] = useState(selected)
  const yearOn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    let live = true
    setMarks(null)
    setError('')
    loadMonth(ym).then(
      (m) => live && setMarks(m),
      (e: Error) => live && setError(e.message),
    )
    return () => {
      live = false
    }
  }, [ym])
  useEffect(() => yearOn.current?.scrollIntoView({ inline: 'center', block: 'nearest' }), [])

  const y = Number(ym.slice(0, 4))
  const m = Number(ym.slice(5, 7))
  const clamp = (k: string) => (k < FIRST_MONTH ? FIRST_MONTH : k > last ? last : k)
  const years = Array.from({ length: Number(last.slice(0, 4)) - 2005 }, (_, i) => Number(last.slice(0, 4)) - i)
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7 // Monday first
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const first = `${ym}-01`
  const end = `${ym}-${pad(count)}`
  const hFrom = hijri(first, { month: 'long', year: 'numeric' })
  const hTo = hijri(end, { month: 'long', year: 'numeric' })

  return (
    <div className="sl-cal">
      <div className="sl-years" role="group" aria-label="Year">
        {years.map((yr) => (
          <button key={yr} ref={yr === y ? yearOn : undefined} className={`fd-chip press${yr === y ? ' on' : ''}`} aria-pressed={yr === y} onClick={() => setYm(clamp(`${yr}-${pad(m)}`))}>
            {yr}
          </button>
        ))}
      </div>
      <div className="sl-months" role="group" aria-label="Month">
        {MONTH_SHORT.map((name, i) => {
          const k = `${y}-${pad(i + 1)}`
          return (
            <button key={k} className={`fd-chip press${k === ym ? ' on' : ''}`} aria-pressed={k === ym} disabled={k < FIRST_MONTH || k > last} onClick={() => setYm(k)}>
              {name}
            </button>
          )
        })}
      </div>
      <div className="sl-month-head">
        <b>{new Date(`${first}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b>
        <span>{hFrom === hTo ? hFrom : `${hFrom.replace(/ \d+ AH$/, (x) => (hTo.endsWith(x) ? '' : x))} to ${hTo}`}</span>
      </div>
      <div className="sl-week" aria-hidden="true">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="sl-days" aria-busy={!marks && !error}>
        {Array.from({ length: lead }, (_, i) => (
          <span key={`x${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const d = `${ym}-${pad(i + 1)}`
          const n = marks?.[d] ?? 0
          return (
            <button
              key={d}
              className={`sl-day press${d === selected ? ' on' : ''}${d === today ? ' today' : ''}`}
              disabled={!n}
              aria-current={d === selected ? 'date' : undefined}
              aria-label={`${longDate(d)}: ${marks ? (n ? `${n} ${n === 1 ? 'prayer' : 'prayers'}` : 'none recorded') : 'loading'}`}
              onClick={() => go(`salah/${d}`)}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <p className="sh-sub sl-note" role={error ? 'alert' : 'status'}>
        {error || (marks ? 'Marked days have prayers you can play.' : 'Finding the days with prayers…')}
      </p>
      <form
        className="sl-go"
        onSubmit={(e) => {
          e.preventDefault()
          if (typed) go(`salah/${typed}`)
        }}
      >
        <label className="sh-sub" htmlFor="sl-date">
          Go to a date
        </label>
        <input id="sl-date" className="sh-input" type="date" min={`${FIRST_MONTH}-01`} max={today} value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className="fd-chip press on" type="submit" disabled={!typed}>
          Go
        </button>
      </form>
    </div>
  )
}

const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The Haramain's Fajr, Maghrib and Isha for one day, newest first, a day at a time back to 2006. */
export function SalahPage({ date, player }: { date?: string; player: Player }) {
  const [day, setDay] = useState<Day | null>(null)
  const [watch, setWatch] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [picking, setPicking] = useState(false)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setDay(null)
    setError('')
    const load = () =>
      loadPrayers(date).then(
        (d) => live && (setDay(d), setError('')),
        (e: Error) => live && setError(e.message),
      )
    void load()
    // A day still being posted is asked again every three minutes and whenever the app comes back to the front.
    const stop = !date || date >= shiftDay(makkahToday(), -3) ? whenFresh(load) : () => {}
    return () => {
      live = false
      stop()
    }
  }, [date, tries])

  const shown = day?.date ?? date
  const next = shown ? shiftDay(shown, 1) : null
  return (
    <div className="fd sh-pad">
      <div className="sl-head">
        <Back to="#/2" />
        <span className="h-eyebrow">THE HARAMAIN · DAILY PRAYERS</span>
        <h1 className="sh-h1">{shown ? longDate(shown) : 'Today'}</h1>
        <p className="sh-sub">{shown ? `${hijri(shown, { day: 'numeric', month: 'long', year: 'numeric' })} · ` : ''}Every prayer posted from Makkah and Madinah.</p>
        {shown && (
          <div className="fd-chips" role="group" aria-label="Choose the day">
            <a className="fd-chip press" href={`#/2/salah/${shiftDay(shown, -1)}`}>
              Day before
            </a>
            {next && next <= makkahToday() && (
              <a className="fd-chip press" href={`#/2/salah/${next}`}>
                Day after
              </a>
            )}
            <button className={`fd-chip press${picking ? ' on' : ''}`} aria-expanded={picking} onClick={() => setPicking(!picking)}>
              Find a date
            </button>
          </div>
        )}
        {shown && picking && <Calendar selected={shown} />}
      </div>

      {error && !day && (
        <p className="tm-empty" role="alert">
          {error}{' '}
          <button className="fd-chip press" onClick={() => setTries((n) => n + 1)}>
            Try again
          </button>
        </p>
      )}
      {!day && !error && (
        <ul className="sh-list" role="status" aria-label="Loading the prayers">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <li key={i} className="sh-item sk-row" aria-hidden="true">
              <span className="sk-line" />
              <span className="sk-line short" />
            </li>
          ))}
        </ul>
      )}
      {day && day.prayers.length === 0 && <p className="tm-empty">No prayers are posted for this day yet.</p>}

      {day &&
        PLACES.map(({ place }) => {
          const here = day.prayers.filter((p) => p.place === place)
          const vids = (day.videos ?? []).filter((v) => v.place === place)
          if (!here.length && !vids.length) return null
          return (
            <section key={place}>
              <h2 className="sh-h2">{PLACE_NAME[place]}</h2>
              <ul className="sh-list">
                {here.map((p) => {
                  const r = prayerReciter(p)
                  const on = player.now?.reciter.id === r.id
                  const first = surahMeta.find((m) => m.surah === p.surahs[0])
                  return (
                    <li key={r.id}>
                      <button className={`sh-item sh-surah press${on ? ' on' : ''}`} data-warm={p.url} onClick={() => (on ? player.toggle() : void player.play(r, p.surahs[0]))}>
                        <span className="sh-surah-text">
                          <b>
                            {prayerName(p.prayer)} · {p.imam}
                          </b>
                          <span className="sh-sub">{isArabic() ? passageInArabic(p) : p.passage}</span>
                        </span>
                        {first && (
                          <span className="sh-item-ar" dir="rtl">
                            {plainAr(first.name)}
                          </span>
                        )}
                        {on && <span className="sh-eq" aria-label={player.playing ? 'Playing' : 'Paused'} data-on={player.playing} />}
                      </button>
                    </li>
                  )
                })}
                {vids.map((v) => (
                  <li key={v.yt}>
                    <button className={`sh-item sh-surah press${watch === v.yt ? ' on' : ''}`} aria-expanded={watch === v.yt} onClick={() => setWatch(watch === v.yt ? null : v.yt)}>
                      <span className="sh-surah-text">
                        <b>
                          {prayerName(v.prayer)} · {v.imam}
                        </b>
                        <span className="sh-sub">Prayed silently · video</span>
                      </span>
                    </button>
                    {watch === v.yt && <Embed yt={v.yt} title={`${prayerName(v.prayer)}, ${longDate(v.date)}`} />}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

      <p className="sh-sub">
        Recorded and posted daily by <a href="https://haramain.info/">Haramain Recordings</a>; the audio streams from Quran.com's QuranicAudio. A Jumu'ah khutbah, or a prayer posted without its surahs named, is not listed: the player names a recording by its surah.
      </p>
    </div>
  )
}
