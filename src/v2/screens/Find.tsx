import { replaceHash } from '../nav'
import { Lens, LensOn } from '../Lens'
import { startTransition, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { buildView, surahMeta } from '../../catalog/load'
import { surahSeconds, yearRows, type Place } from '../../catalog/mosques'
import { isHafs } from '../../catalog/riwayah'
import { searchSurahs } from '../../catalog/search'
import type { Reciter } from '../../catalog/types'
import { pageForKey } from '../../mushaf/data'
import { loadTranslation } from '../../mushaf/translations'
import { listDownloaded } from '../../db/audio'
import { lsKey, lsPut } from '../../storage/ns'
import { useDownloads, useQueue, useSaved } from '../downloads'
import { ArrowDown, SaveAll, SaveOne } from '../SaveAll'
import { Glass } from '../glass'
import { CITY_NAME, IMAMS, MOSQUE_NAME, imamPhoto, profileOf, profileOfReciter, todayStrip, useHaramain, useMinute } from '../haramain'
import { PRAYER_NAME } from '../salah'
import { YearScroll } from './YearScroll'
import { WhoLed } from './WhoLed'
import { AllSurahs, Lately, useFlowers } from './Flowers'
import '../haramain.css'
import { countOf, imamName, inOrder, ORDERS, placeRoute, searchAll, voicesOf, type Order, type Person } from '../people'
import { haptic } from '../../native/shell'
import { t } from '../words'
import { Back, FitAr, glossOf, Name, PauseIcon, PlayIcon, plainAr, PLACE_NAME, PLACE_SHORT, SearchIcon, fmt, meta, ramadans, type Player } from './common'

// ——— Photos: on unless the reader turns them off (Settings) ———

const PHOTOS = lsKey('v2-photos')
const photoListeners = new Set<() => void>()
export const photosOn = () => localStorage.getItem(PHOTOS) !== 'off'
export function setPhotos(on: boolean) {
  lsPut(PHOTOS, on ? 'on' : 'off')
  photoListeners.forEach((f) => f())
}
export const usePhotos = () =>
  useSyncExternalStore(
    (f) => {
      photoListeners.add(f)
      return () => photoListeners.delete(f)
    },
    photosOn,
  )

const TINTS = ['#1E2430', '#2A231B', '#1C2824', '#2A1E24']
const tintOf = (id: string) => TINTS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]

/** A reciter's face with its saved crop, or the Arabic name on a quiet tint when there is no photo (or photos are off). */
/** The view-transition name that carries a reciter's photo from a card to his page. */
export const photoVt = (id: string) => `rc-${id.replace(/[^a-zA-Z0-9-]/g, '-')}`

/** Portraits wide enough to run across a phone without going soft; any other stands at a size its file can fill. */
const WIDE = new Set(['baleelah', 'binhumaid', 'ghazzawi', 'juhany', 'khayyat-usama', 'muaiqly', 'shamsaan', 'sudais', 'turki'])

/** `big`: shown large, at the head of his page. */
export function Avatar({ person, size, round = true, tint, vt, big = false }: { person: Pick<Person, 'id' | 'name' | 'photo' | 'frame'>; size: number; round?: boolean; tint?: string; vt?: string; big?: boolean }) {
  const on = usePhotos()
  const style = { width: size, height: size, borderRadius: round ? '50%' : Math.round(size * 0.15), viewTransitionName: vt } as React.CSSProperties
  // The Haramain portrait wins wherever the person has one, so a studio reciter looks the same as in the Haramain pages.
  const prof = on ? profileOfReciter(person.id) : null
  if (prof)
    return <span className="fd-av" data-wide={(big && WIDE.has(prof)) || undefined} aria-hidden="true" style={{ ...style, backgroundImage: `url(${imamPhoto(prof, big)})`, backgroundSize: 'cover', backgroundPosition: '50% 20%' }} />
  if (on && person.photo) {
    const f = person.frame
    return (
      <span
        className="fd-av"
        aria-hidden="true"
        style={{
          ...style,
          backgroundImage: `url(${import.meta.env.BASE_URL}${person.photo})`,
          backgroundSize: f ? `${f.zoom}% auto` : 'cover',
          backgroundPosition: f ? `${f.x}% ${f.y}%` : '50% 20%',
        }}
      />
    )
  }
  return (
    <span className="fd-av fd-av-ar" aria-hidden="true" dir="rtl" style={{ ...style, background: tint ?? tintOf(person.id), fontSize: size < 80 ? Math.max(10, size * (round ? 0.22 : 0.3)) : size * 0.19 }}>
      {/* Small tiles show the name's last word (the family name), as a contact shows initials; large ones the whole name. */}
      {size < 80 ? <FitAr text={person.name.trim().split(/\s+/).pop()!} /> : person.name}
    </span>
  )
}

