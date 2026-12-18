// Cannonball sound (design spec, chapter 5): synthesized engine, wind, siren and cues through the world's
// shared AudioContext (never closed or suspended here), plus the two BGM loops when their files load.
// Everything stays silent when `enabled` is false.
import { useWorldAudio, useXRift } from '@xrift/world-components'
import { useCallback, useEffect, useMemo } from 'react'
import { AudioLoader } from 'three'
import { marks } from './course'
import { tuning, type Cue, type Run } from './run'
import { gameName } from './types'

// Frequency sweep, duration, gain, start offset and waveform for each note.
type Note = [number, number, number, number, number?, OscillatorType?]
const tones: Partial<Record<Cue, Note[]>> = {
  count: [[470, 470, 0.16, 0.08]],
  go: [
    [940, 940, 0.5, 0.09],
    [470, 470, 0.5, 0.05],
  ],
  lock: [[1600, 2400, 0.05, 0.025, 0, 'square']],
  perfect: [
    [1319, 1319, 0.08, 0.07],
    [1760, 1760, 0.08, 0.07, 0.07],
    [2637, 2637, 0.4, 0.07, 0.14],
  ],
  clamp: [
    [120, 60, 0.25, 0.22, 0, 'sine'],
    [900, 300, 0.08, 0.05, 0, 'square'],
  ],
  empty: [
    [880, 880, 0.1, 0.05],
    [587, 587, 0.22, 0.05, 0.1],
  ],
  jackpot: [
    [1047, 1047, 0.1, 0.07],
    [1319, 1319, 0.1, 0.07, 0.08],
    [1568, 1568, 0.1, 0.07, 0.16],
    [2093, 2093, 0.5, 0.08, 0.24],
    [3136, 3136, 0.6, 0.03, 0.32],
    [4186, 4186, 0.5, 0.02, 0.4],
  ],
  miss: [[110, 95, 0.22, 0.07, 0, 'square']],
  crash: [
    [140, 38, 0.55, 0.2, 0, 'sawtooth'],
    [90, 30, 0.7, 0.16, 0.02],
  ],
  bump: [[190, 70, 0.2, 0.13, 0, 'sawtooth']],
  takedown: [
    [120, 40, 0.5, 0.18, 0, 'sawtooth'],
    [880, 880, 0.1, 0.06, 0.12],
    [1320, 1320, 0.3, 0.06, 0.22],
  ],
  checkpoint: [
    [659, 659, 0.11, 0.06],
    [880, 880, 0.11, 0.06, 0.09],
    [1319, 1319, 0.45, 0.07, 0.18],
    [1047, 1047, 0.6, 0.03, 0.3],
    [1568, 1568, 0.6, 0.03, 0.3],
  ],
  section: [
    [2400, 300, 0.06, 0.04, 0, 'square'],
    [1800, 600, 0.05, 0.03, 0.07, 'square'],
  ],
  nitro: [[180, 760, 0.55, 0.05, 0, 'sawtooth']],
  heat: [
    [880, 660, 0.17, 0.05, 0, 'square'],
    [880, 660, 0.17, 0.05, 0.22, 'square'],
  ],
  warning: [
    [740, 740, 0.12, 0.045, 0, 'square'],
    [740, 740, 0.12, 0.045, 0.18, 'square'],
  ],
  jam: [[3000, 200, 0.35, 0.05, 0, 'square']],
  goal: [
    [523, 523, 0.14, 0.07],
    [659, 659, 0.14, 0.07, 0.13],
    [784, 784, 0.14, 0.07, 0.26],
    [1047, 1047, 0.9, 0.08, 0.39],
    [1319, 1319, 0.9, 0.04, 0.39],
  ],
  wrecked: [
    [320, 45, 1.0, 0.13, 0, 'sawtooth'],
    [1000, 1000, 1.6, 0.05, 0.6],
  ],
  busted: [
    [700, 950, 0.3, 0.07, 0, 'square'],
    [950, 700, 0.3, 0.07, 0.3, 'square'],
    [196, 98, 1.1, 0.1, 0.6],
  ],
  timeup: [
    [220, 220, 0.9, 0.09, 0, 'square'],
    [165, 165, 0.9, 0.05, 0, 'sawtooth'],
  ],
}
// Cues that also get a burst of filtered noise: [filter type, from Hz, to Hz, duration, gain]
const hiss: Partial<Record<Cue, [BiquadFilterType, number, number, number, number]>> = {
  near: ['bandpass', 500, 2600, 0.25, 0.22],
  clamp: ['highpass', 3000, 1500, 0.12, 0.2],
  crash: ['lowpass', 2400, 300, 0.6, 0.35],
  bump: ['lowpass', 1800, 400, 0.22, 0.2],
  scrape: ['highpass', 2600, 1800, 0.18, 0.07],
  nitro: ['bandpass', 600, 3200, 0.7, 0.18],
  takedown: ['lowpass', 2200, 250, 0.5, 0.3],
  wrecked: ['lowpass', 2000, 200, 1.2, 0.3],
  section: ['bandpass', 4000, 800, 0.12, 0.08],
  // Added by kaze: the veil of a cut falls, a hiss sweeping down
  cut: ['lowpass', 3600, 140, 0.5, 0.2],
}

