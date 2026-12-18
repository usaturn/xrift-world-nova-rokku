import { useWorldAudio, useXRift } from '@xrift/world-components'
import { useCallback, useEffect } from 'react'
import { AudioLoader } from 'three'

/** Wave shape, a filter sweep, and whether the note holds before it fades (engine revs) */
type Voice = { wave?: OscillatorType; filter?: [type: BiquadFilterType, from: number, to: number]; hold?: boolean }
// Short storefront cues: frequency sweep, duration, gain and start offset per note.
type Note = [number, number, number, number, number?, Voice?]
export type Blip = 'switch' | 'page' | 'open' | 'close' | 'rev' | 'roar' | 'ignite' | 'reload'

const engine: Voice = { wave: 'sawtooth', filter: ['lowpass', 600, 2400], hold: true }
const notes: Record<Blip, Note[]> = {
  switch: [
    [392, 784, 0.09, 0.07],
    [784, 1175, 0.12, 0.05, 0.07],
    [1568, 1568, 0.16, 0.03, 0.13],
  ],
  page: [[880, 1320, 0.07, 0.05]],
  open: [
    [523, 659, 0.08, 0.05],
    [784, 1047, 0.14, 0.05, 0.07],
  ],
  close: [
    [784, 523, 0.08, 0.05],
    [523, 392, 0.12, 0.04, 0.06],
  ],
  // CANNONBALL picked: an engine blipped from idle, with a thin turbo whistle on top.
  rev: [
    [70, 210, 0.26, 0.16, 0, engine],
    [210, 120, 0.3, 0.13, 0.25, engine],
    [1800, 3200, 0.45, 0.012, 0.05, { wave: 'sine' }],
  ],
  // DEAD SIGNAL picked (until the zombie's voice has loaded).
  roar: [
    [153, 87, 0.37, 0.12, 0, { wave: 'sawtooth' }],
    [165, 80, 0.43, 0.11, 0.12, { wave: 'sawtooth' }],
  ],
  // CANNONBALL START: a coin drops in, then the engine catches.
  ignite: [
    [988, 988, 0.08, 0.06],
    [1319, 1319, 0.34, 0.06, 0.08],
    [80, 240, 0.2, 0.15, 0.2, engine],
    [240, 150, 0.22, 0.12, 0.39, engine],
  ],
  // DEAD SIGNAL START (until the loading sound has loaded).
  reload: [
    [470, 670, 0.06, 0.08, 0, { wave: 'triangle' }],
    [690, 920, 0.08, 0.08, 0.08, { wave: 'triangle' }],
  ],
}

// Recorded cues: the zombie's voice and the reload. Loaded once when sound is first on, shared by every cabinet.
const samples: Partial<Record<Blip, { file: string; level: number; buffer?: AudioBuffer }>> = {
  roar: { file: 'danger', level: 0.35 },
  reload: { file: 'ready', level: 0.55 },
}
let loading = false
let noise: AudioBuffer | null = null

function noiseBuffer(ctx: BaseAudioContext) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise
  noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.2), ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return noise
}

export function useBlips(enabled: boolean) {
  const { getContext, getDestination } = useWorldAudio()
  const { baseUrl } = useXRift()
  useEffect(() => {
    if (!enabled || loading) return
    loading = true
    const loader = new AudioLoader()
    for (const sample of Object.values(samples))
      loader.load(
        baseUrl + 'harpo/' + sample.file + '.mp3',
        (buffer) => (sample.buffer = buffer),
        undefined,
        () => console.warn('店頭の効果音を読み込めませんでした', sample.file),
      )
  }, [enabled, baseUrl])
  return useCallback(
    /** Play a cue now, or `after` seconds from now */
    (blip: Blip, after = 0) => {
      if (!enabled) return
      const ctx = getContext()
      const t0 = ctx.currentTime + after
      const out = getDestination()
      const sample = samples[blip]
      if (sample?.buffer) {
        const voice = ctx.createBufferSource()
        const gain = ctx.createGain()
        voice.buffer = sample.buffer
        gain.gain.value = sample.level
        voice.connect(gain).connect(out)
        voice.onended = () => {
          voice.disconnect()
          gain.disconnect()
        }
        voice.start(t0)
        // The zombie's voice comes with a short burst of static.
        if (blip === 'roar') {
          const hiss = ctx.createBufferSource()
          const band = ctx.createBiquadFilter()
          const level = ctx.createGain()
          hiss.buffer = noiseBuffer(ctx)
          band.type = 'bandpass'
          band.frequency.value = 1500
          level.gain.setValueAtTime(0.09, t0)
          level.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15)
          hiss.connect(band).connect(level).connect(out)
          hiss.onended = () => {
            hiss.disconnect()
            band.disconnect()
            level.disconnect()
          }
          hiss.start(t0)
          hiss.stop(t0 + 0.16)
        }
        return
      }
      for (const [from, to, duration, level, delay = 0, shape = {}] of notes[blip]) {
        const voice = ctx.createOscillator()
        const gain = ctx.createGain()
        const t = t0 + delay
        voice.type = shape.wave ?? 'square'
        voice.frequency.setValueAtTime(from, t)
        voice.frequency.exponentialRampToValueAtTime(to, t + duration)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(level * 0.6, t + 0.005)
        if (shape.hold) gain.gain.setValueAtTime(level * 0.6, t + duration * 0.7)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
        let tail: AudioNode = voice
        let filter: BiquadFilterNode | null = null
        if (shape.filter) {
          const [type, f0, f1] = shape.filter
          filter = ctx.createBiquadFilter()
          filter.type = type
          filter.frequency.setValueAtTime(f0, t)
          filter.frequency.exponentialRampToValueAtTime(f1, t + duration)
          tail = voice.connect(filter)
        }
        tail.connect(gain).connect(out)
        voice.onended = () => {
          voice.disconnect()
          filter?.disconnect()
          gain.disconnect()
        }
        voice.start(t)
        voice.stop(t + duration)
      }
    },
    [enabled, getContext, getDestination],
  )
}
