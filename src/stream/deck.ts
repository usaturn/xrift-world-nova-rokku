import type { Lyric } from './lyrics.ts'

export type Track = {
  id: string
  title: string
  lockedTitle?: string
  artist: string
  bio: string
  story: string
  credit?: { year: string; source: string }
  path: string
  lyrics: Lyric[]
}

export type DeckState = {
  selected: number
  current: number | null
  playback: number
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'error'
  view: 'guide' | 'profile' | 'about'
  mode: 'random' | 'one' | 'playlist'
  playlist: number[]
  screen: 'artists' | 'artist' | 'track' | 'playlist'
  lyricsVisible: boolean
  manualLine: number
  volume: number
}

/** Hidden tracks: which ones are still locked, and which were unlocked but not heard yet */
export type Gate = {
  /** The unlock condition while the track is locked; undefined once it can play */
  lock: (index: number) => string | undefined
  isNew: (index: number) => boolean
  heard: (index: number) => void
}
const open: Gate = { lock: () => undefined, isNew: () => false, heard: () => {} }

export function createDeck(
  tracks: Track[],
  baseUrl: string,
  audio: HTMLAudioElement,
  notify: () => void,
  gate: Gate = open,
) {
  let state: DeckState = {
    selected: 0,
    current: null,
    playback: 0,
    status: 'idle',
    view: 'guide',
    mode: 'random',
    playlist: [],
    screen: 'artists',
    manualLine: 0,
    lyricsVisible: true,
    volume: 6,
  }
  let attempt = 0
  const all = tracks.map((_, i) => i)
  // A locked track never starts: not by choice, skip, shuffle, repeat or the playlist.
  const playable = (index: number) => !gate.lock(index)
  // Use the first available recording as the artist's anchor, never as
  // an implicit playback choice. Playlist order is independent of this index.
  const byArtist = new Map<string, number[]>()
  for (const i of all) {
    const name = tracks[i].artist
    const songs = byArtist.get(name)
    if (songs) songs.push(i)
    else byArtist.set(name, [i])
  }
  const artists = [...byArtist.values()].map((songs) => songs[0])
  const history: number[] = []
  let upcoming: number[] = []
  // Tracks left out of the current cycle because they were locked when it was dealt.
  let held: number[] = []

  function shuffle(previous: number, newCycle: boolean) {
    const pool = all.filter((i) => i !== previous && playable(i))
    held = all.filter((i) => !playable(i))
    const order: number[] = []
    while (pool.length) order.push(...pool.splice(Math.floor(Math.random() * pool.length), 1))
    // Reinsert the last track anywhere except the first slot of a new cycle.
    if (newCycle && playable(previous)) order.splice(1 + Math.floor(Math.random() * order.length), 0, previous)
    return order
  }
  // A track unlocked mid-cycle joins the rest of this cycle at a random place.
  function admitUnlocked() {
    held = held.filter((i) => {
      if (!playable(i)) return true
      if (upcoming.length) upcoming.splice(Math.floor(Math.random() * (upcoming.length + 1)), 0, i)
      return false
    })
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
      if (playable(current)) upcoming.unshift(current)
      return previous
    }
    if (playable(current)) {
      history.push(current)
      if (history.length > all.length) history.shift()
    }
    admitUnlocked()
    while (upcoming.length && !playable(upcoming[0])) upcoming.shift()
    if (!upcoming.length) upcoming = shuffle(current, true)
    return upcoming.shift() ?? current
  }
  // The next playable track along a list, wrapping around. From outside the list, start at its end.
  function along(list: number[], from: number, step: number) {
    const n = list.length
    const i = list.indexOf(from)
    for (let k = 1; k <= n; k++) {
      const next = i < 0 ? list[step > 0 ? k - 1 : n - k] : list[(((i + step * k) % n) + n) % n]
      if (playable(next)) return next
    }
    return from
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
    update({ current: null, manualLine: 0, status: 'idle' })
  }
  function fail() {
    release()
    update({ current: null, manualLine: 0, status: 'error' })
  }
  async function start(index: number, action: 'play' | 'skip' | 'automatic' | 'list') {
    if (!playable(index)) return
    // A failed/aborted play() may settle after a different song has started.
    const request = ++attempt
    const change = index !== state.current
    const restart = action !== 'play'
    const { selected, current, screen, playlist } = state
    const listed = playlist.includes(index)
    const inList = screen === 'playlist' && listed
    // A deliberate song choice starts the loop. Keep the user's mode on
    // resume, skip and shuffle, even when they land on a listed song.
    const startLoop = action === 'list' || (action === 'play' && change && listed)
    // Resume and unattended track changes should not interrupt browsing.
    const readingCurrent = state.view === 'about' && selected === current && (screen === 'track' || inList)
    const follow = action === 'automatic' ? readingCurrent : restart || change
    const nextScreen = action === 'list' || inList ? 'playlist' : 'track'
    if (change) {
      audio.pause()
      audio.src = baseUrl + tracks[index].path
    } else if (restart) audio.currentTime = 0
    gate.heard(index)
    update({
      current: index,
      // Repeating the same track starts a new display. Resuming keeps it.
      playback: change || restart ? request : state.playback,
      selected: follow ? index : state.selected,
      mode: startLoop ? 'playlist' : state.mode,
      screen: follow ? nextScreen : screen,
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
    if (!playable(index)) return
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
      next = along(playlist, from, step)
    } else if (!automatic) {
      next = along(all, from, step)
    }
    return start(next, automatic ? 'automatic' : 'skip')
  }
  function setMode(mode: DeckState['mode']) {
    if (mode === state.mode || (mode === 'playlist' && !state.playlist.length)) return
    if (mode === 'random') resetShuffle(state.current)
    update({ mode })
  }
  function toggleTrack() {
    const { selected, screen, mode } = state
    const browsingList = screen === 'playlist'
    const playlist = [...state.playlist]
    const i = playlist.indexOf(selected)
    // A locked track cannot be added. Removing always works.
    if (i < 0 && !playable(selected)) return
    if (i < 0) playlist.push(selected)
    else playlist.splice(i, 1)
    const empty = !playlist.length
    if (empty && mode === 'playlist') resetShuffle(state.current)
    update({
      playlist,
      mode: empty && mode === 'playlist' ? 'random' : mode,
      screen: browsingList && empty ? 'track' : screen,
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
    artists,
    songsBy: (index: number) => byArtist.get(tracks[index].artist)!,
    openArtist: (selected: number) => update({ selected, screen: 'artist', view: 'profile' }),
    select: (selected: number) =>
      update({ selected, screen: state.screen === 'playlist' ? 'playlist' : 'track', view: 'about' }),
    browse: (browsingList: boolean) => {
      const { selected, playlist } = state
      if (browsingList && !playlist.length) return
      update({
        screen: browsingList ? 'playlist' : 'artists',
        view: browsingList ? 'about' : 'guide',
        selected: browsingList && !playlist.includes(selected) ? playlist[0] : selected,
      })
    },
    artistPage: (selected: number) => update({ selected, screen: 'artists', view: 'guide' }),
    toggleTrack,
    move,
    setMode,
    playList: () => {
      const first = state.playlist.find(playable)
      if (first === undefined) return
      return start(first, 'list')
    },
    lock: gate.lock,
    isNew: gate.isNew,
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
