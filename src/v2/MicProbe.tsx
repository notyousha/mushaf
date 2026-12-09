import { useEffect, useRef, useState } from 'react'
import { Glass } from './glass'

type Info = { rate: number; channels?: number; echo?: boolean; noise?: boolean; agc?: boolean }

/**
 * Hidden page, #/lab/mic. Asks for the microphone only when the button is
 * pressed and shows the live input level. Audio is measured on the device and
 * never recorded, stored or sent anywhere.
 */
export function MicProbe() {
  const [state, setState] = useState<'idle' | 'asking' | 'on' | 'error'>('idle')
  const [error, setError] = useState('')
  const [level, setLevel] = useState(0)
  const [peak, setPeak] = useState(0)
  const [info, setInfo] = useState<Info | null>(null)
  const stop = useRef<() => void>(() => {})

  useEffect(() => () => stop.current(), [])

  async function start() {
    setState('asking')
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = new AudioContext()
      await ctx.resume()
      const src = ctx.createMediaStreamSource(stream)
      const an = ctx.createAnalyser()
      an.fftSize = 2048
      src.connect(an)
      const buf = new Float32Array(an.fftSize)
      let raf = 0
      let hold = 0
      const tick = () => {
        an.getFloatTimeDomainData(buf)
        let sum = 0
        for (const v of buf) sum += v * v
        const rms = Math.sqrt(sum / buf.length)
        // dBFS mapped to 0..1 over -60..0 dB.
        const db = 20 * Math.log10(rms || 1e-8)
        const x = Math.min(1, Math.max(0, (db + 60) / 60))
        setLevel(x)
        hold = Math.max(x, hold - 0.01)
        setPeak(hold)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
      const s = stream.getAudioTracks()[0]?.getSettings() ?? {}
      setInfo({ rate: ctx.sampleRate, channels: s.channelCount, echo: s.echoCancellation, noise: s.noiseSuppression, agc: s.autoGainControl })
      stop.current = () => {
        cancelAnimationFrame(raf)
        stream.getTracks().forEach((t) => t.stop())
        void ctx.close()
      }
      setState('on')
    } catch (e) {
      setError(e instanceof Error ? `${e.name}: ${e.message}` : String(e))
      setState('error')
    }
  }

  function end() {
    stop.current()
    stop.current = () => {}
    setLevel(0)
    setPeak(0)
    setState('idle')
  }

  return (
    <div className="lab-page">
      <a className="lab-back" href="#/lab">Glass Lab</a>
      <h1 className="lab-h1">Microphone test</h1>
      <p className="lab-p">
        Checks that this browser, or the installed app, can hear you before Recite depends on it. The sound is measured here on your
        phone and never recorded or sent.
      </p>
      <Glass radius={24} style={{ padding: 20, marginTop: 20 }}>
        <div className="mic-meter" aria-label="Input level" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
          <div className="mic-fill" style={{ transform: `scaleX(${level})` }} />
          <div className="mic-peak" style={{ left: `${peak * 100}%` }} />
        </div>
        <p className="lab-p" style={{ marginTop: 12 }}>
          {state === 'idle' && 'Not listening.'}
          {state === 'asking' && 'Waiting for permission…'}
          {state === 'on' && 'Listening. Say something; the bar should move.'}
          {state === 'error' && `Could not open the microphone. ${error}`}
        </p>
        {info && state === 'on' && (
          <dl className="mic-info">
            <dt>Sample rate</dt>
            <dd>{info.rate} Hz</dd>
            <dt>Channels</dt>
            <dd>{info.channels ?? 'not reported'}</dd>
            <dt>Echo cancellation</dt>
            <dd>{info.echo === undefined ? 'not reported' : info.echo ? 'on' : 'off'}</dd>
            <dt>Noise suppression</dt>
            <dd>{info.noise === undefined ? 'not reported' : info.noise ? 'on' : 'off'}</dd>
            <dt>Auto gain</dt>
            <dd>{info.agc === undefined ? 'not reported' : info.agc ? 'on' : 'off'}</dd>
          </dl>
        )}
        <button className="lab-btn press" onClick={state === 'on' ? end : start} disabled={state === 'asking'}>
          {state === 'on' ? 'Stop' : 'Ask for the microphone'}
        </button>
      </Glass>
    </div>
  )
}
