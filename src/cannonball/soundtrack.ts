// One full recording per song. Offsets are seconds in the shipped masters, not estimates from BPM.
import { events, length, marks } from './course'
import { toMain } from './fessler'
import { openings } from './openings'
import type { RunView } from './types'

const tracks = {
  ...openings,
  shinsei: { file: 'music/kishin_ranbu.ogg', title: '鬼神乱舞 － BREAK THE WALL', from: 23.4 },
  limits: { file: 'music/NO_LIMIT_NO_MERCY.ogg', title: 'NO LIMIT, NO MERCY', from: 0 },
  midnight: { file: 'music/kaze_ni_nare_Beyond_the_Midnight.ogg', title: 'KAZEになれ － Beyond the Midnight', from: 58.8 },
  overdrive: { file: 'music/kaze_ni_nare_NARUKAMI_OVERDRIVE.ogg', title: 'KAZEになれ － NARUKAMI OVERDRIVE', from: 14.25 },
  dawn: { file: 'music/yoake_no_cannonball.ogg', title: '夜明けのキャノンボール', from: 0, chorus: 52 },
  final: { file: 'final.mp3', title: '館山港最終区間 – Final Stretch to Tateyama', from: 0 },
}
type Song = keyof typeof tracks
type Cue = Song | 'tunnel'
type RaceCue = 'opening' | Exclude<Cue, 'dawn' | 'run' | 'ignition' | 'final'>

const opening = (view: RunView) => view.setup?.remix ? 'ignition' : 'run'

const [entrance, exit] = marks.undersea
// Play only the lead-in at the east portal. Keep the same buffer for the chorus at the west portal.
const tunnel = { from: 50.68, until: 58.42 }
// Measured in Beyond the Midnight: the first kick lands 770 ms after the west portal cue.
export function midnightBeat(seconds: number) {
  return (seconds - 0.77) * (178.2 / 60)
}

/** Both the piano intro and the chorus bring up the sun over twelve seconds. */
export function dawnProgress(view: RunView, ended: number, music?: ReturnType<typeof createSoundtrack>) {
  if (view.phase !== 'goal') return
  // Silent play uses the result clock. A change of clock must never take the sky back to night.
  const seconds = music?.dawnSeconds ?? ended
  return Math.min(1, Math.max(view.dawn ?? 0, seconds / 12))
}

const recording = (cue: Cue): Song => (cue === 'tunnel' ? 'midnight' : cue)

/** Each encounter advances the score once. Its later phases and disappearance never cue another start. */
function advance(cue: RaceCue, view: RunView, s: number): RaceCue {
  if (view.chase || cue === 'overdrive' || view.cars.some((car) => car.active && car.role === 'pursuit' && car.tier === 2)) return 'overdrive'
  if (cue === 'midnight' || s >= exit) return 'midnight'
  if (cue === 'tunnel' || s >= entrance) return 'tunnel'
  if (cue === 'limits' || view.limits) return 'limits'
  return view.shinsei ? 'shinsei' : cue
}

// Decode just ahead of a possible change. Six stereo buffers at 48 kHz would cost nearly 500 MiB.
const upcoming = events.flatMap(({ kind, start }) => (kind === 'shinsei' || kind === 'limits' ? [{ kind, start }] : []))
function preload(view: RunView, cue: RaceCue, s: number): Song | undefined {
  if (view.phase === 'boarding' || view.phase === 'countdown') return view.chase ? 'overdrive' : opening(view)
  if (view.phase !== 'race') return
  const ahead = 800
  if (s >= length - ahead) return 'dawn'
  if (cue === 'overdrive' || cue === 'tunnel') return
  if (cue === 'midnight') return view.setup?.style === 'duel' || view.heat >= 4 ? 'overdrive' : undefined
  if (s >= entrance - ahead) return 'midnight'
  for (const event of upcoming) {
    if (s >= event.start - ahead && s < event.start) return event.kind
  }
}

type Player = { source: AudioBufferSourceNode; gain: GainNode; at: number }
type Slot = { buffer?: AudioBuffer }

