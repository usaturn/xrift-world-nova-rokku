export type Track = {
  title: string
  artist: string
  bio: string
  story: string
  path: string
  pages: string[][]
}

// Preserve the line breaks of the supplied plain-text verses. The H1 may include a file extension.
export function lyricPages(markdown: string) {
  const body = markdown.replace(/^\uFEFF?#[ \t]+[^\n]*/, '').trim()
  if (!body) return []
  return body.split(/\r?\n\s*\r?\n/).flatMap((verse) => {
    const lines = verse.split(/\r?\n/)
    const pages: string[][] = []
    for (let i = 0; i < lines.length; i += 6) pages.push(lines.slice(i, i + 6))
    return pages
  })
}

export type DeckState = {
  selected: number
  current: number | null
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'error'
  view: 'guide' | 'about' | 'lyrics'
  page: number
  volume: number
}

export function createDeck(tracks: Track[], baseUrl: string, audio: HTMLAudioElement, notify: () => void) {
  let state: DeckState = { selected: 0, current: null, status: 'idle', view: 'guide', page: 0, volume: 6 }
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
    update({ current: null, page: 0, status: 'idle', view: 'about' })
  }
  function fail() {
    release()
    update({ current: null, page: 0, status: 'error', view: 'about' })
  }
  async function play(index: number) {
    // A failed/aborted play() may settle after a different song has started.
    const request = ++attempt
    if (index !== state.current) {
      audio.pause()
      audio.src = baseUrl + tracks[index].path
      update({ current: index, selected: index, page: 0, view: 'lyrics', status: 'loading' })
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
    turn(step: number) {
      if (state.current == null) return
      const last = tracks[state.current].pages.length - 1
      update({ page: Math.max(0, Math.min(state.page + step, last)) })
    },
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
