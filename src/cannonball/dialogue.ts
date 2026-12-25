import type { Job } from './jobs'
import type { ChatKey } from './radio'
import type { FeedLine, RunView } from './types'

export const trueEnding = { voice: 'ending.true', text: 'いい走りだ、カゼ！　次は俺が止めてみせるよ！' }

// One-based take numbers match the script. A missing take stays text-only, even for the same speaker.
const countdown = 'countdown.1'
const recorded = new Set<string>([
  countdown, 'airport.1', 'armyRadio.1', 'tumblerImpact.1', 'tumblerJammed.1',
  'shinseiQueen.1', 'shinseiQueenGone.1', 'shinseiWrecked.1',
  'reiFirst.1', 'reiWithdraw.1', 'reiBreakout.1', 'reiRoadblock.1',
  'modeEscape.1', 'tutorial.1', 'nitroEmpty.1', 'nitroFull.1', 'damage.1', 'damage.2',
  'dakClose.1', 'tunnel.1', 'duelWarning.1', 'wrecked.1',
  'gateFork.1', 'gateClosed.1', 'trunk.1', 'gateApproach.1', 'gateOpen.1', 'guardAim.1', 'gateReturn.1',
] satisfies `${ChatKey}.${number}`[])

export function radioVoice(key: ChatKey, index: number, duel: boolean) {
  const id = key + '.' + (index + 1)
  if (!recorded.has(id)) return
  return duel && key === 'tumblerJammed' ? 'narukamiJammed.1' : id
}

export function jobVoice(job: Job) {
  if (job === 'steel' || job === 'eco') return 'job.' + job
}

// The two pilots and the impact call are louder than the rest of the radio masters.
const level: Record<string, number> = { 'tumblerJammed.1': 0.58, 'narukamiJammed.1': 0.72, 'tumblerImpact.1': 0.55 }
export const voiceLevel = (id: string) => level[id] ?? 1
export const voiceFile = (id: string) => 'voices/' + id + '.mp3'

/** One speaker at a time. A download only fills the cache. The next frame decides if the line is still timely. */
export function createDialogue(ctx: AudioContext, output: AudioNode, backing: AudioParam, load: (file: string) => Promise<AudioBuffer>) {
  const cache = new Map<string, AudioBuffer | null>()
  const channel = ctx.createGain()
  channel.connect(output)
  let last: FeedLine | undefined
  let finished = false
  let pending: Pick<FeedLine, 'voice' | 'age' | 'urgent'> | undefined
  let live: AudioBufferSourceNode | undefined
  let started = 0
  let held = false
  let resume: { buffer: AudioBuffer; offset: number } | undefined

  function prepare(id: string) {
    if (cache.has(id)) return
    cache.set(id, null)
    load(voiceFile(id)).then(
      buffer => cache.set(id, buffer),
      error => {
        // Drop this call. A later occurrence can retry without a request every frame.
        cache.delete(id)
        if (pending?.voice === id) pending = undefined
        console.warn('KAZEになれ の台詞を読み込めませんでした', id, error)
      },
    )
  }

  function stop() {
    if (!live) return
    live.onended = null
    live.stop()
    live.disconnect()
    live = undefined
    backing.setTargetAtTime(1, ctx.currentTime, 0.15)
  }

  function start(buffer: AudioBuffer, offset = 0) {
    if (offset >= buffer.duration) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(channel)
    source.onended = () => {
      source.disconnect()
      live = undefined
      backing.setTargetAtTime(1, ctx.currentTime, 0.15)
    }
    live = source
    started = ctx.currentTime - offset
    backing.setTargetAtTime(0.4, ctx.currentTime, 0.04)
    source.start(ctx.currentTime, offset)
  }

  function update(view: RunView, tunnel: boolean, ended: number) {
    if (held) return
    // Several urgent calls can air in one tick. The last caption alone can hide a voiced order.
    const { feed, result } = view
    const newest = feed[feed.length - 1]
    if (result && !finished) {
      finished = true
      stop()
      pending = undefined
      if (result.ending === 'true') {
        pending = { age: 0, voice: trueEnding.voice }
      } else if (result.reason === 'wrecked') pending = newest
    } else if (!result && tunnel) {
      stop()
      pending = undefined
    } else if (!result && newest !== last) {
      if (last && !feed.includes(last)) {
        pending = undefined
        stop()
      }
      for (let i = feed.length - 1; i >= 0 && feed[i] !== last; i--) {
        if (feed[i].voice) {
          pending = feed[i]
          break
        }
      }
    }
    last = newest
    if (!pending?.voice) return
    if (pending.age > 2.5 || ended > 2.5) {
      pending = undefined
      return
    }
    const id = pending.voice
    prepare(id)
    const buffer = cache.get(id)
    if (!buffer || ctx.state !== 'running' || (live && !pending.urgent)) return
    stop()
    channel.gain.value = voiceLevel(id)
    start(buffer)
    pending = undefined
  }

  function hold(value: boolean) {
    held = value
    if (value && live?.buffer) {
      resume = { buffer: live.buffer, offset: ctx.currentTime - started }
      stop()
    } else if (!value && resume) {
      start(resume.buffer, resume.offset)
      resume = undefined
    }
  }

  prepare(countdown)
  function dispose() {
    stop()
    channel.disconnect()
  }

  return { update, hold, dispose }
}
