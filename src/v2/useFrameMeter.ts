import { useEffect, useState } from 'react'

export type FrameStats = { p50: number; p95: number; fps: number }

/** Live frame times from requestAnimationFrame over the last ~2 s, published twice a second. */
export function useFrameMeter(onSlow?: () => void): FrameStats | null {
  const [stats, setStats] = useState<FrameStats | null>(null)
  useEffect(() => {
    const deltas: number[] = []
    let last = performance.now()
    let raf = 0
    let slowFor = 0
    const loop = (t: number) => {
      deltas.push(t - last)
      if (deltas.length > 120) deltas.shift()
      last = t
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const timer = setInterval(() => {
      if (deltas.length < 20 || document.hidden) return
      const s = [...deltas].sort((a, b) => a - b)
      const p50 = s[Math.floor(s.length * 0.5)]
      const p95 = s[Math.floor(s.length * 0.95)]
      setStats({ p50, p95, fps: Math.round(1000 / p50) })
      // Sustained dropped frames (p95 over 24 ms for 2 s) step the glass down a tier.
      slowFor = p95 > 24 ? slowFor + 1 : 0
      if (slowFor >= 4 && onSlow) {
        slowFor = 0
        onSlow()
      }
    }, 500)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(timer)
    }
  }, [onSlow])
  return stats
}
