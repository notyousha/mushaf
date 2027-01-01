import { startTransition, useEffect, useState } from 'react'
import { HOME_RECITERS } from '../../catalog/home'
import { surahMeta } from '../../catalog/load'
import type { Reciter } from '../../catalog/types'
import { useHistory } from '../history'
import { isPrayer } from '../salah'
import { SurahMark } from '../SurahMark'
import { fmt, glossOf, meta, Name, placeOf, plainAr, PlayIcon, type Player } from './common'

const studio = (r?: Reciter): r is Reciter => !!r && !placeOf(r.id) && !isPrayer(r.id)
const has = (r: Reciter, surah: number) => r.surahs.some((x) => x.surah === surah && x.url)
const SETS: [string, (n: number, ayahs: number) => boolean][] = [
  ['All', () => true],
  ['Before sleep', (n) => n === 32 || n === 67],
  ['Friday', (n) => n === 18],
  ['Short', (_, ayahs) => ayahs <= 8],
]

/** Listen's surahs as flowers, a petal for each ayah: the one left off, those heard lately, and all 114 in one voice. */
export function useFlowers(player: Player, byId: Map<string, Reciter>, played: string[]) {
  const { open, log, by } = useHistory()
  /** The one playing, or played last, or else the first the app offers. */
  const voice = [player.now?.reciter, ...played.map((id) => byId.get(id)), ...HOME_RECITERS.map((id) => byId.get(id))].find(studio)
  const start = (r: Reciter, surah: number, at = 0) => {
    const same = player.now?.reciter.id === r.id && player.now.view.surah === surah
    if (!same) void player.play(r, surah, at)
    else if (!player.playing) player.toggle()
    location.hash = '#/2/player'
  }
  const left = open.find((x) => studio(byId.get(x.r)))
  const yours = [...open, ...log].filter((x, i, a) => studio(byId.get(x.r)) && x !== left && a.findIndex((y) => y.s === x.s) === i).slice(0, 10)
  /** How much of it has been heard: all, or as far as where it was left. */
  const part = (r: string, s: number) => (by[r]?.includes(s) ? 1 : (([x]) => (x ? x.t / x.d : 0))(open.filter((x) => x.r === r && x.s === s)))
  return { voice, start, left, yours, part, byId }
}
type Flowers = ReturnType<typeof useFlowers>

export function Lately({ left, yours, start, part, byId }: Flowers) {
  return (
    <>
      {left && (
        <button className="fl-go sq press" onClick={() => start(byId.get(left.r)!, left.s, left.t)}>
          <SurahMark reciter={left.r} surah={left.s} heard={left.t / left.d} className="fl-big" size={128} />
          <span>
            <small>Left half heard</small>
            <b>{meta(left.s).nameEn}</b>
            <small>
              <Name text={byId.get(left.r)!.nameEn} />
            </small>
            <i>
              <PlayIcon size={15} />
              <span>Continue</span> <span dir="ltr">−{fmt(left.d - left.t)}</span>
            </i>
          </span>
        </button>
      )}
      {yours.length > 0 && (
        <>
          <h2 className="sh-h2">Your surahs</h2>
          <div className="fd-strip fl-strip">
            {yours.map((x) => (
              <button key={x.s} className="fl-card sq press" onClick={() => start(byId.get(x.r)!, x.s, 't' in x ? (x.t as number) : 0)}>
                <SurahMark reciter={x.r} surah={x.s} heard={part(x.r, x.s)} className="fl-mid" size={122} />
                <b>{meta(x.s).nameEn}</b>
                <small>
                  <Name text={byId.get(x.r)!.nameEn} />
                </small>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}

export function AllSurahs({ voice, start, part, player, onVoice }: Flowers & { player: Player; onVoice: () => void }) {
  const [set, setSet] = useState(0)
  // The first rows come with the screen and all the others right after it, before a finger can reach them: built as they were scrolled
  // towards, they came in without their flowers. A blank as tall stands in meanwhile. Come back to, the list is whole at once.
  const [rows, setRows] = useState(() => (document.documentElement.hasAttribute('data-back') ? 114 : 10))
  useEffect(() => {
    if (rows >= 114) return
    const id = setTimeout(() => startTransition(() => setRows(rows + 26)), rows > 10 ? 30 : 320)
    return () => clearTimeout(id)
  }, [rows])
  if (!voice) return null
  const list = surahMeta.filter((m) => SETS[set][1](m.surah, m.ayahs))
  return (
    <>
      <button className="fl-voice press" onClick={onVoice}>
        <span>Recited by</span>{' '}
        <b>
          <Name text={voice.nameEn} />
        </b>
        <em>Change</em>
      </button>
      <div className="fd-chips fd-line" role="group" aria-label="Show">
        {SETS.map(([name], i) => (
          <button key={name} className={`fd-chip press${i === set ? ' on' : ''}`} aria-pressed={i === set} onClick={() => setSet(i)}>
            {name}
          </button>
        ))}
      </div>
      <ul className="sh-list fl-list">
        {list.slice(0, rows).map((m) => {
          const on = player.now?.reciter.id === voice.id && player.now.view.surah === m.surah
          return (
            <li key={m.surah}>
              <button className={`sh-item sh-surah press${on ? ' on' : ''}`} disabled={!has(voice, m.surah)} onClick={() => start(voice, m.surah)}>
                <SurahMark reciter={voice.id} surah={m.surah} heard={part(voice.id, m.surah)} size={56} />
                <span className="sh-surah-text">
                  <b>{m.nameEn}</b>
                  <span className="sh-sub">
                    {glossOf(m)} · {m.ayahs} ayahs
                  </span>
                </span>
                <span className="sh-item-ar" dir="rtl">
                  {plainAr(m.name)}
                </span>
                {on && <span className="sh-eq" aria-label={player.playing ? 'Playing' : 'Paused'} data-on={player.playing} />}
              </button>
            </li>
          )
        })}
        {rows < list.length && <li className="fl-rest" aria-hidden="true" style={{ height: (list.length - rows) * 72 }} />}
      </ul>
    </>
  )
}
