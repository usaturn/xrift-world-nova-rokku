export type Lyric = { text: string; time: number | null; end?: number }

// Read at build time. Only ship one set of lyrics.
export function readLyrics(lrc: string, markdown: string): Lyric[] {
  const events: (Lyric & { time: number })[] = []
  const offset = Number(lrc.match(/\[offset:([+-]?\d+)\]/i)?.[1] ?? 0) / 1000
  const seconds = (match: RegExpMatchArray) => Number(match[1]) * 60 + Number(match[2]) - offset
  for (const row of lrc.split(/\r?\n/)) {
    const stamps = /\[(\d+):([0-5]\d(?:\.\d+)?)\]/g
    // Enhanced LRC can mark every word. Only the trailing tag ends the line.
    const endTag = row.trimEnd().match(/<(\d+):([0-5]\d(?:\.\d+)?)>$/)
    const text = row
      .replace(stamps, '')
      .replace(/<\d+:[0-5]\d(?:\.\d+)?>/g, '')
      .trim()
    for (const match of row.matchAll(stamps)) {
      const time = seconds(match)
      const end = endTag && seconds(endTag) > time ? seconds(endTag) : undefined
      events.push({ time, end, text })
    }
  }
  const lyrics: Lyric[] = []
  for (const event of events.sort((a, b) => a.time - b.time)) {
    const previous = lyrics[lyrics.length - 1]
    if (previous && !event.text && previous.end === undefined) previous.end = event.time
    if (event.text) lyrics.push(event)
  }
  if (lyrics.length) return lyrics
  return markdown
    .replace(/^\uFEFF?#[ \t]+[^\n]*/, '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((text) => ({ text, time: null }))
}

// Only limit the highlight for plain LRC without an explicit end.
const maxHighlightSeconds = 7.5
function cueEnd(cue: Lyric) {
  return cue.end ?? cue.time! + maxHighlightSeconds
}

const previewSeconds = 3
export const fadeSeconds = 0.8

// Reconstruct both fades from the media clock, including after a seek or repeat.
export function songOverlay(lyrics: Lyric[], seconds: number) {
  const first = lyrics[0]?.time
  if (first == null) return null
  const untilPreview = first - previewSeconds + fadeSeconds - seconds
  if (first >= previewSeconds && untilPreview > 0) {
    return { kind: 'intro', opacity: Math.min(1, untilPreview / fadeSeconds) } as const
  }
  const elapsed = seconds - cueEnd(lyrics[lyrics.length - 1])
  if (elapsed <= 0) return null
  return { kind: 'credits', opacity: Math.min(1, elapsed / fadeSeconds) } as const
}

export function lyricPosition(lyrics: Lyric[], seconds: number, manualLine: number) {
  if (lyrics[0]?.time == null) return { line: manualLine, active: -1, finished: manualLine }
  const next = lyrics.findIndex((cue) => cue.time! > seconds)
  const i = (next < 0 ? lyrics.length : next) - 1
  if (i < 0) return { line: 0, active: -1, finished: 0 }
  const cue = lyrics[i]
  const end = cueEnd(cue)
  const active = seconds < end ? i : -1
  // A cue can finish while it is still centered, including the last line.
  const finished = active < 0 ? i + 1 : i
  if (next < 0) return { line: i, active, finished }
  // Roll during the gap. For adjacent lines, use the tail of the outgoing
  // cue so the incoming line is at the center precisely on its timestamp.
  const deadline = lyrics[next].time!
  const start = Math.min(end, deadline - Math.min(0.24, (deadline - cue.time!) / 2))
  const t = Math.min(1, Math.max(0, (seconds - start) / Math.min(0.42, deadline - start)))
  return { line: i + t * t * (3 - 2 * t), active, finished }
}

export type LyricPosition = ReturnType<typeof lyricPosition>
export const visibleLines = 7
export function lyricRows(lyrics: Lyric[], { line, active, finished }: LyricPosition) {
  const first = Math.round(line) - Math.floor(visibleLines / 2)
  return Array.from({ length: visibleLines }, (_, row) => {
    const index = first + row
    const cue = lyrics[index]
    if (!cue) return
    const state = index === active ? 'active' : index < finished ? 'past' : 'upcoming'
    return { cue, state } as const
  })
}

// CSS pixels. Keep the reticle clear and leave room for the touch controls.
export function layoutLyrics(w: number, h: number) {
  const portrait = w <= h
  const compact = !portrait && h < 650
  const right = compact ? Math.min(88, Math.round(w * 0.16)) : Math.round(Math.min(w * 0.04, 44))
  const bottom = portrait ? Math.min(158, Math.round(h * 0.265)) : compact ? 18 : Math.round(h * 0.08)
  const width = Math.floor(Math.min(600, w * (portrait ? 0.91 : compact ? 0.47 : 0.38) - right))
  const size = Math.max(12, Math.min(26, Math.round(width / 21), Math.floor(h / 30)))
  const stacked = width < 320
  const header = Math.ceil(size * (stacked ? 2.65 : 1.75))
  const height = Math.min(size * 10 + header, Math.max(90, Math.floor(portrait ? h * 0.49 - bottom : h * 0.55)))
  return {
    width,
    height,
    size,
    header,
    stacked,
    drum: height - header,
    left: w - width - right,
    top: h - height - bottom,
  }
}

export type LyricLayout = ReturnType<typeof layoutLyrics>