/**
 * Tapping a reciter opens his surahs straight away, in his most complete studio recording; when he has more
 * than one, a switcher at the top of that list chooses between them. Taraweeh are reached from the Makkah
 * and Madinah cards. An imam with no studio recording opens the Ramadans he led, as there is nothing else to show.
 */
/** His fullest recording; of two as full, the one in Hafs, which is what the pages are printed in. */
export const fullest = (rs: Reciter[]) => [...rs].sort((a, b) => b.surahs.filter((x) => x.url).length - a.surahs.filter((x) => x.url).length || Number(!isHafs(a)) - Number(!isHafs(b)))[0]
const personLink = (p: Person) => {
  if (p.studio.length) return `#/2/reciter/${encodeURIComponent(fullest(p.studio).id)}`
  const mk = p.seasons.filter((x) => x.place === 'makkah').length
  const place: Place = mk >= p.seasons.length - mk ? 'makkah' : 'madinah'
  return `#/2/library/${place}?imam=${encodeURIComponent(p.id)}`
}
export const ramadanHref = (place: Place, year: number, q: { imam?: string; s?: number } = {}) => {
  const qs = new URLSearchParams()
  if (q.imam) qs.set('imam', q.imam)
  if (q.s) qs.set('s', String(q.s))
  const tail = qs.toString()
  return `#/2/ramadan/${place}/${year}${tail ? '?' + tail : ''}`
}

const TABS = ['makkah', 'madinah', 'studio'] as const
export type LibTab = (typeof TABS)[number]
// Not 'v2-lib-tab', which holds Makkah for everyone who only opened Listen: the flowers are met first, then the tab chosen is kept.
const TAB_KEY = lsKey('v2-listen-tab')
export const lastLibTab = (): LibTab => {
  const t = localStorage.getItem(TAB_KEY)
  return (TABS as readonly string[]).includes(t ?? '') ? (t as LibTab) : 'studio'
}

// ——— Library: Makkah | Madinah | Studio ———

export function LibraryHub({ tab, imam, people, byId, player }: { tab: LibTab; imam?: string; people: Person[]; byId: Map<string, Reciter>; player: Player }) {
  useEffect(() => lsPut(TAB_KEY, tab), [tab])
  return (
    <div className="sh-pad fd">
      <div className="fd-top">
        <Back />
        <h1 className="sh-h1">Listen</h1>
        <a className="fd-search press" href="#/2/search">
          <SearchIcon />
          Reciter, year or surah
        </a>
      </div>
      <Glass radius={23} className="tm-seg fd-seg" data-glass-host="" role="tablist" aria-label="Where">
        <Lens value={tab} />
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => replaceHash(`#/2/library/${t}`)}>
            {tab === t && <LensOn />}
            {t === 'studio' ? 'Studio' : PLACE_SHORT[t]}
          </button>
        ))}
      </Glass>
      <div key={tab} className="fd-tab">
        {tab === 'studio' ? <Studio people={people} byId={byId} player={player} /> : <Mosque key={tab} place={tab} imam={imam} people={people} byId={byId} player={player} />}
      </div>
    </div>
  )
}

/**
 * False as a tab is first drawn, true once it has been: what lies below the screen is built then, in pieces, and Listen's switch
 * is not held up by it. Come back to, a screen is whole at once, for its scroll to be put back.
 */
function useLater() {
  const [on, setOn] = useState(() => document.documentElement.hasAttribute('data-back'))
  useEffect(() => {
    if (on) return
    let at = requestAnimationFrame(() => (at = requestAnimationFrame(() => startTransition(() => setOn(true)))))
    return () => cancelAnimationFrame(at)
  }, [on])
  return on
}
/** As many faces as the first screen can hold. */
const firstFaces = () => (innerWidth < 700 ? 8 : 30)

