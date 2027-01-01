import { replaceHash } from '../nav'
import { isNativeShell } from '../../native/shell'
import { Lens, LensOn } from '../Lens'
import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { quiet } from '../playTime'
import { useSwipe } from '../swipe'
import { yearRows } from '../../catalog/mosques'
import { lsKey, lsPut } from '../../storage/ns'
import { CITY_NAME, CHANNEL, IMAMS, MOSQUE_AR, MOSQUE_NAME, MUADHINS, imamPhoto, liveEmbed, muadhinPhoto, passageOf, recPrayers, recsBy, until, useHaramain, type City, type Feed, type Rec } from '../haramain'
import type { Person } from '../people'
import { prayerName, prayerReciter } from '../salah'
import { Back, Chevron, isArabic, PauseIcon, PlayIcon, ramadans, type Player } from './common'
import { fullest, ramadanHref, usePhotos } from './Find'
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

export function Face({ kind, id, name, size, arch, big }: { kind: 'imam' | 'muadhin'; id: string; name: string; size?: number; arch?: boolean; big?: boolean }) {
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
      <img src={kind === 'imam' ? imamPhoto(id, big) : muadhinPhoto(id)} alt="" />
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
        <Face kind="imam" id={id} name={v.title} arch big />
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
            {rp.on(latest) && player.playing ? 'Pause' : 'Play the latest'}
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
        <h2 className="hr-h2">His prayers this week</h2>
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
                  {r.mp4 && i === 0 && (
                    <button className="hr-watch press" aria-expanded={watching === r.id} onClick={() => setWatching(watching === r.id ? null : r.id)}>
                      {watching === r.id ? 'Close video' : 'Watch'}
                    </button>
                  )}
                  {watching === r.id && r.mp4 && <Published url={r.mp4} title={`${prayerName(r.p)}, ${dayShort(r.d)}`} />}
                </li>
              )),
          )}
        </ul>
      </section>

      {person && person.seasons.length > 0 && (
        <section id="hr-ramadans">
          <h2 className="hr-h2">Ramadans he led</h2>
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
          <h2 className="hr-h2">Studio recordings</h2>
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
  if (!v) return <Missing what="muadhin" />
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
      {/* In Arabic it is the heading over again. */}
      {!isArabic() && <p className="hr-full">{v.fullName}</p>}
      <p className="hr-full-ar" dir="rtl" lang="ar">
        {v.nameAr}
      </p>
      <p className="hr-sub">Muadhin of {MOSQUE_NAME[v.mosque]}</p>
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
