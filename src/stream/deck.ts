import type { Lyric } from './lyrics.ts'

export type Track = {
  id: string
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
  mode: 'random' | 'one' | 'playlist'
  playlist: number[]
  browsingList: boolean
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
    mode: 'random',
    playlist: [],
    browsingList: false,
    manualLine: 0,
    lyricsVisible: true,
    volume: 6,
  }
  let attempt = 0
  const all = tracks.map((_, i) => i)
  const history: number[] = []
  let upcoming: number[] = []

  function shuffle(previous: number, newCycle: boolean) {
    const pool = all.filter((i) => i !== previous)
    const order: number[] = []
    while (pool.length) order.push(...pool.splice(Math.floor(Math.random() * pool.length), 1))
    // Reinsert the last track anywhere except the first slot of a new cycle.
    if (newCycle) order.splice(1 + Math.floor(Math.random() * order.length), 0, previous)
    return order
  }
  function resetShuffle(first: number | null) {
    history.length = 0
    upcoming = first === null ? [] : shuffle(first, false)
  }

  // Draw without replacement. Keep one cycle of history for the back button.
  function randomTrack(current: number, step: number) {
    if (step < 0) {
      const previous = history.pop()
      if (previous === undefined) return current
      upcoming.unshift(current)
      return previous
    }
    history.push(current)
    if (history.length > all.length) history.shift()
    if (!upcoming.length) upcoming = shuffle(current, true)
    return upcoming.shift()!
  }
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
  async function start(index: number, action: 'play' | 'skip' | 'automatic' | 'list') {
    // A failed/aborted play() may settle after a different song has started.
    const request = ++attempt
    const change = index !== state.current
    const restart = action !== 'play'
    const { selected, current, browsingList, playlist } = state
    const follow = action !== 'automatic' || (selected === current && (!browsingList || playlist.includes(index)))
    if (change) {
      audio.pause()
      audio.src = baseUrl + tracks[index].path
    } else if (restart) audio.currentTime = 0
    update({
      current: index,
      selected: follow ? index : state.selected,
      mode: action === 'list' ? 'playlist' : state.mode,
      browsingList: action === 'list' || (browsingList && (!follow || playlist.includes(index))),
      manualLine: change || restart ? 0 : state.manualLine,
      view: follow ? 'about' : state.view,
      status: 'loading',
    })
    try {
      await audio.play()
      if (request === attempt) update({ status: 'playing' })
    } catch {
      if (request === attempt) fail()
    }
  }
  function play(index: number) {
    if (index !== state.current) resetShuffle(index)
    return start(index, 'play')
  }
  function pause() {
    ++attempt
    audio.pause()
    update({ status: 'paused' })
  }
  function skip(step: number, automatic = false) {
    const { current, selected, mode, playlist } = state
    const from = current ?? selected
    let next = from
    if (mode === 'random') {
      if (current === null) resetShuffle(null)
      next = randomTrack(from, step)
    } else if (mode === 'playlist') {
      const i = playlist.indexOf(from)
      next =
        i < 0 ? playlist[step > 0 ? 0 : playlist.length - 1] : playlist[(i + step + playlist.length) % playlist.length]
    } else if (!automatic) {
      next = (from + step + tracks.length) % tracks.length
    }
    return start(next, automatic ? 'automatic' : 'skip')
  }
  function setMode(mode: DeckState['mode']) {
    if (mode === state.mode || (mode === 'playlist' && !state.playlist.length)) return
    if (mode === 'random') resetShuffle(state.current)
    update({ mode })
  }
  function toggleTrack() {
    const { selected, browsingList, mode } = state
    const playlist = [...state.playlist]
    const i = playlist.indexOf(selected)
    if (i < 0) playlist.push(selected)
    else playlist.splice(i, 1)
    const empty = !playlist.length
    if (empty && mode === 'playlist') resetShuffle(state.current)
    update({
      playlist,
      mode: empty && mode === 'playlist' ? 'random' : mode,
      browsingList: browsingList && !empty,
      selected: browsingList && !empty ? playlist[Math.min(i, playlist.length - 1)] : selected,
    })
  }
  function move(step: number) {
    const playlist = [...state.playlist]
    const i = playlist.indexOf(state.selected)
    if (i < 0 || i + step < 0 || i + step >= playlist.length) return
    playlist.splice(i, 1)
    playlist.splice(i + step, 0, state.selected)
    update({ playlist })
  }
  return {
    get state() {
      return state
    },
    select: (selected: number) => update({ selected, view: 'about' }),
    browse: (browsingList: boolean) => {
      const { selected, playlist } = state
      if (browsingList && !playlist.length) return
      update({ browsingList, selected: browsingList && !playlist.includes(selected) ? playlist[0] : selected })
    },
    toggleTrack,
    move,
    setMode,
    playList: () => {
      if (!state.playlist.length) return
      return start(state.playlist[0], 'list')
    },
    ended: () => {
      if (state.status === 'playing') return skip(1, true)
    },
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