/** The mosque tab, optionally narrowed to the Ramadans one imam led. Taraweeh live here, not on a reciter's page. */
function Mosque({ place, imam, people, byId, player }: { place: Place; imam?: string; people: Person[]; byId: Map<string, Reciter>; player: Player }) {
  const later = useLater()
  const here = (p: Person) => p.seasons.filter((s) => s.place === place).length
  const imams = people.filter((p) => here(p) > 0).sort((a, b) => here(b) - here(a))
  const chosen = imams.find((p) => p.id === imam)
  const led = new Set(chosen?.seasons.filter((s) => s.place === place).map((s) => s.year))
  const rows = yearRows(place).filter((r) => byId.has(`${placeRoute(place)}-${r.year}`) && (!chosen || led.has(r.year)))
  return (
    <>
      <div className="hr rg-lib" data-city={place === 'makkah' ? 'mk' : 'md'}>
        <YearScroll key={`${place}-${chosen?.id}`} place={place} has={(y) => byId.has(`${placeRoute(place)}-${y}`)} led={chosen ? led : undefined} imam={chosen?.id} player={player} />
        {!chosen && <WhoLed key={`who-${place}`} place={place} people={people} has={(y) => byId.has(`${placeRoute(place)}-${y}`)} />}
      </div>
      <h2 className="sh-h2">The imams</h2>
      <div className="fd-strip">
        {(later ? imams : imams.slice(0, firstFaces())).map((p) => (
          <a
            key={p.id}
            className={`fd-face press${chosen?.id === p.id ? ' on' : ''}`}
            href={p.studio.length ? personLink(p) : chosen?.id === p.id ? `#/2/library/${place}` : `#/2/library/${place}?imam=${encodeURIComponent(p.id)}`}
            aria-current={chosen?.id === p.id ? 'true' : undefined}
          >
            <Avatar person={p} size={68} />
            <span className="fd-face-name"><Name text={p.nameEn} /></span>
            <span className="fd-face-sub">
              {ramadans(here(p))}
            </span>
          </a>
        ))}
      </div>
      {chosen ? (
        <div className="fd-led">
          <h2 className="sh-h2">
            Led by <Name text={chosen.nameEn} /> · {rows.length}
          </h2>
          <a className="fd-clear press" href={`#/2/library/${place}`}>
            Show all
          </a>
        </div>
      ) : (
        later && <OneSurah place={place} byId={byId} />
      )}
      <div className="fd-years">
        {(chosen ? rows : []).map((r) => (
          <a key={r.year} className="fd-year press" href={ramadanHref(place, r.year, chosen ? { imam: chosen.id } : undefined)}>
            <b>{r.ce ?? r.year}</b>
            <span>{r.year} AH</span>
            <span className="fd-year-who">{r.imams.length === 1 ? (imamName(r.imams[0]) ?? '') : r.imams.length ? `${r.imams.length} imams` : ''}</span>
          </a>
        ))}
      </div>
    </>
  )
}

/** One surah through the years: the slider finds a Ramadan, this finds a surah in all of them. */
function OneSurah({ place, byId }: { place: Place; byId: Map<string, Reciter> }) {
  const [q, setQ] = useState('')
  const count = useMemo(() => {
    const n = new Map<number, number>()
    for (const { year } of yearRows(place)) for (const x of byId.get(`${placeRoute(place)}-${year}`)?.surahs ?? []) if (x.url) n.set(x.surah, (n.get(x.surah) ?? 0) + 1)
    return n
  }, [place, byId])
  const list = searchSurahs(surahMeta, q).map((m) => m.surah).filter((n) => count.has(n))
  return (
    <section>
      <h2 className="sh-h2">One surah, every Ramadan</h2>
      <input className="sh-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Surah name or number" aria-label="Surah name or number" />
      {list.length ? (
        <div className="fd-strip fd-ones">
          {list.map((n) => (
            <a key={n} className="fd-one press" href={`#/2/library/${n}`}>
              <b dir="rtl">{plainAr(meta(n).name)}</b>
              <span>{meta(n).nameEn}</span>
              <span>{ramadans(count.get(n)!)}</span>
            </a>
          ))}
        </div>
      ) : (
        <p className="sh-sub">No surah found. Try its number.</p>
      )}
    </section>
  )
}

