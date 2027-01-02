import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { haptic } from '../native/shell'
import { buildView, surahMeta } from '../catalog/load'
import { searchSurahs } from '../catalog/search'
import { Glass } from './glass'
import { usePlayTime } from './playTime'
import { askedFor, moved, shuffled, upNext } from './playOrder'
import { Sheet } from './Sheet'
import { useLang } from './words'
import { PauseIcon, plainAr, placeOf, PlayIcon, yearOf, type Player } from './screens/common'

/** The height of a row, in the styles too. */
const ROW = 64
/** The recording whose order was shuffled here. */
let mixed = ''

const Ic = ({ d, size = 22 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)
export const REPEAT = 'M17 2.5 20.5 6 17 9.5M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5 3.5 18 7 14.5M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5'
const SHUFFLE = 'M17 3.5 20.5 7 17 10.5M17 13.5l3.5 3.5-3.5 3.5M3.5 7h3c5.5 0 5.5 10 11 10h3M3.5 17h3c1.7 0 2.9-1 3.8-2.300M20.5 7h-3c-1.7 0-2.9 1-3.8 2.3'

/** How far the surah has been heard, along the foot of its row. */
function Along() {
  const { t, d } = usePlayTime()
  return <i className="un-along" style={{ '--p': d ? Math.min(1, t / d) : 0 } as CSSProperties} aria-hidden="true" />
}

/** What goes on playing: this surah, what comes after it in the order it will play, and the rest of the recording. */
export function UpNext({ player, place, onClose }: { player: Player; place: boolean; onClose: () => void }) {
  const now = player.now!
  const arabic = useLang() === 'ar'
  const { asked, setAsked } = player
  const [q, setQ] = useState('')
  const at = placeOf(now.reciter.id)
  const views = buildView(now.reciter, surahMeta).filter((v) => v.released)
  const all = views.map((v) => v.surah)
  const cur = now.view.surah
  const next = upNext(all, cur, asked)
  const rest = all.filter((n) => n !== cur && !next.includes(n))
  const isMixed = mixed === now.reciter.id && asked.length > 0

  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null)
  const held = useRef<{ y0: number; y: number; scroll0: number; box: HTMLElement | null; raf: number; from: number } | null>(null)
  const reorder = (from: number, to: number) => {
    if (from !== to) setAsked(askedFor(all, cur, moved(next, from, to)))
  }
  const track = () => {
    const h = held.current
    if (!h) return
    if (h.box) {
      // Near an edge of the list it goes on by itself, faster the nearer.
      const b = h.box.getBoundingClientRect()
      const by = h.y < b.top + 70 ? h.y - b.top - 70 : h.y > b.bottom - 70 ? h.y - b.bottom + 70 : 0
      if (by) h.box.scrollTop += by / 7
    }
    const dy = h.y - h.y0 + (h.box ? h.box.scrollTop - h.scroll0 : 0)
    const to = Math.max(0, Math.min(next.length - 1, h.from + Math.round(dy / ROW)))
    setDrag((d) => {
      if (d && d.to !== to) haptic('selection')
      return d && d.to === to && d.dy === dy ? d : { from: h.from, to, dy }
    })
    h.raf = requestAnimationFrame(track)
  }
  const grab = (from: number) => (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const box = e.currentTarget.closest<HTMLElement>('.sh-sheet-body')
    held.current = { y0: e.clientY, y: e.clientY, scroll0: box?.scrollTop ?? 0, box, raf: 0, from }
    haptic('selection')
    setDrag({ from, to: from, dy: 0 })
    held.current.raf = requestAnimationFrame(track)
  }
  const drop = (keep: boolean) => {
    const h = held.current
    if (!h) return
    cancelAnimationFrame(h.raf)
    held.current = null
    if (keep && drag) reorder(drag.from, drag.to)
    setDrag(null)
  }
  const shift = (i: number) => {
    if (!drag) return 0
    if (i === drag.from) return drag.dy
    if (i > drag.from && i <= drag.to) return -ROW
    if (i < drag.from && i >= drag.to) return ROW
    return 0
  }

  const row = (n: number, i = -1) => {
    const x = views.find((v) => v.surah === n)
    if (!x) return null
    const queued = asked.indexOf(n) >= 0
    const on = n === cur
    return (
      // After a shuffle a surah can come twice: once where it was put, and again as the Mushaf's order goes on from the last.
      <li key={i >= 0 && next.indexOf(n) !== i ? `${n}-${i}` : n} className={`pl-q un-row${on ? ' on' : ''}${drag?.from === i && i >= 0 ? ' held' : ''}`} style={i >= 0 && drag ? { transform: `translateY(${shift(i)}px)` } : undefined}>
        <button
          className="un-go press"
          aria-current={on || undefined}
          aria-label={on ? (player.playing ? 'Pause' : 'Play') : undefined}
          onClick={() => {
            if (on) return player.toggle()
            onClose()
            void player.play(now.reciter, n)
          }}
        >
          <span className="un-n">{n}</span>
          <span className="un-id">
            <b>
              {x.nameEn}
              {!arabic && (
                <span dir="rtl" lang="ar">
                  {plainAr(x.name)}
                </span>
              )}
            </b>
            {((place && x.voiceEn) || !arabic) && <small>{(place && x.voiceEn) || surahMeta[n - 1].translation}</small>}
          </span>
          {on && <span className="un-pp">{player.playing ? <PauseIcon size={20} w={4.2} /> : <PlayIcon size={20} />}</span>}
        </button>
        {!on && (
          <button className="pl-q-next press" aria-pressed={queued} aria-label={queued ? `Take ${x.nameEn} off the list` : `Play ${x.nameEn} next`} onClick={() => setAsked(queued ? asked.filter((a) => a !== n) : [...asked, n])}>
            <Ic d={queued ? 'M6 12h12' : 'M6 12h12M12 6v12'} size={20} />
          </button>
        )}
        {i >= 0 && (
          <button
            className="un-grip"
            aria-label={`Move ${x.nameEn}`}
            onPointerDown={grab(i)}
            onPointerMove={(e) => void (held.current && (held.current.y = e.clientY))}
            onPointerUp={() => drop(true)}
            onPointerCancel={() => drop(false)}
            onKeyDown={(e) => {
              const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
              if (!by || !(i + by in next)) return
              e.preventDefault()
              reorder(i, i + by)
            }}
          >
            <Ic d="M5 9h14M5 15h14" />
          </button>
        )}
        {on && <Along />}
      </li>
    )
  }
  const found = q.trim() ? searchSurahs(views, q).map((v) => v.surah) : null
  return (
    <Sheet label="Surahs and what plays next" onClose={onClose}>
      <div className="un-head">
        <div>
          <h2 className="h-h2">Continue playing</h2>
          <a className="press" href={at ? `#/2/ramadan/${at}/${yearOf(now.reciter.id)}` : `#/2/reciter/${now.reciter.id}`}>
            {at ? 'All of this Ramadan' : now.reciter.nameEn}
          </a>
        </div>
        <button
          className={`un-b press${isMixed ? ' on' : ''}`}
          aria-pressed={isMixed}
          aria-label="Shuffle"
          onClick={() => {
            haptic('selection')
            mixed = isMixed ? '' : now.reciter.id
            setAsked(isMixed ? [] : shuffled(all.filter((n) => n !== cur)))
          }}
        >
          <Ic d={SHUFFLE} />
        </button>
        <button className={`un-b press${player.loop ? ' on' : ''}`} aria-pressed={player.loop} aria-label="Repeat this surah" onClick={() => (haptic('selection'), player.setLoop(!player.loop))}>
          <Ic d={REPEAT} />
        </button>
      </div>
      <Glass radius={24} className="un-find">
        <Ic d="M10.8 4.500a6.3 6.3 0 1 0 0 12.6 6.3 6.3 0 0 0 0-12.600M15.5 15.500l4.5 4.5" size={20} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Surah name or number" aria-label="Surah name or number" />
      </Glass>
      {found ? (
        <ol className="pl-queue un-list">{found.map((n) => row(n))}</ol>
      ) : (
        <>
          <ol className="pl-queue un-list">{row(cur)}</ol>
          <ol className={`pl-queue un-list pl-asked${drag ? ' sorting' : ''}`} aria-label="Playing next, in this order">
            {next.map((n, i) => row(n, i))}
          </ol>
          {rest.length > 0 && <h3 className="pl-voices-h">Other surahs</h3>}
          <ol className="pl-queue un-list">{rest.map((n) => row(n))}</ol>
        </>
      )}
    </Sheet>
  )
}
