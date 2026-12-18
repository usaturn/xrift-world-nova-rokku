import { useWorldAudio, useXRift } from '@xrift/world-components'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { AudioLoader } from 'three'
import type { Cue } from './night'

// Frequency sweep, duration, gain, and optional start offset for each note.
type Note = [number, number, number, number, number?]
const tones: Record<Cue, Note[]> = {
  wave: [
    [165, 165, 0.24, 0.07],
    [330, 660, 0.45, 0.07, 0.24],
  ],
  shot: [
    [520, 45, 0.125, 0.12],
    [97, 33, 0.18, 0.13],
  ],
  hurt: [[237, 92, 0.14, 0.08]],
  kill: [
    [784, 784, 0.105, 0.055],
    [1175, 1175, 0.18, 0.055, 0.065],
  ],
  boost: [
    [587, 880, 0.19, 0.07],
    [880, 1175, 0.24, 0.07, 0.1],
    [1175, 1760, 0.31, 0.07, 0.2],
  ],
  ready: [
    [470, 670, 0.06, 0.06],
    [690, 920, 0.08, 0.06, 0.08],
  ],
  danger: [
    [153, 87, 0.37, 0.12],
    [165, 80, 0.43, 0.11, 0.12],
  ],
  grade: [
    [659, 988, 0.16, 0.06],
    [988, 1318, 0.2, 0.07, 0.12],
    [1318, 1976, 0.45, 0.07, 0.26],
  ],
  shield: [
    [196, 587, 0.3, 0.06],
    [294, 880, 0.34, 0.05, 0.04],
  ],
  switch: [
    [510, 690, 0.08, 0.08],
    [980, 1530, 0.12, 0.04, 0.05],
  ],
  blast: [
    [1300, 130, 0.09, 0.08],
    [270, 37, 0.27, 0.14],
    [108, 26, 0.63, 0.2, 0.024],
    [780, 75, 0.35, 0.045, 0.09],
  ],
  over: [
    [330, 55, 1.55, 0.14],
    [165, 41, 1.8, 0.12],
  ],
  // Light-blade swing: a low hum swelling upward under a thin airy whoosh.
  slash: [
    [150, 330, 0.17, 0.05],
    [1400, 2800, 0.11, 0.022, 0.02],
  ],
  // Blade connects: a bright rising "shing" that rings out a fifth above.
  slice: [
    [1760, 2637, 0.07, 0.045],
    [2637, 2637, 0.22, 0.04, 0.05],
  ],
  // Dance of death: a soft swell under a minor arpeggio that sways down and up as it climbs.
  dance: [
    [220, 330, 0.5, 0.035],
    [659, 784, 0.16, 0.035, 0.04],
    [988, 880, 0.16, 0.03, 0.13],
    [1319, 1175, 0.18, 0.03, 0.22],
    [1760, 1976, 0.32, 0.025, 0.31],
  ],
  // Wave 5 cleared: a rising major arpeggio that lands on a held chord over a low swell.
  clear: [
    [523, 523, 0.13, 0.06],
    [659, 659, 0.13, 0.06, 0.11],
    [784, 784, 0.13, 0.06, 0.22],
    [262, 523, 0.9, 0.05, 0.33],
    [1047, 1047, 0.95, 0.055, 0.33],
    [1319, 1319, 0.95, 0.04, 0.35],
    [1568, 1568, 1.0, 0.032, 0.37],
  ],
  // A hidden track opens: bright chimes stepping up after the clear fanfare.
  unlock: [
    [1568, 1568, 0.22, 0.04, 1.05],
    [2093, 2093, 0.22, 0.04, 1.17],
    [2637, 2637, 0.3, 0.035, 1.29],
    [3136, 3136, 0.6, 0.03, 1.41],
  ],
  // Finishing blow: a quick rising cut that opens into a ringing golden major chord.
  finisher: [
    [392, 784, 0.08, 0.05],
    [131, 98, 0.24, 0.05, 0.06],
    [1047, 1047, 0.34, 0.035, 0.06],
    [1319, 1319, 0.38, 0.03, 0.08],
    [1568, 1568, 0.42, 0.025, 0.1],
  ],
}

const levels: Partial<Record<Cue, number>> = {
  shot: 0.38,
  hurt: 0.18,
  kill: 0.32,
  ready: 0.45,
  danger: 0.52,
}