// About +8 dB over the first mix (0.23): the music sat under the engine and wind
const musicLevel = 0.6
/** Both loops are 64 bars at 174 BPM; loop over whole bars to keep the seam on the beat */
const bpm = 174,
  bars = 64,
  loopStart = 0
const loopEnd = loopStart + (bars * 240) / bpm
/** The final track takes over from the undersea tunnel's east portal (muffled inside, opening up at the exit) */
const finalFrom = marks.undersea[0]
const gearTop = [0, 26, 40, 52, 64, tuning.boost + 6]

type Track = 'run' | 'final'
/** The decoded loops, kept for the session: a later run, or a graph built again, starts the music at once */
const loops = new Map<string, Promise<AudioBuffer>>()
function loadLoop(url: string) {
  let loading = loops.get(url)
  if (!loading) {
    loading = new Promise<AudioBuffer>((resolve, reject) => new AudioLoader().load(url, resolve, undefined, reject))
    loops.set(url, loading)
    // Said once per failure, and forgotten so the next run tries again
    loading.catch((error: unknown) => {
      loops.delete(url)
      console.warn(gameName.title + ' の BGM を読み込めませんでした', url, error)
    })
  }
  return loading
}
/** Seconds between attempts to resume a suspended context (refused attempts only stay pending) */
const wakeEvery = 1
type Voices = {
  ctx: AudioContext
  out: GainNode
  noise: AudioBuffer
  engine: { low: OscillatorNode; high: OscillatorNode; filter: BiquadFilterNode; gain: GainNode; boost: GainNode }
  wind: { filter: BiquadFilterNode; gain: GainNode }
  siren: { tone: OscillatorNode; gain: GainNode; pan: StereoPannerNode }
  bus: { gain: GainNode; filter: BiquadFilterNode }
  /** Added by limits: the LIMITS pack's open exhausts, panned toward the nearest member */
  pack: { low: OscillatorNode; high: OscillatorNode; filter: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode }
  /** A loop cannot pause: `at` is when the playing source was at offset 0, `offset` where a pause left it */
  music: Record<Track, { buffer: AudioBuffer | null; source: AudioBufferSourceNode | null; gain: GainNode; at: number; offset: number }>
  started: Set<AudioScheduledSourceNode>
}