/** Only update() chooses what can start. A late download can never start music after pause, exit or a scene change. */
export function createSoundtrack(ctx: AudioContext, bus: GainNode, load: (file: string) => Promise<AudioBuffer>) {
  const cache = new Map<Song, Slot>()
  const failed = new Set<Song>()
  const players = new Set<Player>()
  // Keep progress separate from playback: the next track may still be loading or need a fallback.
  let raceCue: RaceCue = 'opening'
  let tunnelEnteredAt = 0
  // Keep the actual start time across onended. The recording offset depends on the grade.
  let dawnAt: number | undefined
  let current: Cue | null = null
  let live: Player | null = null
  let paused = false
  let resumeAt = 0

  function prepare(song: Song) {
    if (failed.has(song)) return
    const ready = cache.get(song)
    if (ready) return ready.buffer
    const slot: Slot = {}
    cache.set(song, slot)
    const { file } = tracks[song]
    load(file).then(
      (buffer) => {
        slot.buffer = buffer
      },
      (error: unknown) => {
        failed.add(song)
        console.warn('KAZEになれ の BGM を読み込めませんでした', file, error)
      },
    )
  }

  function disconnect(player: Player) {
    player.source.onended = null
    player.source.disconnect()
    player.gain.disconnect()
    players.delete(player)
    if (live === player) live = null
  }

  function stopAll() {
    for (const player of players) {
      player.source.stop()
      disconnect(player)
    }
  }

  function fade(seconds: number) {
    if (!live) return
    const t = ctx.currentTime
    const volume = live.gain.gain
    const value = volume.value
    volume.cancelScheduledValues(t)
    volume.setValueAtTime(value, t)
    volume.linearRampToValueAtTime(0, t + seconds)
    live.source.stop(t + seconds)
    live = null
  }

  function start(cue: Cue, buffer: AudioBuffer, offset: number) {
    const t = ctx.currentTime
    const end = cue === 'tunnel' ? Math.min(tunnel.until, buffer.duration) : buffer.duration
    if (offset >= end) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = cue === 'run' || cue === 'final'
    if (source.loop) source.loopEnd = Math.min(buffer.duration, (64 * 240) / 174)
    const gain = ctx.createGain()
    source.connect(gain).connect(bus)
    const player = { source, gain, at: t - offset }
    live = player
    players.add(player)
    source.onended = () => disconnect(player)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.6, t + Math.min(0.06, (end - offset) / 2))
    if (cue === 'tunnel') {
      // onended clears the title, but leaves the cue selected through the silence.
      const duration = end - offset
      gain.gain.setTargetAtTime(0, t + Math.max(duration / 2, duration - 0.22), 0.045)
      source.start(t, offset, duration)
    } else source.start(t, offset)
    if (cue === 'dawn') dawnAt = t
  }

  function update(view: RunView) {
    if (paused) return
    const s = view.setup?.style === 'fessler' ? toMain(view.s) : view.s
    let target: Cue | null = null
    if (view.phase === 'race') {
      const cue = advance(raceCue, view, s)
      if (cue === 'tunnel' && raceCue !== cue) tunnelEnteredAt = view.elapsed
      raceCue = cue
      target = cue === 'opening' ? opening(view) : cue
      if (target !== 'tunnel' && failed.has(target)) target = target === 'midnight' || target === 'overdrive' ? 'final' : 'run'
    } else if (view.phase === 'goal' && !failed.has('dawn')) {
      target = 'dawn'
    }
    const next = preload(view, raceCue, s)
    const wanted = target && recording(target)
    const playing = live && current && recording(current)
    for (const song of cache.keys()) {
      if (song === wanted || song === next || song === playing) continue
      cache.delete(song)
    }
    if (next) prepare(next)
    if (!target || !wanted) {
      fade(0.25)
      current = null
      return
    }
    if (target === current) return
    const buffer = prepare(wanted)
    if (!buffer && view.phase === 'race' && target !== 'tunnel') return
    fade(target === 'dawn' ? 0.6 : 0.12)
    if (!buffer) return
    current = target
    if (target === 'tunnel') {
      // If decoding was late, count the time already spent in the tunnel, excluding pauses.
      start(target, buffer, tunnel.from + (view.elapsed - tunnelEnteredAt))
      return
    }
    const grade = view.result?.grade
    const chorus = target === 'dawn' && (grade === 'NEURO' || grade === 'S')
    start(target, buffer, chorus ? tracks.dawn.chorus : tracks[target].from)
  }

  function hold(value: boolean) {
    if (value === paused) return
    paused = value
    if (paused) {
      resumeAt = live ? ctx.currentTime - live.at : -1
      if (live?.source.loop) resumeAt %= live.source.loopEnd
      stopAll()
    } else if (current && resumeAt >= 0) {
      const buffer = cache.get(recording(current))?.buffer
      if (buffer) start(current, buffer, resumeAt)
    }
  }

  function dispose() {
    stopAll()
    cache.clear()
  }

  return {
    update,
    hold,
    dispose,
    get title() {
      return live && current ? tracks[recording(current)].title : undefined
    },
    get midnightBeat() {
      return live && current === 'midnight' ? midnightBeat(ctx.currentTime - live.at - tracks.midnight.from) : undefined
    },
    get dawnSeconds() {
      if (dawnAt !== undefined) return ctx.currentTime - dawnAt
      // Wait for decoding unless the recording failed or was too short to start.
      if (!failed.has('dawn') && current !== 'dawn') return 0
    },
  }
}
