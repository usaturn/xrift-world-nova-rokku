import { useWorldAudio } from '@xrift/world-components'
import { useEffect, useMemo } from 'react'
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
  over: [
    [330, 55, 1.55, 0.14],
    [165, 41, 1.8, 0.12],
  ],
}

export function useCues(enabled: boolean) {
  const { getContext, getDestination } = useWorldAudio()
  const voices = useMemo(() => new Set<OscillatorNode>(), [])
  useEffect(
    () => () => {
      for (const voice of voices) voice.stop()
      voices.clear()
    },
    [voices],
  )
  return (event: Cue) => {
    if (!enabled) return
    const ctx = getContext()
    for (const [from, to, duration, level, delay = 0] of tones[event]) {
      const voice = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime + delay
      voice.type = event === 'shot' || event === 'danger' ? 'sawtooth' : 'triangle'
      voice.frequency.setValueAtTime(from, t)
      voice.frequency.exponentialRampToValueAtTime(to, t + duration)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(level, t + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      voice.connect(gain).connect(getDestination())
      voices.add(voice)
      voice.onended = () => {
        voices.delete(voice)
        voice.disconnect()
        gain.disconnect()
      }
      voice.start(t)
      voice.stop(t + duration)
    }
  }
}
