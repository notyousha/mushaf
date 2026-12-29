import { replaceHash } from '../nav'
import { isNativeShell } from '../../native/shell'
import { Lens, LensOn } from '../Lens'
import { Fragment, useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { quiet } from '../playTime'
import { useSwipe } from '../swipe'
import { yearRows } from '../../catalog/mosques'
import { lsKey, lsPut } from '../../storage/ns'
import {
  CITY_NAME,
  CHANNEL,
  IMAMS,
  MOSQUE_AR,
  MOSQUE_NAME,
  FIVE,
  MUADHINS,
  adhansBy,
  dayStrip,
  hhmm,
  hijriLabel,
  imamPhoto,
  liveEmbed,
  localTime,
  muadhinPhoto,
  passageOf,
  recPrayers,
  recsBy,
  scheduled,
  shortName,
  todayStrip,
  until,
  useHaramain,
  useMinute,
  weekFor,
  weekTable,
  type City,
  type Five,
  type Feed,
  type Rec,
  type Video,
} from '../haramain'
import type { Person } from '../people'
import { prayerName, prayerReciter, shiftDay } from '../salah'
import { Back, Chevron, PauseIcon, PlayIcon, ramadans, type Player } from './common'
import { fullest, ramadanHref, usePhotos } from './Find'
import { HaramainScene } from '../HaramainScene'
import '../haramain.css'

/**
 * The two mosques' pages, in dark gold (Makkah) and green (Madinah): today's prayers and who leads
 * them, the latest recording, the live streams, and every imam and muadhin. Data from Haramain Recordings,
 * (docs/rebuild/LICENCES.md).
 */

const CITY_KEY = lsKey('v2-haramain-city')
export const lastCity = (): City => (localStorage.getItem(CITY_KEY) === 'md' ? 'md' : 'mk')
const CITY_SLUG: Record<City, string> = { mk: 'makkah', md: 'madinah' }
export const cityOf = (slug?: string): City | undefined => (slug === 'makkah' ? 'mk' : slug === 'madinah' ? 'md' : undefined)

const dayLong = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
export const dayShort = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

export function useCity(initial?: City): [City, (c: City) => void] {
  const [city, setCity] = useState<City>(initial ?? lastCity())
  return [
    city,
    (c) => {
      lsPut(CITY_KEY, c)
      setCity(c)
    },
  ]
}

function Frame({ city, children, label }: { city: City; children: ReactNode; label: string }) {
  return (
    <div className="hr" data-city={city} style={{ '--dir': city === 'mk' ? 1 : -1 } as CSSProperties}>
      <div className="hr-glow" aria-hidden="true" />
      <div className="hr-in sh-pad">
        <nav className="hr-nav" aria-label={label}>
          <Back to="#/2" />
          <span className="hr-links">
            <a href={`#/2/haramain/${CITY_SLUG[city]}`}>{CITY_NAME[city]}</a>
            <a href="#/2/haramain/imams">Imams</a>
            <a href="#/2/haramain/muadhins">Muadhins</a>
            <a href="#/2/salah">Every day</a>
          </span>
        </nav>
        {children}
        <p className="hr-credit">
          Recordings of the prayers are from the <a href="https://haramain.prh.gov.sa/" target="_blank" rel="noreferrer">Haramain Platform</a> of the Presidency of Religious Affairs. Live video is from the Saudi Broadcasting Authority (SBA).
        </p>
      </div>
    </div>
  )
}

export function Toggle({ city, onChange }: { city: City; onChange: (c: City) => void }) {
  return (
    <div className="hr-toggle-row">
      <div className="hr-toggle" data-glass-host="" role="radiogroup" aria-label="Mosque">
        <Lens value={city} />
        {(['mk', 'md'] as City[]).map((c) => (
          <button key={c} role="radio" aria-checked={city === c} className={city === c ? 'on' : ''} onClick={() => onChange(c)}>
            {city === c && <LensOn />}
            {CITY_NAME[c]}
          </button>
        ))}
      </div>
      <span className="hr-ar" dir="rtl" lang="ar">
        {MOSQUE_AR[city]}
      </span>
    </div>
  )
}

/** Both mosques' words stacked in one cell; the hidden one blurs away and the shown one rises in. */
function Swap({ city, mk, md }: { city: City; mk: ReactNode; md: ReactNode }) {
  return (
    <span className="hr-swap">
      <span className={city === 'mk' ? 'on' : ''} aria-hidden={city !== 'mk'}>
        {mk}
      </span>
      <span className={city === 'md' ? 'on' : ''} aria-hidden={city !== 'md'}>
        {md}
      </span>
    </span>
  )
}

/**
 * The five prayers as line icons, drawn on haramain.info's own sun and moon (24 grid, 1.7 stroke):
 * the sun rising for Fajr, high for Dhuhr, lower for Asr, setting for Maghrib, the moon and a star for Isha.
 */
const PRAYER_ICON: Record<Five, string> = {
  fajr: 'M3 17h18M7.8 17a4.2 4.2 0 0 1 8.4 0M12 8.6v2M5.6 11.6l1.4 1.4M18.4 11.6 17 13M6 20.5h12',
  dhuhr: 'M12 16.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4ZM12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4',
  asr: 'M3 19h18M13 14.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM13 3.6v1.6M13 16.8v1.2M5.4 11h1.6M19 11h1.6M7.8 5.8l1.1 1.1M17.1 15.1l1.1 1.1M7.8 16.2l1.1-1.1M17.1 6.9l1.1-1.1',
  maghrib: 'M3 16h18M7.8 16a4.2 4.2 0 0 1 8.4 0M12 4v4.2M9.8 6.2 12 8.4l2.2-2.2M6 19.5h12',
  isha: 'M18 15A7.2 7.2 0 0 1 9 5a7.2 7.2 0 1 0 9 10ZM17.5 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7Z',
}
export function PrayerIcon({ p, size }: { p: Five; size?: number }) {
  return (
    <span className="hr-face hr-mono hr-noface" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <svg width="50%" height="50%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={PRAYER_ICON[p]} />
      </svg>
    </span>
  )
}

/** No one named yet: haramain.info's microphone tile in place of a face. */
export function NoFace({ size }: { size?: number }) {
  return (
    <span className="hr-face hr-mono hr-noface" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <svg width="45%" height="45%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
      </svg>
    </span>
  )
}

export function Face({ kind, id, name, size, arch }: { kind: 'imam' | 'muadhin'; id: string; name: string; size?: number; arch?: boolean }) {
  const photos = usePhotos()
  const style = size ? ({ width: size, height: arch ? undefined : size } as CSSProperties) : undefined
  const cls = arch ? 'hr-arch' : 'hr-face'
  if (!photos)
    return (
      <span className={`${cls} hr-mono`} style={style} aria-hidden="true">
        {name.replace(/^(Prof\. )?(Dr\.|Sheikh) /, '').split(/\s+/).pop()?.charAt(0)}
      </span>
    )
  return (
    <span className={cls} style={style} aria-hidden="true">
      <img src={kind === 'imam' ? imamPhoto(id) : muadhinPhoto(id)} alt="" loading="lazy" decoding="async" />
    </span>
  )
}

/** Plays one recording (its first part, or the part asked for); a second tap pauses it. */
export function usePlayRec(player: Player) {
  return {
    /** For `data-warm`: the finger on the button already reaches the recording. */
    url: (r: Rec, i = 0) => (r.mp4 ? undefined : recPrayers(r)[i]?.url),
    on: (r: Rec, i = 0) => {
      const p = recPrayers(r)[i]
      return !!p && player.now?.reciter.id === prayerReciter(p).id
    },
    play: (r: Rec, i = 0) => {
      const p = recPrayers(r)[i]
      if (!p) return
      if (player.now?.reciter.id === prayerReciter(p).id) player.toggle()
      else void player.play(prayerReciter(p), p.surahs[0])
    },
  }
}

function Status({ feed, error, retry }: { feed: Feed | null; error: string; retry: () => void }) {
  if (error)
    return (
      <p className="hr-note" role="alert">
        {feed ? `Showing what was loaded earlier. ${error}` : error}{' '}
        <button className="hr-btn2 press" onClick={retry}>
          Try again
        </button>
      </p>
    )
  if (!feed)
    return (
      <p className="hr-note" role="status">
        Loading today's prayers…
      </p>
    )
  return null
}

// ——— One mosque's day, on Home ———

/** What Home has under Makkah and under Madinah: the day's prayers, who leads them, the week behind and the way to the archive. */
export function CityDay({ player, city }: { player: Player; city: City }) {
  const { feed, error, retry } = useHaramain()
  const now = useMinute()
  const strip = todayStrip(feed, city, now)
  const rp = usePlayRec(player)
  const nowClock = hhmm(Math.floor(strip.minute))
  const shelf = Object.entries(IMAMS).filter(([, v]) => v.mosque === city && v.current)
  const table = weekTable(feed, city, strip.date)
  const [open, setOpen] = useState<{ rec: Rec; name: string } | null>(null)

  return (
    <>
      <Status feed={feed} error={error} retry={retry} />

      <section className="hr-today" aria-label="Today's prayers">
        <div className="hr-today-head">
          <span>
            <span>{dayLong(strip.date)}</span> <span>{hijriLabel(strip.date)}</span>
          </span>
          <span>
            {nowClock} in Saudi Arabia,{' '}
            <b>
              {strip.next.name} in {until(strip.next.wait)}
            </b>
          </span>
        </div>
        <Arches key={city} city={city} feed={feed} now={now} player={player} />
        <Weeks city={city} feed={feed} date={strip.date} />
        <p className="hr-fine">Times are worked out on this device by the Umm al-Qura method, in Saudi time. A prayer can be played once it is posted; Dhuhr and Asr, prayed silently, are posted as video.</p>
      </section>

      <section>
        <div className="hr-h2row">
          <h2 className="hr-h2">
            The Imams of {CITY_NAME[city]}
          </h2>
          <span className="hr-links">
            <a className="hr-more" href="#/2/haramain/imams">
              All imams
            </a>
            <a className="hr-more" href="#/2/haramain/muadhins">
              Muadhins
            </a>
          </span>
        </div>
        <ul className="hr-shelf">
          {shelf.map(([id, v]) => (
            <li key={id}>
              <a href={`#/2/imam/${id}`} className="press">
                <Face kind="imam" id={id} name={v.title} arch />
                <span>{v.short}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {table.length > 0 && (
        <section>
          <h2 className="hr-h2">Earlier This Week</h2>
          <div className="hr-table-wrap">
            <table className="hr-table">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  {table[0].cells.map((c) => (
                    <th key={c.p} scope="col">
                      {prayerName(c.p)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map((row) => (
                  <tr key={row.date}>
                    <th scope="row">{dayShort(row.date)}</th>
                    {row.cells.map((c) => (
                      <td key={c.p}>
                        {c.rec && (recPrayers(c.rec).length || c.rec.yt) ? (
                          <button
                            className={`press${rp.on(c.rec) ? ' on' : ''}${recPrayers(c.rec).length ? '' : ' hr-vid'}`}
                            onClick={() => setOpen(open?.rec.id === c.rec!.id ? null : { rec: c.rec!, name: `${c.name}, ${dayShort(row.date)}` })}
                            aria-expanded={open?.rec.id === c.rec.id}
                            aria-label={`${c.name}, ${dayShort(row.date)}, ${shortName(c.rec.im[0])}`}
                          >
                            {c.name !== prayerName(c.p) && <small>{c.name} · </small>}
                            {shortName(c.rec.im[0])}
                          </button>
                        ) : c.rec ? (
                          <span>{shortName(c.rec.im[0])}</span>
                        ) : (
                          <span className="hr-dim">–</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {open && <Choose key={open.rec.id} rec={open.rec} name={open.name} player={player} />}
        </section>
      )}

      <OtherPrayers feed={feed} city={city} today={strip.date} player={player} />

      <a className="hr-card press" href="#/2/salah">
        <b>Every day since 2018</b>
        <span>Find any day's prayers in the archive.</span>
      </a>
    </>
  )
}

/** The five prayers of yesterday, today or tomorrow, each under the imam who leads it. */
function Arches({ city, feed, now, player }: { city: City; feed: Feed | null; now: number; player: Player }) {
  const rp = usePlayRec(player)
  const [off, setOff] = useState<-1 | 0 | 1>(0)
  const { slots } = dayStrip(feed, city, off, now)
  // A posted prayer opens under the row: to hear or to watch.
  const [open, setOpen] = useState<string | null>(null)
  const chosen = slots.find((s) => s.p === open)
  return (
    <section className="hs-sec" aria-label={`Today's prayers in ${CITY_NAME[city]}, Saudi time`}>
      <h2 className="hs-h2">
        {off < 0 ? 'Yesterday' : off ? 'Tomorrow' : 'Today'} in {CITY_NAME[city]} <a href="#/2/salah">Every day since 2018</a>
      </h2>
      <div className="hp-days" data-glass-host="" role="radiogroup" aria-label="Day">
        <Lens value={off} />
        {([-1, 0, 1] as const).map((d) => (
          <button key={d} role="radio" aria-checked={off === d} className="press" onClick={() => (setOff(d), setOpen(null))}>
            {off === d && <LensOn />}
            {d < 0 ? 'Yesterday' : d ? 'Tomorrow' : 'Today'}
          </button>
        ))}
      </div>
      <ul className="hs-arches" key={off}>
        {slots.map((s, i) => {
          const im = s.imam && IMAMS[s.imam] ? s.imam : null
          const rec = s.rec && recPrayers(s.rec).length ? s.rec : null
          const on = !!rec && rp.on(rec)
          const yt = !rec && s.state !== 'later' ? s.rec?.yt : undefined
          const posted = rec || yt ? s.rec : null
          const inner = (
            <>
              <span className="hs-arch">
                {im ? <Face kind="imam" id={im} name={IMAMS[im].title} arch /> : <PrayerIcon p={s.p} />}
                {(rec || yt) && <span className="hs-arch-play">{on && player.playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}</span>}
              </span>
              <b>{s.name}</b>
              <span className="hs-num">{s.state === 'next' ? until(s.wait) : hhmm(s.time)}</span>
              {localTime(s.time) && <span className="hs-num hs-here">{localTime(s.time)} here</span>}
              <span className="hs-arch-who">{s.imam ? shortName(s.imam) : 'Not announced'}</span>
              {s.spare && s.spare !== im && <span className="hs-arch-who hp-spare">or {shortName(s.spare)}</span>}
            </>
          )
          return (
            <li key={s.p} className={`${s.state}${on ? ' on' : ''}`} style={{ '--i': i } as CSSProperties}>
              {posted ? (
                <button className="press" onClick={() => setOpen(open === s.p ? null : s.p)} aria-expanded={open === s.p} aria-label={`${s.name}, ${s.imam ? shortName(s.imam) : ''}`}>
                  {inner}
                </button>
              ) : (
                <a className="press" href={im ? `#/2/imam/${im}` : `#/2/haramain/imams`}>
                  {inner}
                </a>
              )}
            </li>
          )
        })}
      </ul>
      {chosen?.rec && <Choose key={chosen.rec.id} rec={chosen.rec} name={chosen.name} player={player} />}
    </section>
  )
}

/** A posted prayer, opened: hear it or see it. Both where both are posted; where one is not, why. */
function Choose({ rec, name, player }: { rec: Rec; name: string; player: Player }) {
  const rp = usePlayRec(player)
  const [watch, setWatch] = useState(false)
  const sound = recPrayers(rec).length > 0
  const on = rp.on(rec) && player.playing
  const who = rec.im[0] ? shortName(rec.im[0]) : ''
  return (
    <>
      <div className="hp-choose" role="group" aria-label={name}>
        <span className="hp-choose-name">
          <b>{name}</b>
          <small>{who}</small>
        </span>
        {sound && (
          <button className="press hp-listen" data-warm={rp.url(rec)} onClick={() => (setWatch(false), rp.play(rec))}>
            {on ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
            <span>{on ? 'Pause' : 'Listen'}</span>
          </button>
        )}
        {(rec.yt || rec.mp4) && (
          <button className="press" aria-expanded={watch} onClick={() => setWatch(!watch)}>
            <span>{watch ? 'Close video' : 'Watch'}</span>
          </button>
        )}
        {!sound && <small className="hp-choose-why">{rec.p === 'dhuhr' || rec.p === 'asr' ? 'Prayed silently, so there is only a video.' : 'The sound is posted a while after the video.'}</small>}
      </div>
      {watch && rec.mp4 ? <Published url={rec.mp4} title={name} /> : watch && rec.yt && <Embed yt={rec.yt} title={name} />}
    </>
  )
}

/** Who is down to lead, this week and the next, as the mosques announce it. Each prayer keeps its imam all week. */
function Weeks({ city, feed, date }: { city: City; feed: Feed | null; date: string }) {
  if (!feed) return null
  const weeks = [weekFor(feed.weeks, city, date), weekFor(feed.weeks, city, shiftDay(date, 7))]
  return (
    <section className="hs-sec" aria-label={`Who leads in ${CITY_NAME[city]}`}>
      {weeks.map((w, i) => (
        <Fragment key={i}>
          <h2 className="hs-h2 hp-week">
            {i ? 'Next week' : 'This week'}
            {w && (
              <small>
                <span>{dayShort(w.from)}</span> – <span>{dayShort(w.to)}</span>
              </small>
            )}
          </h2>
          {w ? (
            <ul className="hr-shelf">
              {([...FIVE, 'jumuah'] as const).map((p) => {
                const id = scheduled(w, p)
                if (!id) return null
                const face = (
                  <>
                    {IMAMS[id] ? <Face kind="imam" id={id} name={IMAMS[id].title} arch /> : <PrayerIcon p={p === 'jumuah' ? 'dhuhr' : p} />}
                    <span>
                      <b>{prayerName(p)}</b>
                      <small>{shortName(id)}</small>
                    </span>
                  </>
                )
                return <li key={p}>{IMAMS[id] ? <a className="press" href={`#/2/imam/${id}`}>{face}</a> : face}</li>
              })}
            </ul>
          ) : (
            <p className="hr-fine">{i ? 'Shown here as soon as the mosque announces it.' : 'Not announced'}</p>
          )}
        </Fragment>
      ))}
    </section>
  )
}

/** Jumu'ah, Taraweeh, Tahajjud, Eid and anything else outside the five, from the last nine days. */
function OtherPrayers({ feed, city, today, player }: { feed: Feed | null; city: City; today: string; player: Player }) {
  const rp = usePlayRec(player)
  const five = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
  const others = (feed?.recs ?? []).filter((r) => r.c === city && !five.includes(r.p) && r.d <= today && recPrayers(r).length).sort((a, b) => b.d.localeCompare(a.d))
  if (!others.length) return null
  return (
    <section>
      <h2 className="hr-h2">Jumu'ah and Other Prayers</h2>
      <ul className="hr-list">
        {others.flatMap((r) =>
          recPrayers(r).map((p, i) => (
            <li key={`${r.id}-${i}`}>
              <button className={`press${rp.on(r, i) ? ' on' : ''}`} data-warm={rp.url(r, i)} onClick={() => rp.play(r, i)}>
                <span className="hr-play" aria-hidden="true">
                  {rp.on(r, i) && player.playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                </span>
                <span>
                  <b>
                    {dayShort(r.d)} · {prayerName(r.p)}
                    {p.part ? `, ${p.part}` : ''}
                  </b>
                  <span>
                    {shortName(p.imamId)}{r.s.length ? ` · ${passageOf(r.s)}` : ''}
                  </span>
                </span>
              </button>
            </li>
          )),
        )}
      </ul>
    </section>
  )
}

// ——— Imams and muadhins: #/2/haramain/imams, #/2/haramain/muadhins ———

export function HaramainPeople({ kind }: { kind: 'imams' | 'muadhins' }) {
  const [city, setCity] = useCity()
  type Who = { title: string; nameAr: string; mosque: City; current?: boolean }
  const all: [string, Who][] = kind === 'imams' ? Object.entries(IMAMS) : Object.entries(MUADHINS)
  const list = all.filter(([, v]) => v.mosque === city)
  const groups: [string, [string, Who][]][] =
    kind === 'imams'
      ? [
          ['Leading the prayers now', list.filter(([, v]) => v.current)],
          ['Who led before', list.filter(([, v]) => !v.current)],
        ]
      : [['', list]]
  return (
    <Frame city={city} label={kind === 'imams' ? 'Imams' : 'Muadhins'}>
      <section className="hr-hero hr-hero-small">
        <Toggle city={city} onChange={setCity} />
        <h1 className="hr-title">
          {kind === 'imams' ? 'The Imams of' : 'The Muadhins of'} <Swap city={city} mk="Makkah" md="Madinah" />
        </h1>
        <div className="hr-tabs" role="group" aria-label="Show">
          <a href="#/2/haramain/imams" className={kind === 'imams' ? 'on' : ''} aria-current={kind === 'imams' ? 'page' : undefined}>
            Imams
          </a>
          <a href="#/2/haramain/muadhins" className={kind === 'muadhins' ? 'on' : ''} aria-current={kind === 'muadhins' ? 'page' : undefined}>
            Muadhins
          </a>
        </div>
      </section>
      {groups.map(([title, people]) =>
        people.length ? (
          <section key={title}>
            {title && <h2 className="hr-h2">{title}</h2>}
            <ul className="hr-grid">
              {people.map(([id, v]) => (
                <li key={id}>
                  <a href={`#/2/${kind === 'imams' ? 'imam' : 'muadhin'}/${id}`} className="press">
                    <Face kind={kind === 'imams' ? 'imam' : 'muadhin'} id={id} name={v.title} arch />
                    <b>{v.title}</b>
                    <span dir="rtl" lang="ar" className="hr-tint">
                      {v.nameAr.split(' ').length > 4 ? v.nameAr.split(' ').slice(0, 2).concat(v.nameAr.split(' ').slice(-1)).join(' ') : v.nameAr}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </Frame>
  )
}

// ——— One imam: #/2/imam/<id> ———

/**
 * A YouTube frame. Once one has loaded, iOS counts the app's page as away from its own site (WKAppBoundDomains), and from the
 * next change of screen it keeps every word between the page and the app from both: the glass stayed behind and the tabs were
 * dead. A frame of our own, loaded after it each time, sets that right.
 */
export function Video({ src, title }: { src: string; title: string }) {
  const [loads, setLoads] = useState(0)
  return (
    <>
      <iframe
        src={src}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={isNativeShell() ? () => setLoads((n) => n + 1) : undefined}
      />
      {loads > 0 && <iframe key={loads} src={`${import.meta.env.BASE_URL}own.html`} style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} title="" />}
    </>
  )
}

export function Embed({ yt, title }: { yt: string; title: string }) {
  // A video has its own sound: the recitation makes way.
  useEffect(() => void quiet.now(), [])
  return (
    <div className="hr-video">
      <Video src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&playsinline=1&rel=0`} title={title} />
    </div>
  )
}

/** A prayer as the Presidency published it, played from their site. */
export function Published({ url, title }: { url: string; title: string }) {
  const [error, setError] = useState(false)
  useEffect(() => void quiet.now(), [])
  return (
    <div className="hr-video">
      {error ? (
        <p className="hr-note" role="alert">
          It could not be loaded. Check the connection and try again.
        </p>
      ) : (
        <video src={url} title={title} controls autoPlay playsInline onError={() => setError(true)} />
      )}
    </div>
  )
}

/** Moving along the row of imams replaces the page, so Back still leads to where the row was entered. */
const swap = (e: MouseEvent<HTMLAnchorElement>) => {
  if (e.metaKey || e.ctrlKey) return
  e.preventDefault()
  replaceHash(e.currentTarget.getAttribute('href')!)
}

export function ImamPage({ id, player, people }: { id: string; player: Player; people: Person[] }) {
  const v = IMAMS[id]
  const [city] = useState<City>(v?.mosque ?? 'mk')
  const { feed, error, retry } = useHaramain()
  const rp = usePlayRec(player)
  const [watching, setWatching] = useState<string | null>(null)
  // A swipe across his portrait turns to the next imam of the same mosque, without going back to the list.
  const swipe = useSwipe((d) => {
    const all = Object.keys(IMAMS).filter((k) => IMAMS[k].mosque === v?.mosque && IMAMS[k].current === v?.current)
    const to = all[(all.indexOf(id) + (document.documentElement.dir === 'rtl' ? d : -d) + all.length) % all.length]
    if (to && to !== id) replaceHash(`#/2/imam/${to}`)
  }, 0.5)
  if (!v) return <Missing what="imam" />
  const person = v.roster ? people.find((p) => p.id === v.roster) : undefined
  const recs = recsBy(feed, id).filter((r) => recPrayers(r).length)
  const latest = recs[0]
  const studio = person?.studio.length ? fullest(person.studio) : null
  const peers = Object.keys(IMAMS).filter((k) => IMAMS[k].mosque === v.mosque && IMAMS[k].current === v.current)
  const near = (d: number) => peers[(peers.indexOf(id) + d + peers.length) % peers.length]
  const places = person ? [...new Set(person.seasons.map((s) => s.place))] : []
  return (
    <Frame city={city} label={v.title}>
      <section className="hr-profile" data-pulled={swipe.dir ? '' : undefined} {...swipe.handlers}>
        <Face kind="imam" id={id} name={v.title} arch />
        <div className="hr-profile-head">
          <a className="hr-crumb" href="#/2/haramain/imams">
            <Chevron /> Imams of {CITY_NAME[v.mosque]}
          </a>
          <h1 className="hr-name">{v.title}</h1>
        </div>
      </section>
      <p className="hr-full">{v.fullName}</p>
      <p className="hr-full-ar" dir="rtl" lang="ar">
        {v.nameAr}
      </p>
      <p className="hr-sub">
        {v.current ? `Imam of ${MOSQUE_NAME[v.mosque]}` : `Led the prayers at ${MOSQUE_NAME[v.mosque]}`}
        {person?.seasons.length ? ` · ${ramadans(person.seasons.length)} in the app` : ''}
      </p>
      <div className="hr-actions">
        {latest && (
          <button className="hr-btn press" data-warm={rp.url(latest)} onClick={() => rp.play(latest)}>
            {rp.on(latest) && player.playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
            {rp.on(latest) && player.playing ? 'Pause' : 'Play the Latest'}
          </button>
        )}
        {studio && (
          <a className="hr-btn2 press" href={`#/2/reciter/${encodeURIComponent(studio.id)}`}>
            Complete Quran
          </a>
        )}
        {!studio && person && person.seasons.length > 0 && (
          <a className="hr-btn2 press" href="#ramadans" onClick={(e) => (e.preventDefault(), document.getElementById('hr-ramadans')?.scrollIntoView({ behavior: 'smooth' }))}>
            His Ramadans
          </a>
        )}
      </div>

      {v.bio.length > 0 && (
        <section className="hr-bio">
          <h2>Biography</h2>
          {v.bio.map((p, i) => (
            <p key={i} lang="en" dir="ltr">{p}</p>
          ))}
          {v.source && (
            <p className="hr-source">
              Source: <a href={v.source.url}>{v.source.name}</a>
            </p>
          )}
          {v.facts.length > 0 && (
            <dl>
              {v.facts.map(([k, val]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd dir="auto">{val}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      )}

      <section>
        <h2 className="hr-h2">His Prayers This Week</h2>
        <Status feed={feed} error={error} retry={retry} />
        {feed && !recs.length && <p className="hr-note">No prayer of his has been posted in the last nine days.</p>}
        <ul className="hr-list">
          {recs.flatMap((r) =>
            recPrayers(r)
              .map((p, i) => ({ p, i }))
              .filter(({ p }) => p.imamId === id || r.parts.length < 2)
              .map(({ p, i }) => (
                <li key={`${r.id}-${i}`}>
                  <button className={`press${rp.on(r, i) ? ' on' : ''}`} data-warm={rp.url(r, i)} onClick={() => rp.play(r, i)}>
                    <span className="hr-play" aria-hidden="true">
                      {rp.on(r, i) && player.playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                    </span>
                    <span>
                      <b>{dayShort(r.d)}</b>
                      <span>
                        {prayerName(r.p)}
                        {p.part ? `, ${p.part}` : ''}{r.s.length ? ` · ${passageOf(r.s)}` : ''}
                      </span>
                    </span>
                    {r.parts[i]?.t ? <span className="hr-dur">{Math.round(r.parts[i].t / 60)} min</span> : null}
                  </button>
                  {(r.yt || r.mp4) && i === 0 && (
                    <button className="hr-watch press" aria-expanded={watching === r.id} onClick={() => setWatching(watching === r.id ? null : r.id)}>
                      {watching === r.id ? 'Close video' : 'Watch'}
                    </button>
                  )}
                  {watching === r.id && r.mp4 && <Published url={r.mp4} title={`${prayerName(r.p)}, ${dayShort(r.d)}`} />}
                  {watching === r.id && r.yt && <Embed yt={r.yt} title={`${prayerName(r.p)}, ${dayShort(r.d)}`} />}
                </li>
              )),
          )}
        </ul>
      </section>

      {person && person.seasons.length > 0 && (
        <section id="hr-ramadans">
          <h2 className="hr-h2">Ramadans He Led</h2>
          {places.map((pl) => {
            const led = new Set(person.seasons.filter((s) => s.place === pl).map((s) => s.year))
            const rows = yearRows(pl)
              .map((r) => r.year)
              .sort((a, b) => a - b)
            return (
              <p key={pl} className="hr-years" role="img" aria-label={`Led ${led.size} of the ${rows.length} Ramadans on record in ${pl === 'makkah' ? 'Makkah' : 'Madinah'}`}>
                {rows.map((y) => (
                  <i key={y} className={led.has(y) ? 'on' : ''} />
                ))}
                <span>
                  {rows[0]} to {rows[rows.length - 1]}, {pl === 'makkah' ? 'Makkah' : 'Madinah'}
                </span>
              </p>
            )
          })}
          <p className="hr-note">Hijri year, with the Gregorian year it fell in. Each opens that Ramadan's recordings.</p>
          <ul className="hr-chips">
            {person.seasons.map((s) => (
              <li key={`${s.place}-${s.year}`}>
                <a className="press" href={ramadanHref(s.place, s.year, { imam: person.id })}>
                  {s.year}
                  {s.ce ? <small> {s.ce}</small> : null}
                  {person.seasons.some((x) => x.place !== s.place) ? ` · ${s.place === 'makkah' ? 'Makkah' : 'Madinah'}` : ''}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {person && person.studio.length > 0 && (
        <section>
          <h2 className="hr-h2">Studio Recordings</h2>
          <ul className="hr-chips">
            {person.studio.map((r) => (
              <li key={r.id}>
                <a className="press" href={`#/2/reciter/${encodeURIComponent(r.id)}`}>
                  {r.tagEn ?? r.mushafEn ?? 'Full mushaf'}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {peers.length > 1 && (
        <nav className="hr-peers" aria-label="Other imams">
          <a className="press" href={`#/2/imam/${near(-1)}`} onClick={swap}>
            <small>Previous</small>
            {IMAMS[near(-1)].title}
          </a>
          <a className="press" href={`#/2/imam/${near(1)}`} onClick={swap}>
            <small>Next</small>
            {IMAMS[near(1)].title}
          </a>
        </nav>
      )}
    </Frame>
  )
}

// ——— One muadhin: #/2/muadhin/<id> ———

export function MuadhinPage({ id }: { id: string }) {
  const v = MUADHINS[id]
  const { feed, error, retry } = useHaramain()
  const [watching, setWatching] = useState<string | null>(null)
  if (!v) return <Missing what="muadhin" />
  const videos = adhansBy(feed, id)
  return (
    <Frame city={v.mosque} label={v.title}>
      <section className="hr-profile">
        <Face kind="muadhin" id={id} name={v.title} arch />
        <div className="hr-profile-head">
          <a className="hr-crumb" href="#/2/haramain/muadhins">
            <Chevron /> Muadhins of {CITY_NAME[v.mosque]}
          </a>
          <h1 className="hr-name">{v.title}</h1>
        </div>
      </section>
      <p className="hr-full">{v.fullName}</p>
      <p className="hr-full-ar" dir="rtl" lang="ar">
        {v.nameAr}
      </p>
      <p className="hr-sub">Muadhin of {MOSQUE_NAME[v.mosque]}</p>
      <section>
        <h2 className="hr-h2">His Adhans This Week</h2>
        <Status feed={feed} error={error} retry={retry} />
        {feed && !videos.length && <p className="hr-note">No adhan of his has been posted in the last nine days.</p>}
        <ul className="hr-list">
          {videos.map((x: Video) => (
            <li key={x.yt}>
              <button className={`press${watching === x.yt ? ' on' : ''}`} aria-expanded={watching === x.yt} onClick={() => setWatching(watching === x.yt ? null : x.yt)}>
                <span className="hr-thumbimg" aria-hidden="true">
                  <img src={`https://i.ytimg.com/vi/${x.yt}/mqdefault.jpg`} alt="" loading="lazy" />
                </span>
                <span>
                  <b>Adhan{x.pa ? ` of ${prayerName(x.pa)}` : ''}</b>
                  <span>{dayShort(x.d)}</span>
                </span>
              </button>
              {watching === x.yt && <Embed yt={x.yt} title={`Adhan, ${dayShort(x.d)}`} />}
            </li>
          ))}
        </ul>
      </section>
    </Frame>
  )
}

// ——— Live: #/2/live/makkah, #/2/live/madinah ———

export function LivePage({ city }: { city: City }) {
  const { feed, error } = useHaramain()
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  useEffect(() => void quiet.now(), [])
  return (
    <Frame city={city} label="Live">
      <section className="hr-hero hr-hero-small">
        <div className="hr-toggle-row">
          <div className="hr-toggle" data-glass-host="" role="group" aria-label="Mosque">
            <Lens value={city} />
            {(['mk', 'md'] as City[]).map((c) => (
              <a key={c} href={`#/2/live/${CITY_SLUG[c]}`} className={city === c ? 'on' : ''} aria-current={city === c ? 'page' : undefined} data-glass-option="">
                {city === c && <LensOn />}
                {CITY_NAME[c]}
              </a>
            ))}
          </div>
          <span className="hr-ar" dir="rtl" lang="ar">
            {MOSQUE_AR[city]}
          </span>
        </div>
        <h1 className="hr-title">
          <i className="hr-dot" aria-hidden="true" /> Live From {MOSQUE_NAME[city]}
        </h1>
      </section>
      {offline ? (
        <p className="hr-note" role="alert">
          You are offline. The live stream needs a connection.
        </p>
      ) : (
        <div className="hr-video hr-video-live">
          {/* A new frame for a new address: changed in place it adds a step to the browser's history, and Back then reloaded the old
              address inside the frame, an error. Nothing loads until the address is known, so no advert is fetched twice. */}
          {(feed || error) && <Video key={liveEmbed(feed, city)} src={liveEmbed(feed, city)} title={`Live from ${MOSQUE_NAME[city]}`} />}
        </div>
      )}
      <p className="hr-fine">
        <b>Live from the Saudi Broadcasting Authority (SBA)</b>{city === 'mk' ? ', its Quran channel.' : ', its Sunnah channel.'} The picture, the sound and any adverts come from
        SBA's channel on YouTube, not from this app. <a href={`https://www.youtube.com/channel/${CHANNEL[city]}/live`}>Open it in YouTube</a> if it does not play here.
      </p>
    </Frame>
  )
}

export function Missing({ what, to = '#/2/haramain' }: { what: string; to?: string }) {
  return (
    <div className="sh-pad">
      <Back to={to} />
      <p className="tm-empty">{`There is no ${what} at this address.`}</p>
    </div>
  )
}
