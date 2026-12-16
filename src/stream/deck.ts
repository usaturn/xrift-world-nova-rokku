import type { Lyric } from './lyrics.ts'

export type Track = {
  title: string
  artist: string
  bio: string
  story: string
  path: string
  lyrics: Lyric[]
}

export type DeckState = {
  selected: number
  current: number | null
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'error'
  view: 'guide' | 'about'
  lyricsVisible: boolean
  manualLine: number
  volume: number
}

export function createDeck(tracks: Track[], baseUrl: string, audio: HTMLAudioElement, notify: () => void) {
  let state: DeckState = {
    selected: 0,
    current: null,
    status: 'idle',
    view: 'guide',
    manualLine: 0,
    lyricsVisible: true,
    volume: 6,
  }
  let attempt = 0
  function update(changes: Partial<DeckState>) {
    state = { ...state, ...changes }
    notify()
  }
  function release() {
    ++attempt
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  function stop() {
    release()
    update({ current: null, manualLine: 0, status: 'idle', view: 'about' })
  }
  function fail() {
    release()
    update({ current: null, manualLine: 0, status: 'error', view: 'about' })
  }
  async function play(index: number) {
    // A failed/aborted play() may settle after a different song has started.
    const request = ++attempt
    if (index !== state.current) {
      audio.pause()
      audio.src = baseUrl + tracks[index].path
      update({ current: index, selected: index, manualLine: 0, view: 'about', status: 'loading' })
    } else update({ status: 'loading' })
    try {
      await audio.play()
      if (request === attempt) update({ status: 'playing' })
    } catch {
      if (request === attempt) fail()
    }
  }
  function pause() {
    ++attempt
    audio.pause()
    update({ status: 'paused' })
  }
  function skip(step: number) {
    return play(((state.current ?? state.selected) + step + tracks.length) % tracks.length)
  }
  return {
    get state() {
      return state
    },
    select: (selected: number) => update({ selected, view: 'about' }),
    show: (view: DeckState['view']) => update({ view }),
    toggleLyrics: () => update({ lyricsVisible: !state.lyricsVisible }),
    goToLyric: (manualLine: number) => update({ manualLine }),
    adjust: (step: number) => update({ volume: Math.max(0, Math.min(10, state.volume + step)) }),
    play,
    skip,
    pause,
    stop,
    fail,
    release,
  }
}
export type Deck = ReturnType<typeof createDeck>
