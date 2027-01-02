import { useState, type CSSProperties, type ReactNode } from 'react'
import { setTurn, useTurn, type Again } from './again'
import { Choices } from './Choices'
import { Switch } from './Switch'
import type { Player, Sleep } from './screens/common'

export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]
const TIMES = [2, 3, 5, 10, 0]
const SLEEPS = [15, 30, 60, 90]
const until = (min: number): Sleep => ({ kind: 'time', min, until: Date.now() + min * 60_000 })

const Pick = ({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) => (
  <button className="press" aria-pressed={on} aria-label={label} onClick={onClick}>
    {children}
  </button>
)

/** How it is played: its speed, what is gone over again, when it stops, and the meaning under the ayah. Each is set outright, not by going round. */
export function Playback({ player, ayahs, ayah, again, setAgain, meaning, setMeaning, onClose }: { player: Player; ayahs: number; ayah: number; again: Again | null; setAgain: (a: Again | null) => void; meaning: boolean | null; setMeaning: (on: boolean) => void; onClose: () => void }) {
  const { rate, loop, sleep } = player
  const here = Math.max(1, ayah)
  const [from, setFrom] = useState(again?.from ?? here)
  const [to, setTo] = useState(again?.to ?? Math.min(ayahs || 1, here + 2))
  const turn = useTurn()
  const ranged = !!again && again.to > again.from
  const go = (a: number, b: number, times = again?.times ?? 3) => {
    player.setLoop(false)
    setAgain({ from: a, to: b, times, done: 0 })
  }
  const list = Array.from({ length: ayahs }, (_, i) => i + 1)
  const choose = (a: number, b: number) => {
    setFrom(a)
    setTo(b)
    if (ranged) go(a, b)
  }
  return (
    <Choices label="Playback" onClose={onClose}>
      <h2 className="h-h2">Speed</h2>
      <div className="pb-row even" style={{ '--n': RATES.length } as CSSProperties} role="group" aria-label="Speed">
        {RATES.map((r) => (
          <Pick key={r} on={rate === r} onClick={() => player.setRate(r)}>{`${r}×`}</Pick>
        ))}
      </div>
      <h2 className="h-h2">Repeat</h2>
      <div className="pb-row" role="group" aria-label="Repeat">
        <Pick on={!loop && !again} onClick={() => (player.setLoop(false), setAgain(null))}>
          Off
        </Pick>
        <Pick on={loop && !again} onClick={() => (setAgain(null), player.setLoop(true))}>
          Surah
        </Pick>
        {ayahs > 0 && (
          <Pick on={!!again && !ranged} onClick={() => go(here, here)}>
            This ayah
          </Pick>
        )}
        {ayahs > 1 && (
          <Pick on={ranged} onClick={() => go(Math.min(from, ayahs - 1), Math.max(Math.min(from, ayahs - 1) + 1, to))}>
            Ayahs
          </Pick>
        )}
      </div>
      {ranged && (
        <div className="pb-range">
          <label>
            <span>From ayah</span>
            <select value={from} onChange={(e) => choose(Number(e.target.value), Math.max(Number(e.target.value) + 1, to))}>
              {list.slice(0, -1).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            <span>To ayah</span>
            <select value={to} onChange={(e) => choose(Math.min(from, Number(e.target.value) - 1), Number(e.target.value))}>
              {list.slice(1).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {again && (
        <div className="pb-row even" style={{ '--n': TIMES.length } as CSSProperties} role="group" aria-label="How many times">
          {TIMES.map((n) => (
            <Pick key={n} on={again.times === n} label={n ? undefined : 'Until I stop it'} onClick={() => setAgain({ ...again, times: n, done: n ? Math.min(again.done, n - 1) : again.done })}>
              {n ? `${n}×` : '∞'}
            </Pick>
          ))}
        </div>
      )}
      {again && (
        <div className="pb-line pb-turn">
          <span>
            <b id="pb-turn">Your turn after each</b>
            <small>The same again in silence, for you to recite</small>
          </span>
          <Switch aria-labelledby="pb-turn" on={turn} set={setTurn} />
        </div>
      )}
      <h2 className="h-h2">Sleep timer</h2>
      <div className="pb-row even" style={{ '--n': 3 } as CSSProperties} role="group" aria-label="Sleep timer">
        <Pick on={!sleep} onClick={() => player.setSleep(null)}>
          Off
        </Pick>
        <Pick on={sleep?.kind === 'surah'} onClick={() => player.setSleep({ kind: 'surah' })}>
          Surah end
        </Pick>
        {SLEEPS.map((m) => (
          <Pick key={m} on={sleep?.kind === 'time' && sleep.min === m} onClick={() => player.setSleep(until(m))}>{`${m} min`}</Pick>
        ))}
      </div>
      {meaning !== null && (
        <div className="pb-line">
          <b id="pb-meaning">Translation under the ayah</b>
          <Switch aria-labelledby="pb-meaning" on={meaning} set={setMeaning} />
        </div>
      )}
    </Choices>
  )
}
