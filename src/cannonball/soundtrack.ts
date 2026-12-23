// One full recording per song. Offsets are seconds in the shipped masters, not estimates from BPM.
import { events, length, marks } from './course'
import type { RunView } from './types'

const tracks = {
  ignition: { file: 'music/IGNITION.ogg', title: 'IGNITION － 夜を盗め' },
  shinsei: { file: 'music/kishin_ranbu.ogg', title: '鬼神乱舞 － BREAK THE WALL' },
  limits: { file: 'music/NO_LIMIT_NO_MERCY.ogg', title: 'NO LIMIT, NO MERCY' },
  midnight: { file: 'music/kaze_ni_nare_Beyond_the_Midnight.ogg', title: 'KAZEになれ － Beyond the Midnight' },
  overdrive: { file: 'music/kaze_ni_nare_NARUKAMI_OVERDRIVE.ogg', title: 'KAZEになれ － NARUKAMI OVERDRIVE' },
  dawn: { file: 'music/yoake_no_cannonball.ogg', title: '夜明けのキャノンボール' },
  // Keep the two original instrumentals for devices that cannot decode Ogg Opus.
  run: { file: 'run.mp3', title: '真夜中弾丸行 – Midnight Cannonball' },
  final: { file: 'final.mp3', title: '館山港最終区間 – Final Stretch to Tateyama' },
}
type Song = keyof typeof tracks
type Part = { song: Song; from: number; until?: number }
const parts = {
  launch: { song: 'ignition', from: 11.1 },
  riders: { song: 'shinsei', from: 23.4 },
  wall: { song: 'shinsei', from: 48.5 },
  pack: { song: 'limits', from: 0 },
  mercy: { song: 'limits', from: 10.46 },
  tunnel: { song: 'midnight', from: 50.68, until: 58.42 },
  exit: { song: 'midnight', from: 58.8 },
  pursuit: { song: 'overdrive', from: 14.25 },
  piano: { song: 'dawn', from: 0 },
  chorus: { song: 'dawn', from: 52 },
  run: { song: 'run', from: 0 },
  final: { song: 'final', from: 0 },
} satisfies Record<string, Part>

const [entrance, exit] = marks.undersea

function select(view: RunView, armyFinale: boolean): Part | null {
  if (view.phase === 'goal') {
    const grade = view.result?.grade
    return grade === 'NEURO' || grade === 'S' ? parts.chorus : parts.piano
  }
  if (view.phase !== 'race') return null
  if (armyFinale) return parts.pursuit
  // The LIMITS result can still be on screen when the car enters the tunnel.
  if (view.s >= exit) return parts.exit
  if (view.s >= entrance) return parts.tunnel
  if (view.limits) return view.limits.phase === 'approach' ? parts.pack : parts.mercy
  if (view.shinsei) return view.shinsei.phase === 'approach' ? parts.riders : parts.wall
  return parts.launch
}

// Decode just ahead of a possible change. Six stereo buffers at 48 kHz would cost nearly 500 MiB.
const upcoming = events.flatMap(({ kind, start }) => (kind === 'shinsei' || kind === 'limits' ? [{ kind, start }] : []))
function preload(view: RunView): Song | undefined {
  if (view.phase === 'boarding' || view.phase === 'countdown') return 'ignition'
  if (view.phase !== 'race') return
  const ahead = 800
  if (view.s >= length - ahead) return 'dawn'
  if (view.s >= entrance) return view.heat >= 4 ? 'overdrive' : undefined
  if (view.s >= entrance - ahead) return 'midnight'
  for (const event of upcoming) {
    if (view.s >= event.start - ahead && view.s < event.start) return event.kind
  }
}

type Player = { source: AudioBufferSourceNode; gain: GainNode; at: number }
type Slot = { buffer?: AudioBuffer }

/** Only update() chooses what can start. A late download can never start music after pause, exit or a scene change. */
export function createSoundtrack(ctx: AudioContext, bus: GainNode, load: (file: string) => Promise<AudioBuffer>) {
  const cache = new Map<Song, Slot>()
  const failed = new Set<Song>()
  const players = new Set<Player>()
  let current: Part | null = null
  let live: Player | null = null
  let paused = false
  let resumeAt = 0
  let launchAt = parts.launch.from
  let armyFinale = false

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
    if (current === parts.launch) launchAt = t - live.at
    const volume = live.gain.gain
    const value = volume.value
    volume.cancelScheduledValues(t)
    volume.setValueAtTime(value, t)
    volume.linearRampToValueAtTime(0, t + seconds)
    live.source.stop(t + seconds)
    live = null
  }

  function start(part: Part, buffer: AudioBuffer, offset: number) {
    const t = ctx.currentTime
    const end = part.until ?? buffer.duration
    if (offset >= end) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = part === parts.run || part === parts.final
    if (source.loop) source.loopEnd = Math.min(buffer.duration, (64 * 240) / 174)
    const gain = ctx.createGain()
    source.connect(gain).connect(bus)
    const player = { source, gain, at: t - offset }
    live = player
    players.add(player)
    source.onended = () => disconnect(player)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.6, t + 0.06)
    if (part.until) {
      // Leave room for silence even on a slow run. The exit itself cues the downbeat.
      const stop = t + end - offset
      gain.gain.setTargetAtTime(0, Math.max(t, stop - 0.22), 0.045)
      source.start(t, offset, end - offset)
    } else source.start(t, offset)
  }

  function update(view: RunView) {
    if (paused) return
    // The army's arrival scores the rest of the race, even if the car is taken down or outrun.
    if (view.phase === 'race' && !armyFinale) {
      armyFinale = view.cars.some((car) => car.active && car.role === 'pursuit' && car.tier === 2)
    }
    let part = select(view, armyFinale)
    if (part && failed.has(part.song)) {
      part = view.phase === 'race' ? (view.s >= entrance ? parts.final : parts.run) : null
    }
    const next = preload(view)
    // Only the opening song needs to resume after a gang encounter.
    const keepLaunch = view.phase === 'race' && view.s < entrance
    for (const song of cache.keys()) {
      if (song === part?.song || song === next || (keepLaunch && song === 'ignition')) continue
      if (live && current?.song === song) continue
      cache.delete(song)
    }
    if (next) prepare(next)
    if (!part) {
      fade(0.25)
      current = null
      return
    }
    const buffer = prepare(part.song)
    if (part === current) return
    if (!buffer && view.phase === 'race') return
    fade(part === parts.piano || part === parts.chorus ? 0.6 : 0.12)
    if (!buffer) return
    current = part
    start(part, buffer, part === parts.launch ? launchAt : part.from)
  }

  function hold(value: boolean) {
    if (value === paused) return
    paused = value
    if (paused) {
      resumeAt = live ? ctx.currentTime - live.at : -1
      if (live?.source.loop) resumeAt %= live.source.loopEnd
      stopAll()
    } else if (current && resumeAt >= 0) {
      const buffer = cache.get(current.song)?.buffer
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
      // The selected part can outlive its audio, e.g. while waiting for the tunnel exit.
      return live && current ? tracks[current.song].title : undefined
    },
  }
}
