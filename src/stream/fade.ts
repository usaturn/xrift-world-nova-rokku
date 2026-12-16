import type { DeckState } from './deck.ts'
import { fadeSeconds } from './lyrics.ts'

export type SongLayer = {
  state: DeckState | null
  panel: HTMLCanvasElement | null
  seconds: number
  opacity: number
}

function emptyLayer(): SongLayer {
  return { state: null, panel: null, seconds: 0, opacity: 0 }
}

function clear(layer: SongLayer) {
  if (layer.state) Object.assign(layer, emptyLayer())
}

// Keep each song on its own surface. The shared media element is already
// rewound by the time the next song starts, so freeze the last drawn frame.
export function createSongFade() {
  const layers = [emptyLayer(), emptyLayer()]
  let [current, previous] = layers
  let started = 0

  function update(state: DeckState, seconds: number, panel: HTMLCanvasElement, now: number) {
    if (state.current === null) {
      clear(current)
      clear(previous)
      return null
    }
    if (current.state?.playback !== state.playback) {
      // On rapid skips retain the more visible song instead of stacking fades.
      const keep = current.opacity >= previous.opacity ? current : previous
      const spare = keep === current ? previous : current
      if (state.status === 'loading') {
        if (!keep.state) return null
        clear(spare)
        keep.opacity = 1
        return keep
      }
      previous = keep
      current = spare
      started = now
    }
    current.state = state
    current.panel = panel
    current.seconds = seconds
    const t = previous.state ? Math.min(1, Math.max(0, (now - started) / fadeSeconds)) : 1
    current.opacity = t * t * (3 - 2 * t)
    previous.opacity = 1 - current.opacity
    if (previous.opacity > 0) return previous
    clear(previous)
    return null
  }
  return { layers, update }
}