export function useDriveAudio(enabled: boolean) {
  const { getContext, getDestination } = useWorldAudio()
  const { baseUrl } = useXRift()
  const box = useMemo(
    () => ({
      voices: null as Voices | null,
      track: 'run' as Track,
      playing: false,
      hot: 0,
      cool: 0,
      last: 0,
      duck: 0,
      combo: 0,
      /** Added by pause: the run is paused, so everything is silent and the music waits */
      held: false,
      /** performance.now() of the last resume attempt */
      woke: -Infinity,
    }),
    [],
  )
  // The graph follows the context and the output themselves, not the getters' identities: a platform that hands
  // out new getters on each render must not tear the music down and restart it every time.
  const context = enabled ? getContext() : null
  const destination = enabled ? getDestination() : null

  useEffect(() => {
    if (!context || !destination) return
    const ctx = context
    const out = ctx.createGain()
    out.gain.value = 1
    out.connect(destination)
    const started = new Set<AudioScheduledSourceNode>()
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

    const gain = (value: number, to: AudioNode = out) => {
      const node = ctx.createGain()
      node.gain.value = value
      node.connect(to)
      return node
    }
    const noiseSource = () => {
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      return source
    }
    // Engine: a sawtooth and a square through a lowpass that opens with the revs; a noise layer for nitro.
    const engineGain = gain(0)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 600
    filter.Q.value = 3
    filter.connect(engineGain)
    const low = ctx.createOscillator()
    low.type = 'square'
    const high = ctx.createOscillator()
    high.type = 'sawtooth'
    low.connect(filter)
    high.connect(filter)
    const boostGain = gain(0)
    const boostFilter = ctx.createBiquadFilter()
    boostFilter.type = 'bandpass'
    boostFilter.frequency.value = 1800
    boostFilter.connect(boostGain)
    const roar = noiseSource()
    roar.connect(boostFilter)
    // Wind rises with the square of the speed.
    const windGain = gain(0)
    const windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 700
    windFilter.Q.value = 0.6
    windFilter.connect(windGain)
    const wind = noiseSource()
    wind.connect(windFilter)
    // Siren: 700 / 950 Hz alternating every 0.5 s, panned toward the nearest pursuer.
    const pan = ctx.createStereoPanner()
    const sirenGain = gain(0, pan)
    pan.connect(out)
    const tone = ctx.createOscillator()
    tone.type = 'triangle'
    tone.frequency.value = 825
    const lfo = ctx.createOscillator()
    lfo.type = 'square'
    lfo.frequency.value = 1
    const depth = ctx.createGain()
    depth.gain.value = 125
    lfo.connect(depth).connect(tone.frequency)
    tone.connect(sirenGain)
    // Music bus: ducking gain, then a lowpass that closes in the tunnel.
    const busFilter = ctx.createBiquadFilter()
    busFilter.type = 'lowpass'
    busFilter.frequency.value = 20000
    busFilter.connect(out)
    const busGain = gain(1, busFilter)
    // LIMITS pack: two detuned sawtooths, a lowpass that opens as they close in, a slow wobble on the pitch.
    const packPan = ctx.createStereoPanner()
    const packGain = gain(0, packPan)
    packPan.connect(out)
    const packFilter = ctx.createBiquadFilter()
    packFilter.type = 'lowpass'
    packFilter.frequency.value = 300
    packFilter.Q.value = 4
    packFilter.connect(packGain)
    const packLow = ctx.createOscillator()
    packLow.type = 'sawtooth'
    packLow.frequency.value = 52
    const packHigh = ctx.createOscillator()
    packHigh.type = 'sawtooth'
    packHigh.frequency.value = 79
    packLow.connect(packFilter)
    packHigh.connect(packFilter)
    for (const node of [low, high, roar, wind, tone, lfo, packLow, packHigh]) {
      node.start()
      started.add(node)
    }
    const voices: Voices = {
      ctx,
      out,
      noise,
      engine: { low, high, filter, gain: engineGain, boost: boostGain },
      wind: { filter: windFilter, gain: windGain },
      siren: { tone, gain: sirenGain, pan },
      bus: { gain: busGain, filter: busFilter },
      pack: { low: packLow, high: packHigh, filter: packFilter, gain: packGain, pan: packPan },
      music: {
        run: { buffer: null, source: null, gain: gain(0, busGain), at: 0, offset: 0 },
        final: { buffer: null, source: null, gain: gain(0, busGain), at: 0, offset: 0 },
      },
      started,
    }
    box.voices = voices
    // Development: the music's state for browser checks (cannonballAudio.voices.music.run.source, .voices.ctx.state)
    const dev = window as unknown as { cannonballAudio?: typeof box }
    if (import.meta.env.DEV) dev.cannonballAudio = box
    wake(voices, box)
    let active = true
    for (const name of ['run', 'final'] as const)
      loadLoop(baseUrl + 'cannonball/' + name + '.mp3').then(
        (buffer) => {
          if (!active) return
          voices.music[name].buffer = buffer
          // Loaded after the start: join in from here.
          if (box.playing && !box.held) startTrack(voices, name, name === box.track ? musicLevel : 0)
        },
        // A missing or broken file only means no music (loadLoop says so in the console).
        () => undefined,
      )
    return () => {
      active = false
      if (import.meta.env.DEV && dev.cannonballAudio === box) delete dev.cannonballAudio
      box.voices = null
      box.held = false
      for (const node of started) {
        try {
          node.stop()
        } catch {
          // already stopped
        }
        node.disconnect()
      }
      started.clear()
      out.disconnect()
    }
  }, [context, destination, baseUrl, box])

  const cue = useCallback(
    (name: Cue, strength?: number) => {
      const voices = box.voices
      if (!voices) return
      wake(voices, box)
      const { ctx, out, started } = voices
      const t0 = ctx.currentTime
      const bus = voices.bus.gain.gain
      if (name === 'count' && !box.playing) {
        // The run theme starts from its head with the countdown.
        box.playing = true
        for (const track of ['run', 'final'] as const) startTrack(voices, track, track === box.track ? musicLevel : 0)
      }
      if (name === 'crash') {
        bus.cancelScheduledValues(t0)
        bus.setValueAtTime(0.5, t0)
        bus.setTargetAtTime(1, t0 + 0.5, 0.15)
      }
      if (name === 'goal' || name === 'wrecked' || name === 'busted' || name === 'timeup') {
        box.playing = false
        const fade = name === 'goal' ? 0.5 : 0.13
        for (const track of Object.values(voices.music)) {
          track.gain.gain.cancelScheduledValues(t0)
          track.gain.gain.setTargetAtTime(0, t0, fade)
        }
      }
      const play = (voice: AudioScheduledSourceNode, chain: AudioNode[], at: number, until: number) => {
        let node: AudioNode = voice
        for (const next of chain) node = node.connect(next)
        node.connect(out)
        started.add(voice)
        voice.onended = () => {
          started.delete(voice)
          voice.disconnect()
          for (const next of chain) next.disconnect()
        }
        voice.start(at)
        voice.stop(until)
      }
      const note = ([from, to, duration, level, delay = 0, type = 'triangle']: Note, pitch = 1) => {
        const voice = ctx.createOscillator()
        const gain = ctx.createGain()
        const t = t0 + delay
        voice.type = type
        voice.frequency.setValueAtTime(from * pitch, t)
        voice.frequency.exponentialRampToValueAtTime(to * pitch, t + duration)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(level, t + 0.006)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
        play(voice, [gain], t, t + duration)
      }
      const burst = (type: BiquadFilterType, from: number, to: number, duration: number, level: number, side = 0) => {
        const voice = ctx.createBufferSource()
        voice.buffer = voices.noise
        const filter = ctx.createBiquadFilter()
        filter.type = type
        filter.Q.value = type === 'bandpass' ? 1.4 : 0.7
        filter.frequency.setValueAtTime(from, t0)
        filter.frequency.exponentialRampToValueAtTime(to, t0 + duration)
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(level, t0)
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
        const pan = ctx.createStereoPanner()
        pan.pan.value = side
        voice.connect(filter).connect(gain).connect(pan).connect(out)
        started.add(voice)
        voice.onended = () => {
          started.delete(voice)
          voice.disconnect()
          filter.disconnect()
          gain.disconnect()
          pan.disconnect()
        }
        voice.start(t0, Math.random())
        voice.stop(t0 + duration)
      }
      // Combo-tuned snatch: up a semitone per link, at most an octave.
      if (name === 'snatch') {
        const pitch = Math.pow(2, Math.min(12, strength ?? 0) / 12)
        note([660, 660, 0.07, 0.07], pitch)
        note([880, 880, 0.22, 0.06, 0.06], pitch)
      }
      if (name === 'drain') {
        box.combo = (box.combo + 1) % 2
        note([box.combo ? 1800 : 2400, box.combo ? 1800 : 2400, 0.05, 0.035, 0, 'sine'])
      }
      if (name === 'combo') {
        const high = (strength ?? 0) % 10 === 0 ? 1.5 : 1
        note([784, 784, 0.09, 0.05], high)
        note([1175, 1175, 0.2, 0.05, 0.07], high)
      }
      if (name === 'tick') {
        note([2000, 2000, 0.03, 0.05, 0, 'square'])
        // A heartbeat under the last five seconds.
        if ((strength ?? 10) < 5) {
          note([60, 45, 0.12, 0.2, 0, 'sine'])
          note([55, 42, 0.12, 0.15, 0.18, 'sine'])
        }
      }
      // LIMITS: a two-tone horn, a revving roar, the arrival (horns over a roar) and the toll (a jeering fall).
      const horn = (at: number, length: number, side: number, pitch = 1) => {
        const pan = ctx.createStereoPanner()
        pan.pan.value = side
        const shape = ctx.createBiquadFilter()
        shape.type = 'bandpass'
        shape.frequency.value = 900
        shape.Q.value = 0.8
        const gain = ctx.createGain()
        const t = t0 + at
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(0.09, t + 0.015)
        gain.gain.setValueAtTime(0.09, t + length - 0.05)
        gain.gain.linearRampToValueAtTime(0, t + length)
        for (const f of [349, 440]) {
          const voice = ctx.createOscillator()
          voice.type = 'sawtooth'
          voice.frequency.value = f * pitch
          play(voice, [gain, shape, pan], t, t + length)
        }
      }
      const rev = (side: number, from = 70, to = 230, length = 0.9) => {
        const pan = ctx.createStereoPanner()
        pan.pan.value = side
        const shape = ctx.createBiquadFilter()
        shape.type = 'lowpass'
        shape.frequency.setValueAtTime(400, t0)
        shape.frequency.exponentialRampToValueAtTime(2400, t0 + length * 0.7)
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0, t0)
        gain.gain.linearRampToValueAtTime(0.11, t0 + 0.06)
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length)
        for (const detune of [0, 7]) {
          const voice = ctx.createOscillator()
          voice.type = 'sawtooth'
          voice.frequency.setValueAtTime(from + detune, t0)
          voice.frequency.exponentialRampToValueAtTime(to + detune, t0 + length * 0.6)
          voice.frequency.exponentialRampToValueAtTime(to * 0.7, t0 + length)
          play(voice, [gain, shape, pan], t0, t0 + length)
        }
        burst('lowpass', 1800, 300, length * 0.8, 0.12, side)
      }
      const side = Math.max(-1, Math.min(1, strength ?? 0)) * 0.8
      if (name === 'honk') horn(0, 0.32, side, Math.random() < 0.5 ? 1 : 1.12)
      if (name === 'roar') rev(side)
      if (name === 'limits') {
        rev(0, 55, 260, 1.4)
        horn(0.25, 0.18, -0.6)
        horn(0.5, 0.18, 0.6, 1.12)
        horn(0.75, 0.55, 0)
      }
      // 新星狂走會 (added by shinsei): a rev call (コール), a reedy horn tune, a ram on the flank, the head's transmission.
      const revAt = (at: number, side: number, from: number, to: number, length: number, level = 0.1) => {
        const t = t0 + at
        const pan = ctx.createStereoPanner()
        pan.pan.value = side
        const shape = ctx.createBiquadFilter()
        shape.type = 'lowpass'
        shape.frequency.setValueAtTime(500, t)
        shape.frequency.exponentialRampToValueAtTime(2600, t + length * 0.6)
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(level, t + 0.03)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
        for (const detune of [0, 5]) {
          const voice = ctx.createOscillator()
          voice.type = 'sawtooth'
          voice.frequency.setValueAtTime(from + detune, t)
          voice.frequency.exponentialRampToValueAtTime(to + detune, t + length * 0.45)
          voice.frequency.exponentialRampToValueAtTime(from * 1.2, t + length)
          play(voice, [gain, shape, pan], t, t + length)
        }
      }
      const call = (side: number, at = 0) => {
        revAt(at, side, 62, 210, 0.2)
        revAt(at + 0.24, side, 62, 210, 0.2)
        revAt(at + 0.5, side, 58, 260, 0.62, 0.12)
      }
      const tune = (at: number, side: number) => {
        // An original six-note run on a reedy horn. Each note has its own chain: play() disconnects
        // the chain when the note ends, so shared nodes would cut the later notes.
        ;[784, 988, 1175, 988, 784, 659].forEach((f, i) => {
          const t = t0 + at + i * 0.13
          const pan = ctx.createStereoPanner()
          pan.pan.value = side
          const shape = ctx.createBiquadFilter()
          shape.type = 'bandpass'
          shape.frequency.value = 1300
          shape.Q.value = 0.9
          const gain = ctx.createGain()
          gain.gain.setValueAtTime(0, t)
          gain.gain.linearRampToValueAtTime(0.06, t + 0.012)
          gain.gain.setValueAtTime(0.06, t + 0.1)
          gain.gain.linearRampToValueAtTime(0, t + 0.125)
          for (const type of ['sawtooth', 'square'] as const) {
            const voice = ctx.createOscillator()
            voice.type = type
            voice.frequency.value = type === 'square' ? f / 2 : f
            play(voice, [gain, shape, pan], t, t + 0.13)
          }
        })
      }
      if (name === 'call') call(side)
      if (name === 'crew') {
        call(-0.5)
        tune(0.6, 0.4)
        call(0.5, 1.5)
      }
      if (name === 'slam') {
        burst('lowpass', 2600, 180, 0.5, 0.32, side)
        note([95, 38, 0.32, 0.26, 0, 'sine'])
        note([523, 498, 0.34, 0.045, 0, 'square'])
        note([787, 760, 0.28, 0.035, 0.01, 'square'])
      }
      if (name === 'boss') {
        burst('bandpass', 3200, 2400, 0.16, 0.05)
        note([110, 104, 0.55, 0.07, 0.08, 'square'])
        note([155.6, 146.8, 0.7, 0.05, 0.3, 'square'])
      }
      if (name === 'toll') {
        note([660, 330, 0.5, 0.06, 0, 'square'])
        note([520, 260, 0.6, 0.05, 0.15, 'square'])
        horn(0.5, 0.15, -0.5)
        horn(0.7, 0.15, 0.5)
        horn(0.9, 0.4, 0, 1.12)
      }
      if (name === 'pass') {
        const side = Math.max(-1, Math.min(1, strength ?? 0))
        const level = 0.04 + 0.12 * Math.abs(side)
        burst('bandpass', 1400, 500, 0.22, level, Math.sign(side) * 0.8)
      }
      for (const n of tones[name] ?? []) note(n)
      const hissing = hiss[name]
      if (hissing) burst(...hissing)
    },
    [box],
  )

  // Per frame: engine, wind, siren, music choice and ducking.
  const update = useCallback(
    (run: Run) => {
      const voices = box.voices
      if (!voices) return
      const { view } = run
      const t = voices.ctx.currentTime
      const dt = Math.min(0.1, Math.max(0, t - box.last))
      box.last = t
      const v = view.speed
      let gear = 1
      while (gear < gearTop.length - 1 && v > gearTop[gear]) gear++
      const rpm = Math.min(1, (v - gearTop[gear - 1]) / (gearTop[gear] - gearTop[gear - 1]))
      const idle = view.phase === 'boarding' ? 0 : view.phase === 'countdown' ? 0.15 + 0.25 * Math.sin(t * 9) ** 2 : 0
      const revs = Math.max(idle, rpm)
      const pitch = (70 + revs * 150) * (view.boosting ? 1.15 : 1)
      const engine = voices.engine
      engine.high.frequency.setTargetAtTime(pitch, t, 0.03)
      engine.low.frequency.setTargetAtTime(pitch / 2, t, 0.03)
      engine.filter.frequency.setTargetAtTime(600 + 2400 * revs, t, 0.05)
      const ended = run.ended >= 0
      engine.gain.gain.setTargetAtTime(
        view.phase === 'boarding' ? 0.025 : ended ? 0.06 * Math.max(0, 1 - run.ended / 3) : 0.1,
        t,
        0.1,
      )
      engine.boost.gain.setTargetAtTime(view.boosting ? 0.06 : 0, t, 0.1)
      const rush = Math.min(1, v / tuning.boost)
      voices.wind.gain.gain.setTargetAtTime(0.08 * rush * rush, t, 0.1)
      voices.wind.filter.frequency.setTargetAtTime(500 + rush * 1400 + (view.boosting ? 1200 : 0), t, 0.1)
      // Siren: the nearest pursuer within 150 m, panned to its side.
      let near = 0,
        side = 0
      for (const car of run.cars) {
        if (!car.active || car.role !== 'pursuit') continue
        const d = Math.hypot(car.s - view.s, car.x - view.x)
        const loud = Math.max(0, 1 - d / 150)
        if (loud > near) {
          near = loud
          side = Math.max(-1, Math.min(1, (car.x - view.x) / 8))
        }
      }
      voices.siren.gain.gain.setTargetAtTime(ended ? 0 : near * near * 0.06, t, 0.15)
      voices.siren.pan.pan.setTargetAtTime(side, t, 0.1)
      // LIMITS pack: the nearest member within 120 m.
      let gang = 0,
        gangSide = 0
      for (const car of run.cars) {
        // LIMITS and 新星狂走會 (added by shinsei) share the open-exhaust drone.
        if (!car.active || !(car.gang || car.crew) || car.role === 'down') continue
        const d = Math.hypot(car.s - view.s, car.x - view.x)
        const loud = Math.max(0, 1 - d / 120)
        if (loud > gang) {
          gang = loud
          gangSide = Math.max(-1, Math.min(1, (car.x - view.x) / 6))
        }
      }
      const pack = voices.pack
      const wobble = 1 + 0.06 * Math.sin(t * 5.3) + 0.03 * Math.sin(t * 13.1)
      pack.low.frequency.setTargetAtTime(48 * wobble * (1 + gang * 0.3), t, 0.05)
      pack.high.frequency.setTargetAtTime(73 * wobble * (1 + gang * 0.3), t, 0.05)
      pack.filter.frequency.setTargetAtTime(250 + gang * 1100, t, 0.1)
      pack.gain.gain.setTargetAtTime(ended ? 0 : gang * gang * 0.12, t, 0.15)
      pack.pan.pan.setTargetAtTime(gangSide * 0.8, t, 0.1)
      // Music: the final track from the tunnel's east portal (finalFrom) or after 3 s at heat 4+; back only after 10 s calm before it.
      box.hot = view.heat >= 4 ? box.hot + dt : 0
      box.cool = view.s < finalFrom && view.heat < 2.5 ? box.cool + dt : 0
      let track = box.track
      if (view.s >= finalFrom || box.hot >= 3) track = 'final'
      else if (box.track === 'final' && box.cool >= 10) track = 'run'
      if (track !== box.track && voices.music[track].buffer) {
        box.track = track
        if (box.playing)
          for (const name of ['run', 'final'] as const) {
            const g = voices.music[name].gain.gain
            g.cancelScheduledValues(t)
            g.setTargetAtTime(name === track ? musicLevel : 0, t, 0.5)
          }
      }
      // The music plays from the countdown to the ending whatever start was lost (a count cue before the graph
      // existed, a graph built again, a loop stopped from outside); the endings set playing back to false.
      if (!box.playing && !ended && (view.phase === 'countdown' || view.phase === 'race')) box.playing = true
      if (box.playing && !box.held) {
        wake(voices, box)
        for (const name of ['run', 'final'] as const) startTrack(voices, name, name === box.track ? musicLevel : 0)
      }
      // Ducking: low clock, result screen; the tunnel muffles the music.
      const duck = ended ? 0.4 : view.phase === 'race' && view.clock < 10 ? 0.6 : 1
      if (duck !== box.duck) {
        box.duck = duck
        voices.bus.gain.gain.setTargetAtTime(duck, t, 0.3)
      }
      // Muffled in the tunnel, and a little less behind a cut's veil (added by kaze); the music plays on
      voices.bus.filter.frequency.setTargetAtTime(view.signal < 0.5 ? 700 : view.cut ? 900 : 20000, t, 0.2)
    },
    [box],
  )

  // Pause (added by pause): silence the whole drive through its own output (the shared AudioContext is never
  // suspended) and stop both music loops where they are; resuming starts each again from that point.
  const hold = useCallback(
    (paused: boolean) => {
      const voices = box.voices
      if (!voices || paused === box.held) return
      box.held = paused
      if (!paused) wake(voices, box)
      const { ctx, out } = voices
      const t = ctx.currentTime
      out.gain.cancelScheduledValues(t)
      out.gain.setTargetAtTime(paused ? 0 : 1, t, 0.02)
      for (const name of ['run', 'final'] as const) {
        const track = voices.music[name]
        if (!paused) {
          if (box.playing) startTrack(voices, name, name === box.track ? musicLevel : 0, track.offset)
          continue
        }
        const source = track.source
        if (!source || !track.buffer) continue
        track.offset = (t - track.at) % Math.min(loopEnd, track.buffer.duration)
        track.source = null
        voices.started.delete(source)
        try {
          source.stop()
        } catch {
          // already stopped
        }
        source.disconnect()
      }
    },
    [box],
  )

  return { cue, update, hold }
}