export function useCues(enabled: boolean, paused = false) {
  const { getContext, getDestination } = useWorldAudio()
  const { baseUrl } = useXRift()
  const voices = useMemo(() => new Set<AudioScheduledSourceNode>(), [])
  const clips = useMemo(() => new Map<string, AudioBuffer>(), [])
  // A looping source cannot pause, so resuming starts a new one at `offset`; `at` is when offset 0 played.
  const bgm = useMemo(
    () => ({ buffer: null as AudioBuffer | null, source: null as AudioBufferSourceNode | null, at: 0, offset: 0 }),
    [],
  )
  const music = useRef<GainNode | null>(null)
  const halted = useRef(paused)
  const ended = useRef(false)

  const playMusic = useCallback(() => {
    const gain = music.current
    if (!bgm.buffer || !gain || bgm.source || ended.current) return
    const ctx = getContext()
    const source = ctx.createBufferSource()
    source.buffer = bgm.buffer
    source.loop = true
    source.connect(gain)
    voices.add(source)
    source.start(0, bgm.offset)
    bgm.at = ctx.currentTime - bgm.offset
    bgm.source = source
  }, [getContext, bgm, voices])

  // Decode off the gameplay path. Until a sample is ready, its original synth cue still plays.
  useEffect(() => {
    if (!enabled) return
    const loader = new AudioLoader()
    let active = true
    for (const name of [...Object.keys(levels), 'midnight']) {
      loader.load(
        baseUrl + 'harpo/' + name + '.mp3',
        (buffer) => {
          if (!active) return
          if (name !== 'midnight') {
            clips.set(name, buffer)
            return
          }
          const gain = getContext().createGain()
          gain.gain.value = 0.23
          gain.connect(getDestination())
          music.current = gain
          bgm.buffer = buffer
          if (!halted.current) playMusic()
        },
        undefined,
        () => console.warn('ハーポ・ドライブの音声を読み込めませんでした', name),
      )
    }
    return () => {
      active = false
      for (const voice of voices) {
        voice.stop()
        voice.disconnect()
      }
      voices.clear()
      clips.clear()
      music.current?.disconnect()
      music.current = null
      bgm.buffer = null
      bgm.source = null
      bgm.offset = 0
    }
  }, [enabled, getContext, getDestination, baseUrl, voices, clips, bgm, playMusic])

  // Pause silences only the arcade voices; the shared AudioContext keeps running for the world.
  useEffect(() => {
    halted.current = paused
    if (!enabled) return
    if (!paused) {
      playMusic()
      return
    }
    if (bgm.source && bgm.buffer) bgm.offset = (getContext().currentTime - bgm.at) % bgm.buffer.duration
    bgm.source = null
    for (const voice of voices) {
      voice.stop()
      voice.disconnect()
    }
    voices.clear()
  }, [enabled, paused, getContext, bgm, voices, playMusic])

  return (event: Cue) => {
    if (event === 'over') ended.current = true
    if (!enabled || paused) return
    const ctx = getContext()
    const t0 = ctx.currentTime
    const volume = music.current?.gain
    if (volume && (event === 'danger' || event === 'over')) {
      volume.cancelScheduledValues(t0)
      volume.setTargetAtTime(event === 'over' ? 0 : 0.085, t0, 0.06)
      if (event === 'danger') volume.setTargetAtTime(0.23, t0 + 0.7, 0.17)
    }

    function play(voice: AudioScheduledSourceNode, gain: GainNode, start: number) {
      voice.connect(gain).connect(getDestination())
      voices.add(voice)
      voice.onended = () => {
        voices.delete(voice)
        voice.disconnect()
        gain.disconnect()
      }
      voice.start(start)
    }
    const clip = clips.get(event)
    if (clip) {
      const voice = ctx.createBufferSource()
      voice.buffer = clip
      if (event === 'hurt' || event === 'danger') voice.playbackRate.value = 0.86 + Math.random() * 0.21
      const gain = ctx.createGain()
      gain.gain.value = levels[event]!
      play(voice, gain, t0)
      return
    }
    for (const [from, to, duration, level, delay = 0] of tones[event]) {
      const voice = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = t0 + delay
      voice.type = event === 'shot' || event === 'danger' ? 'sawtooth' : 'triangle'
      voice.frequency.setValueAtTime(from, t)
      voice.frequency.exponentialRampToValueAtTime(to, t + duration)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(level, t + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      play(voice, gain, t)
      voice.stop(t + duration)
    }
  }
}
