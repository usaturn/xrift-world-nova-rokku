import type { Job } from './jobs'
import { chats, voicedSpeakers, type ChatKey } from './radio.ts'
import type { FeedLine, RunView } from './types'

export const trueEnding = { voice: 'ending.true', text: 'いい走りだ、カゼ！　次は俺が止めてみせるよ！' }
export const escapeEnding = { voice: 'ending.escape', text: '雷より速い奴がいるとはな。今夜からお前が、カゼだ' }

// The two pilots share a script except for the Dark Tumbler's launch.
export function radioVoice(key: ChatKey, index: number, duel: boolean) {
  const { who, lines } = chats[key]
  if (!voicedSpeakers.has(who) || !lines[index]) return
  if (duel && key === 'tumblerLaunch') return
  const take = duel && (key === 'tumblerJammed' || key === 'tumblerCapture') ? key.replace('tumbler', 'narukami') : key
  return take + '.' + (index + 1)
}

export function jobVoice(job: Job) {
  return 'job.' + job
}

// The original jamming and impact calls are louder than the rest of the radio masters.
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
  type Line = Pick<FeedLine, 'voice' | 'age' | 'urgent' | 'voiceWindow'>
  let pending: { line: Line; id: string; interrupt: boolean }[] = []
  const heardAdvice = new Set<string>()
  let advice: string | undefined
  let playingAdvice = false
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
        pending = pending.filter(call => call.id !== id)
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

  function enqueue(lines: Line[], interrupt = false) {
    for (const line of lines) {
      if (!line.voice) continue
      prepare(line.voice)
      pending.push({ line, id: line.voice, interrupt })
      interrupt = false
    }
  }

  function receive(feed: FeedLine[]) {
    const first = last ? feed.indexOf(last) + 1 : 0
    if (last && first === 0) stop() // The road changed and the log was cleared.
    const calls = feed.slice(first).filter(line => line.voice && line.age <= (line.voiceWindow ?? 2.5))
    const orders = calls.filter(line => line.urgent)
    // The army handover can put three speakers on air in a single frame.
    // The driving tips just after its cutscene should not cut the exchange short.
    const followUp = orders[0]?.voice === 'tumblerHint.1' || orders[0]?.voice === 'tumblerLure.1'
    if (orders.length && !followUp) {
      pending.length = 0
      enqueue(orders, true)
    } else {
      // A line that has scrolled off the log no longer ages. Only keep visible replies and the latest chatter.
      pending = pending.filter(({ line }) => (line.urgent || !calls.length) && feed.some(entry => entry === line))
      enqueue(orders.length ? orders : calls.slice(-1))
    }
  }

  function update(view: RunView, tunnel: boolean, ended: number) {
    if (held) return
    const { feed, result } = view
    const newest = feed[feed.length - 1]
    if (result && !finished) {
      finished = true
      stop()
      pending.length = 0
      if (result.ending) {
        const ending = result.ending === 'true' ? trueEnding : escapeEnding
        enqueue([{ age: 0, voice: ending.voice }])
      } else if (result.reason === 'busted') {
        // Only a police arrest has two calls: Rei, then the crew.
        enqueue(feed.slice(result.capturedBy === 'hound' ? -2 : -1))
      } else if (result.reason === 'wrecked' || (result.reason === 'goal' && !view.chase)) {
        enqueue(feed.slice(-1))
      }
    } else if (!result && tunnel) {
      stop()
      pending.length = 0
    } else if (!result && newest !== last) {
      receive(feed)
    }
    last = newest
    // Advice belongs to the current HUD hint, never to the radio backlog.
    const tip = result || tunnel || view.cut ? undefined : view.adviceVoice
    if (tip !== advice) {
      if (playingAdvice) stop()
      advice = tip
      if (tip) prepare(tip)
    }
    // Give replies time to follow the first speaker. Drop routine chatter as soon as it goes stale.
    while (pending.length) {
      const { line, interrupt } = pending[0]
      const maxAge = line.voiceWindow ?? (line.urgent && !interrupt ? 7 : 2.5)
      if (line.voice && Math.max(line.age, ended) <= maxAge) break
      pending.shift()
    }
    const next = pending[0]
    if (live && !next?.interrupt) return
    // Keep the first bar of the chorus clear when the signal returns.
    if (!result && view.midnightBeat !== undefined && view.midnightBeat < 4 && !next?.line.urgent) return
    // Leave the channel to chatter if a download fails or the driver would pass the gate mid-sentence.
    const useAdvice = !!advice && !next?.line.urgent && !heardAdvice.has(advice) && cache.has(advice)
      && (cache.get(advice)?.duration ?? 0) <= (view.adviceRemaining ?? Infinity)
    const id = useAdvice ? advice : next?.id
    if (!id) return
    const buffer = cache.get(id)
    if (!buffer || ctx.state !== 'running') return
    stop()
    channel.gain.value = voiceLevel(id)
    start(buffer)
    playingAdvice = useAdvice
    if (useAdvice) heardAdvice.add(id)
    else pending.shift()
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

  prepare('countdown.1')
  function dispose() {
    stop()
    channel.disconnect()
  }

  return { update, hold, dispose }
}