const PLAYED_KEY = lsKey('v2-recent-played')
/** The studio recordings played most recently, newest first (ids only; daily prayers are not kept). */
export const readPlayed = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(PLAYED_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
export const notePlayed = (id: string) => lsPut(PLAYED_KEY, JSON.stringify([id, ...readPlayed().filter((x) => x !== id)].slice(0, 12)))

const FILTERS = [
  ['all', 'All'],
  ['haramain', 'Haramain imams'],
  ['complete', 'Complete'],
  ['murattal', 'Murattal'],
  ['mujawwad', 'Mujawwad'],
  ['teaching', 'Teaching'],
  ['saved', 'Downloaded'],
] as const
type Filter = (typeof FILTERS)[number][0]
/** A recording's style, from the name its publisher gave it; most say nothing and are the usual murattal. */
export const styleOf = (r: Pick<Reciter, 'tagEn' | 'mushafEn'>) => {
  const n = `${r.tagEn ?? ''} ${r.mushafEn ?? ''}`.toLowerCase()
  return /mujawwad/.test(n) ? 'mujawwad' : /mu'allim|teaching/.test(n) ? 'teaching' : 'murattal'
}

const ORDER_KEY = lsKey('v2-reciter-order')
const orderNow = (): Order => ORDERS.find(([k]) => k === localStorage.getItem(ORDER_KEY))?.[0] ?? 'name'

/** Surahs or reciters: the side last chosen is there when come back to. */
let side: 'surahs' | 'reciters' = 'surahs'

function Studio({ people, byId, player }: { people: Person[]; byId: Map<string, Reciter>; player: Player }) {
  const [by, setBy] = useState(side)
  const choose = (x: typeof side) => setBy((side = x))
  const flowers = useFlowers(player, byId, readPlayed())
  const later = useLater()
  const [f, setF] = useState<Filter>('all')
  const gen = useDownloads()
  const [saved, setSaved] = useState<Set<string> | null>(null)
  useEffect(() => {
    if (f !== 'saved') return
    let on = true
    listDownloaded().then(
      (l) => on && setSaved(new Set(l.filter((x) => !x.partial).map((x) => x.reciterId))),
      () => on && setSaved(new Set()),
    )
    return () => {
      on = false
    }
  }, [f, gen])
  const [order, setOrder] = useState(orderNow)
  const all = people.filter((p) => p.studio.length)
  const count = countOf
  const keep = (p: Person) =>
    f === 'all' ||
    (f === 'murattal' || f === 'mujawwad' || f === 'teaching' ? p.studio.some((r) => styleOf(r) === f) : false) || (f === 'haramain' ? p.seasons.length > 0 || !!profileOf(p.id) : f === 'complete' ? count(p) >= 114 : !!saved?.size && p.studio.some((r) => saved.has(r.id)))
  const groups = inOrder(all.filter(keep), order, readPlayed())
  const list = groups.flatMap((x) => x.people)
  const recent = f === 'all' && order !== 'recent' ? [...new Set(readPlayed().map((id) => all.find((p) => p.studio.some((r) => r.id === id))).filter((p): p is Person => !!p))].slice(0, 8) : []
  const words = (
    <div className="fl-words" role="group" aria-label="Choose by">
      <button aria-pressed={by === 'surahs'} onClick={() => choose('surahs')}>Surahs</button>
      <button aria-pressed={by === 'reciters'} onClick={() => choose('reciters')}>Reciters</button>
    </div>
  )
  if (by === 'surahs')
    return (
      <>
        <Lately {...flowers} />
        {words}
        <AllSurahs {...flowers} player={player} onVoice={() => choose('reciters')} />
      </>
    )
  return (
    <>
      {words}
      <label className="fl-voice fd-order press">
        <span>Sort</span> <b>{ORDERS.find(([k]) => k === order)![1]}</b>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 9.500 12 4.500l5 5M7 14.500l5 5 5-5" />
        </svg>
        <select
          aria-label={t('Sort')}
          value={order}
          onChange={(e) => {
            lsPut(ORDER_KEY, e.target.value)
            haptic('selection')
            setOrder(e.target.value as Order)
          }}
        >
          {ORDERS.map(([k, label]) => (
            <option key={k} value={k}>
              {t(label)}
            </option>
          ))}
        </select>
      </label>
      <div className="fd-chips" role="group" aria-label="Show">
        {FILTERS.map(([k, label]) => (
          <button key={k} className={`fd-chip press${f === k ? ' on' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>
            {label}
          </button>
        ))}
      </div>
      {recent.length > 0 && (
        <>
          <h2 className="sh-h2">Recently played</h2>
          <div className="fd-strip">
            {recent.map((p) => (
              <a key={p.id} className="fd-face press" href={personLink(p)}>
                <Avatar person={p} size={68} />
                <span className="fd-face-name">
                  <Name text={p.nameEn} />
                </span>
              </a>
            ))}
          </div>
          {groups.length < 2 && <h2 className="sh-h2">Every reciter</h2>}
        </>
      )}
      {f === 'saved' && saved === null ? (
        <p className="fd-empty" role="status">Looking at this device's downloads…</p>
      ) : list.length === 0 ? (
        <p className="fd-empty">
          {f === 'saved' ? 'Nothing is downloaded on this device yet. In the player, the arrow at the top right saves a surah for offline listening.' : 'No reciter matches this filter.'}
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.title}>
            {g.title && <h2 className="sh-h2">{t(g.title)}</h2>}
            <div className="fd-grid">
              {(later ? g.people : g.people.filter((p) => list.indexOf(p) < firstFaces())).map((p) => {
                const n = count(p)
                return (
                  <a key={p.id} className="fd-card press" href={personLink(p)}>
                    <Avatar person={p} size={148} round={false} />
                    <b>
                      <Name text={p.nameEn} />
                    </b>
                    <span>{p.studio.length > 1 ? `${p.studio.length} recordings` : n >= 114 ? 'Complete · 114' : `${n} of 114`}</span>
                  </a>
                )
              })}
            </div>
          </section>
        ))
      )}
    </>
  )
}

// ——— One Ramadan: its imams, then every surah with who read it ———

export function RamadanPage({ place, year, imam, focus, people, byId, player }: { place: Place; year: number; imam?: string; focus?: number; people: Person[]; byId: Map<string, Reciter>; player: Player }) {
  const reciter = byId.get(`${placeRoute(place)}-${year}`)
  const row = yearRows(place).find((r) => r.year === year)
  const [q, setQ] = useState('')
  const views = useMemo(() => (reciter ? buildView(reciter, surahMeta).filter((v) => v.released) : []), [reciter])
  useEffect(() => {
    if (focus) document.getElementById(`fd-s${focus}`)?.scrollIntoView({ block: 'center' })
  }, [focus])
  const saved = useSaved(`${placeRoute(place)}-${year}`)
  const [tool, setTool] = useState<'save' | 'find' | null>(null)
  // A download under way always shows how far it is.
  const saving = useQueue(`${placeRoute(place)}-${year}`).left.length > 0 || tool === 'save'
  if (!reciter || !row) return <p className="sh-pad">This Ramadan is not in the archive.</p>

  const twin: Place = place === 'makkah' ? 'madinah' : 'makkah'
  const started = player.now?.reciter.id === reciter.id
  const imamIds = [...new Set([...row.imams, ...views.flatMap((v) => voicesOf(place, year, v.surah))])]
  const imams = imamIds.map((id) => people.find((p) => p.id === id)).filter((p): p is Person => !!p)
  const setImam = (id?: string) => replaceHash(ramadanHref(place, year, { imam: id }))
  // Filtering by imam needs per-surah voices; a year without them names its imams only on the header.
  const perSurah = views.some((v) => voicesOf(place, year, v.surah).length)
  let list = imam && perSurah ? views.filter((v) => voicesOf(place, year, v.surah).includes(imam)) : views
  if (q.trim()) {
    const hit = new Set(searchSurahs(list, q).map((v) => v.surah))
    list = list.filter((v) => hit.has(v.surah))
  }

  return (
    <div className="fd">
      <div className="tm-head">
        <Back to={`#/2/library/${place}`} />
        <span className="h-eyebrow">{PLACE_NAME[place]}</span>
        <h1 className="sh-h1">
          Ramadan {row.ce ?? year}
        </h1>
        <p className="sh-sub">
          {year} AH · {views.length} of 114 surahs{imams.length ? ` · ${imams.length} ${imams.length === 1 ? 'imam' : 'imams'}` : ''}
        </p>
        <div className="fd-acts">
          {views[0] && (
            <button className="fd-go press" data-warm={views[0].url ?? undefined} onClick={() => (started ? player.toggle() : void player.play(reciter, views[0].surah))}>
              {started && player.playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
              {started && player.playing ? 'Pause' : 'Play'}
            </button>
          )}
          <button className="fd-act press" aria-expanded={saving} aria-label="Download for offline listening" title="Download" onClick={() => setTool(tool === 'save' ? null : 'save')}>
            <ArrowDown size={22} />
          </button>
          <button
            className="fd-act press"
            aria-expanded={tool === 'find'}
            aria-label="Find a surah"
            title="Find a surah"
            onClick={() => {
              setQ('')
              setTool(tool === 'find' ? null : 'find')
            }}
          >
            <SearchIcon />
          </button>
        </div>
        {saving && <SaveAll reciter={reciter} />}
        {tool === 'find' && (
          <input className="sh-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Surah name or number" aria-label="Find a surah in this Ramadan" />
        )}
        {imams.length > 0 && (
          <div className="fd-strip fd-imams" role="group" aria-label="Imams this Ramadan">
            {imams.map((p) => {
              const face = (
                <>
                  <Avatar person={p} size={56} />
                  <span className="fd-face-name">
                    <Name text={p.nameEn} />
                  </span>
                </>
              )
              // A tap shows only his surahs; the same tap again shows all of them.
              return perSurah && imams.length > 1 ? (
                <button key={p.id} className={`fd-face press${imam === p.id ? ' on' : ''}`} aria-pressed={imam === p.id} onClick={() => setImam(imam === p.id ? undefined : p.id)}>
                  {face}
                </button>
              ) : (
                <a key={p.id} className="fd-face press" href={personLink(p)}>
                  {face}
                </a>
              )
            })}
          </div>
        )}
      </div>
      <ul className="sh-list fd-surahs">
        {list.map((v) => {
          const on = player.now?.reciter.id === reciter.id && player.now.view.surah === v.surah
          const who = voicesOf(place, year, v.surah)
            .map((id) => imamName(id))
            .filter(Boolean)
            .join(' and ')
          const secs = surahSeconds(place, year, v.surah)
          return (
            <li key={v.surah} id={`fd-s${v.surah}`} className="sv-row">
              <button className={`sh-item sh-surah press${on ? ' on' : ''}${focus === v.surah ? ' fd-focus' : ''}`} data-warm={v.url ?? undefined} onClick={() => (on ? player.toggle() : void player.play(reciter, v.surah))}>
                <span className="sh-num">{v.surah}</span>
                <span className="sh-surah-text">
                  <b>{v.nameEn}</b>
                  <span className="sh-sub">{[who, secs ? fmt(secs) : ''].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="sh-item-ar" dir="rtl">
                  {plainAr(v.name)}
                </span>
                {on && <span className="sh-eq" aria-label={player.playing ? 'Playing' : 'Paused'} data-on={player.playing} />}
              </button>
              <SaveOne reciter={reciter} surah={v.surah} name={v.nameEn} saved={!!saved?.has(v.surah)} />
            </li>
          )
        })}
        {list.length === 0 && <p className="tm-empty">No surah here matches.</p>}
      </ul>
      {byId.has(`${placeRoute(twin)}-${year}`) && (
        <a className="fd-twin press" href={ramadanHref(twin, year, focus ? { s: focus } : undefined)}>
          The same Ramadan in {PLACE_SHORT[twin]}
        </a>
      )}
    </div>
  )
}

// ——— A person: studio recordings and every Ramadan they led ———

export function PersonPage({ person }: { person: Person }) {
  // Studio recordings only: Taraweeh are reached from the Makkah and Madinah cards.
  return (
    <div className="sh-pad fd">
      <Back to="#/2/library" />
      <div className="fd-hero">
        <Avatar person={person} size={112} />
        <div>
          <h1 className="sh-h1"><Name text={person.nameEn} /></h1>
          <p className="fd-hero-ar" dir="rtl">
            {person.name}
          </p>
          <p className="sh-sub">
            {person.studio.length
              ? `${person.studio.length} studio ${person.studio.length === 1 ? 'recording' : 'recordings'}`
              : 'No studio recording yet'}
          </p>
          {profileOf(person.id) && (
            <a className="fd-chip press" href={`#/2/imam/${profileOf(person.id)}`}>
              Biography and this week's prayers
            </a>
          )}
        </div>
      </div>
      {person.studio.length > 0 && (
        <>
          <h2 className="sh-h2">Studio</h2>
          <ul className="sh-list">
            {person.studio.map((r) => {
              const n = r.surahs.filter((s) => s.url).length
              return (
                <li key={r.id}>
                  <a className="sh-item press" href={`#/2/reciter/${encodeURIComponent(r.id)}`}>
                    <b>{r.tagEn ?? r.mushafEn ?? 'Full mushaf'}</b>
                    <span className="sh-sub">{n >= 114 ? 'All 114 surahs' : `${n} of 114 surahs`}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

// ——— Search everything ———

/** The last searches that led somewhere (a result was opened), newest first, on this device only. */
const RECENT_KEY = lsKey('v2-recent-searches')
const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : []
  } catch {
    return []
  }
}
const TRY = ['sudais', 'السديس', '2019', 'ramadan 1440 madinah', 'sudais 2019', 'mulk makkah']

const STOP = new Set(['the', 'and', 'for', 'who', 'you', 'are', 'his', 'was', 'with', 'that', 'this', 'from', 'they', 'them', 'not', 'but', 'have', 'has'])
/** Words of an English search worth matching on: three letters or more, common ones dropped. */
export const meaningWords = (q: string) =>
  /[a-z]{3}/i.test(q) && !/[\u0600-\u06ff]/.test(q)
    ? q
        .toLowerCase()
        .split(/[^a-z']+/)
        .filter((w) => w.length >= 3 && !STOP.has(w))
    : []

/** Ayahs whose Saheeh International rendering holds every word searched for. */
function useMeaning(q: string) {
  const [hits, setHits] = useState<{ ref: string; text: string; page: number }[]>([])
  useEffect(() => {
    const words = meaningWords(q)
    if (!words.length) return setHits([])
    let live = true
    const t = setTimeout(async () => {
      const tr = await loadTranslation('en-sahih')
      if (!tr || !live) return
      const found: { ref: string; text: string }[] = []
      for (const [s, ayahs] of Object.entries(tr)) {
        ayahs.forEach((text, i) => {
          const low = text.toLowerCase()
          if (found.length < 20 && words.every((w) => low.includes(w))) found.push({ ref: `${s}:${i + 1}`, text })
        })
        if (found.length >= 20) break
      }
      const pages = await Promise.all(found.map((f) => pageForKey(`${f.ref}:1`)))
      if (live) setHits(found.map((f, i) => ({ ...f, page: pages[i] ?? 1 })))
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])
  return hits
}

const PRAYER_AR: Record<string, string> = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء', jumuah: 'الجمعة', taraweeh: 'التراويح', tahajjud: 'التهجد', eid: 'العيد' }
const fold = (t: string) => t.toLowerCase().replace(/[ʻʿ'’\u064B-\u0652]/g, '').replace(/^ال/, '')
/** Prayers and the Haramain's own imams (haramain.info profiles not already among the app's people), either script. */
function searchPrayers(q: string, people: Person[]) {
  const words = q.split(/\s+/).map(fold).filter((w) => w.length >= 3)
  if (!words.length) return { prayers: [] as string[], imams: [] as string[] }
  const hit = (...names: string[]) => words.some((w) => names.some((n) => fold(n).split(/\s+/).some((x) => x.startsWith(w) || fold(n).startsWith(w))))
  const prayers = Object.keys(PRAYER_AR).filter((k) => hit(k, PRAYER_NAME[k], PRAYER_AR[k]))
  const shown = new Set(people.map((p) => p.id))
  const imams = Object.keys(IMAMS).filter((k) => !(IMAMS[k].roster && shown.has(IMAMS[k].roster!)) && words.every((w) => [IMAMS[k].fullName, IMAMS[k].nameAr, IMAMS[k].short].some((n) => fold(n).split(/\s+/).some((x) => x.startsWith(w)))))
  return { prayers, imams: imams.slice(0, 8) }
}

/** A result with the letters searched for lit. Arabic is matched without its vowel marks elsewhere, so only plain matches light here. */
function Lit({ text, q }: { text: string; q: string }) {
  const words = q.trim().split(/\s+/).filter((w) => w.length > 1)
  if (!words.length) return <>{text}</>
  const parts = text.split(new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi'))
  return <>{parts.map((x, i) => (i % 2 ? <mark key={i}>{x}</mark> : x))}</>
}

/** Who leads the next prayer in each city, before anything is typed. */
function NextImams() {
  const { feed } = useHaramain()
  const now = useMinute()
  const next = (['mk', 'md'] as const).map((c) => ({ c, ...todayStrip(feed, c, now).next })).filter((x) => x.imam && IMAMS[x.imam])
  if (!next.length) return null
  return (
    <>
      <h2 className="sh-h2">Leading next</h2>
      <ul className="sh-list">
        {next.map((x) => (
          <li key={x.c}>
            <a className="sh-item fd-person press" href={`#/2/imam/${x.imam}`}>
              <Avatar person={{ id: x.imam!, name: IMAMS[x.imam!].nameAr, photo: null, frame: null }} size={64} />
              <span className="sh-surah-text">
                <b>{IMAMS[x.imam!].title}</b>
                <span className="sh-sub">
                  {x.name} in {CITY_NAME[x.c]}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

export function SearchAll({ people, onPlay }: { people: Person[]; onPlay: (surah: number) => void }) {
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState(readRecent)
  const r = useMemo(() => searchAll(q, people), [q, people])
  const meaning = useMeaning(q)
  const pr = useMemo(() => searchPrayers(q, r.people), [q, r.people])
  const remember = () => {
    const t = q.trim()
    if (!t) return
    const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6)
    lsPut(RECENT_KEY, JSON.stringify(next))
  }
  const s = r.surahs[0]?.surah
  const empty = q.trim() && !r.people.length && !r.ramadans.length && !r.surahs.length && !meaning.length && !pr.prayers.length && !pr.imams.length
  return (
    <div className="sh-pad fd fd-find" onClickCapture={(e) => (e.target as Element).closest('a') && remember()}>
      <Back />
      <h1 className="sh-h1">Search</h1>
      <input className="sh-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Reciter, year, surah or a word" aria-label="Search reciters, Ramadans, surahs and the meaning" autoFocus />
      {!q.trim() && (
        <a className="fd-who press" href="#/2/who">
          Who is reciting?
          <span>Hear a voice, find the reciter</span>
        </a>
      )}
      {!q.trim() && recent.length > 0 && (
        <>
          <div className="fd-led">
            <h2 className="sh-h2">Recent</h2>
            <button
              className="fd-clear press"
              onClick={() => {
                localStorage.removeItem(RECENT_KEY)
                setRecent([])
              }}
            >
              Clear
            </button>
          </div>
          <div className="fd-chips">
            {recent.map((t) => (
              <button key={t} className="fd-chip press" onClick={() => setQ(t)} dir="auto">
                {t}
              </button>
            ))}
          </div>
        </>
      )}
      {!q.trim() && <NextImams />}
      {!q.trim() && (
        <>
          <p className="sh-sub">Names in English or Arabic, a year (2019 or 1440), a mosque, a surah, in any order.</p>
          <div className="fd-chips">
            {TRY.map((t) => (
              <button key={t} className="fd-chip press" onClick={() => setQ(t)} dir="auto">
                {t}
              </button>
            ))}
          </div>
        </>
      )}
      {empty && <p className="tm-empty">Nothing matches “{q.trim()}”.</p>}
      {r.people.length > 0 && (
        <>
          <h2 className="sh-h2">People</h2>
          <ul className="sh-list">
            {r.people.slice(0, 12).map((p) => (
              <li key={p.id}>
                <a className="sh-item fd-person press" href={personLink(p)}>
                  <Avatar person={p} size={64} />
                  <span className="sh-surah-text">
                    <b><Lit text={p.nameEn} q={q} /></b>
                    <span className="sh-sub">
                      {[p.seasons.length ? ramadans(p.seasons.length) : '', p.studio.length ? 'Studio' : ''].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="sh-item-ar" dir="rtl">
                    {p.name}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {r.surahs.length > 0 && (
        <>
          <h2 className="sh-h2">Surahs</h2>
          <ul className="sh-list">
            {r.surahs.map((m) => (
              <li key={m.surah} className="fd-playable">
                <a className="sh-item sh-surah press" href={`#/2/surah/${m.surah}`}>
                  <span className="sh-num">{m.surah}</span>
                  <span className="sh-surah-text">
                    <b><Lit text={m.nameEn} q={q} /></b>
                    <span className="sh-sub"><Lit text={glossOf(m)} q={q} /></span>
                  </span>
                  <span className="sh-item-ar" dir="rtl">
                    {plainAr(m.name)}
                  </span>
                </a>
                <button className="fd-play press" onClick={() => (remember(), onPlay(m.surah))} aria-label={`Play ${m.nameEn}`}>
                  <PlayIcon size={16} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {r.timeMachine && (
        <a className="sh-link" href={`#/2/library/${r.timeMachine.surah}/${r.timeMachine.place}`}>
          {meta(r.timeMachine.surah).nameEn} in every Ramadan at {PLACE_NAME[r.timeMachine.place]}
        </a>
      )}
      {r.ramadans.length > 0 && (
        <>
          <h2 className="sh-h2">Years</h2>
          <ul className="sh-list">
            {r.ramadans.slice(0, 40).map((x) => (
              <li key={`${x.place}-${x.year}`}>
                <a className="sh-item press" href={ramadanHref(x.place, x.year, { imam: r.people[0]?.id, s })}>
                  <b>
                    {PLACE_NAME[x.place]} · Ramadan {x.ce ?? x.year}
                  </b>
                  <span className="sh-sub">
                    {x.year} AH
                    {s ? ` · ${meta(s).nameEn}` : x.imams.length ? ` · ${x.imams.length === 1 ? imamName(x.imams[0]) : `${x.imams.length} imams`}` : ''}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {(pr.prayers.length > 0 || pr.imams.length > 0) && (
        <>
          <h2 className="sh-h2">Prayers</h2>
          <ul className="sh-list">
            {pr.prayers.map((k) => (
              <li key={k}>
                <a className="sh-item press" href="#/2/salah">
                  <b>{PRAYER_NAME[k]} in the Haramain</b>
                  <span className="sh-sub">The latest days, Makkah and Madinah, with who led each</span>
                </a>
              </li>
            ))}
            {pr.imams.map((k) => (
              <li key={k}>
                <a className="sh-item press" href={`#/2/imam/${k}`}>
                  <b>{IMAMS[k].fullName}</b>
                  <span className="sh-sub">
                    {IMAMS[k].current ? 'Leads prayers at ' : 'Led prayers at '}
                    {MOSQUE_NAME[IMAMS[k].mosque]}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {meaning.length > 0 && (
        <>
          <h2 className="sh-h2">In the meaning</h2>
          <p className="sh-sub">Saheeh International, via Tanzil. A translation of the meaning, not the Quran itself.</p>
          <ul className="sh-list">
            {meaning.map((m) => (
              <li key={m.ref}>
                <a className="sh-item fd-meaning press" href={`#/2/mushaf/${m.page}`}>
                  <b>
                    {meta(Number(m.ref.split(':')[0])).nameEn} {m.ref}
                  </b>
                  <span className="sh-sub"><Lit text={m.text} q={meaningWords(q).join(' ')} /></span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
