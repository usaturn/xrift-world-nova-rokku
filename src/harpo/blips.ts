import { useWorldAudio } from '@xrift/world-components'
import { useCallback } from 'react'

// Short storefront cues: frequency sweep, duration, gain and start offset per note.
type Note = [number, number, number, number, number?]
export type Blip = 'switch' | 'page' | 'open' | 'close'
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
}

export function useBlips(enabled: boolean) {
  const { getContext, getDestination } = useWorldAudio()
  return useCallback(
    (blip: Blip) => {
      if (!enabled) return
      const ctx = getContext()
      const t0 = ctx.currentTime
      for (const [from, to, duration, level, delay = 0] of notes[blip]) {
        const voice = ctx.createOscillator()
        const gain = ctx.createGain()
        const t = t0 + delay
        voice.type = 'square'
        voice.frequency.setValueAtTime(from, t)
        voice.frequency.exponentialRampToValueAtTime(to, t + duration)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(level * 0.6, t + 0.005)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
        voice.connect(gain).connect(getDestination())
        voice.onended = () => {
          voice.disconnect()
          gain.disconnect()
        }
        voice.start(t)
        voice.stop(t + duration)
      }
    },
    [enabled, getContext, getDestination],
  )
}