function startTrack(voices: Voices, name: Track, level: number, offset = 0) {
  const track = voices.music[name]
  if (!track.buffer || track.source) return
  const source = voices.ctx.createBufferSource()
  source.buffer = track.buffer
  source.loop = true
  source.loopStart = loopStart
  source.loopEnd = Math.min(loopEnd, track.buffer.duration)
  source.connect(track.gain)
  track.gain.gain.cancelScheduledValues(voices.ctx.currentTime)
  track.gain.gain.setTargetAtTime(level, voices.ctx.currentTime, 0.3)
  voices.started.add(source)
  // Stopped by anything but the pause (which clears the source itself): the next update starts it again.
  source.onended = () => {
    if (track.source !== source) return
    track.source = null
    voices.started.delete(source)
  }
  source.start(0, offset)
  track.at = voices.ctx.currentTime - offset
  track.source = source
}

/** Ask a suspended shared context to run (created before any gesture, or on Safari). Only resume: the shared
 *  context is never suspended or closed here. At most once every `wakeEvery` seconds. */
function wake(voices: Voices, box: { woke: number }) {
  const { ctx } = voices
  if (ctx.state === 'running' || ctx.state === 'closed') return
  const now = performance.now()
  if (now - box.woke < wakeEvery * 1000) return
  box.woke = now
  ctx.resume().catch(() => undefined)
}
