export type Lyric = { text: string; time: number | null; end?: number; stanza: boolean }

// Read at build time. Only ship one set of lyrics, retaining matching Markdown verse breaks.
export function readLyrics(lrc: string, markdown: string): Lyric[] {
  const plain: Lyric[] = []
  const body = markdown.replace(/^\uFEFF?#[ \t]+[^\n]*/, '').trim()
  for (const verse of body.split(/\r?\n\s*\r?\n/)) {
    verse.split(/\r?\n/).forEach((line, i) => {
      if (line.trim()) plain.push({ text: line.trim(), time: null, stanza: i === 0 })
    })
  }

  const events: (Lyric & { time: number })[] = []
  const offset = Number(lrc.match(/\[offset:([+-]?\d+)\]/i)?.[1] ?? 0) / 1000
  const seconds = (match: RegExpMatchArray) => Number(match[1]) * 60 + Number(match[2]) - offset
  let stanza = true
  for (const row of lrc.split(/\r?\n/)) {
    if (!row.trim()) {
      stanza = true
      continue
    }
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
      events.push({ time, end, text, stanza })
      stanza = !text
    }
  }
  const lyrics: Lyric[] = []
  for (const event of events.sort((a, b) => a.time - b.time)) {
    const previous = lyrics[lyrics.length - 1]
    if (previous && !event.text && previous.end === undefined) previous.end = event.time
    if (event.text) lyrics.push(event)
  }
  if (!lyrics.length) return plain
  if (lyrics.length === plain.length && lyrics.every((line, i) => line.text === plain[i].text)) {
    lyrics.forEach((line, i) => {
      line.stanza ||= plain[i].stanza
    })
  }
  return lyrics
}

// Only limit the highlight for plain LRC without an explicit end.
const maxHighlightSeconds = 7.5
export function lyricPosition(lyrics: Lyric[], seconds: number, manualLine: number) {
  if (lyrics[0]?.time == null) return { line: manualLine, active: -1 }
  const next = lyrics.findIndex((cue) => cue.time! > seconds)
  const i = (next < 0 ? lyrics.length : next) - 1
  if (i < 0) return { line: 0, active: -1 }
  const cue = lyrics[i]
  const singing = seconds < (cue.end ?? cue.time! + maxHighlightSeconds)
  return { line: singing || next < 0 ? i : next, active: singing ? i : -1 }
}

type Pen = Pick<CanvasRenderingContext2D, 'font' | 'measureText'>
export const lyricFont = (size: number) =>
  'bold ' + size + 'px Arial, "Noto Sans JP", "Yu Gothic", "Hiragino Sans", sans-serif'
type Block = { index: number; rows: string[]; x: number; y: number }

function wrap(text: string, pen: Pen, width: number) {
  if (pen.measureText(text).width <= width) return [text]
  const rows: string[] = []
  let line = ''
  // Prefer the spaces between phrases. Only split a phrase if it can't fit on its own.
  for (const token of text.match(/\S+|\s+/gu) ?? []) {
    const parts =
      pen.measureText(token).width > width
        ? (token.match(/.[ー、。，．！？!?」』）ゃゅょっャュョッ]*/gu) ?? [])
        : [token]
    for (const part of parts) {
      if (line && pen.measureText(line + part).width > width) {
        rows.push(line.trimEnd())
        line = ''
      }
      line = line ? line + part : part.trimStart()
    }
  }
  if (line) rows.push(line)
  return rows
}

// All layout units are CSS pixels. Leave the center reticle, menu and lower touch controls clear.
export function layoutLyrics(lyrics: Lyric[], w: number, h: number, pen: Pen) {
  const margin = Math.min(30, Math.round(w * 0.028))
  const left = Math.ceil(w / 2) + margin
  const right = w > h && w >= 480 && h < 650 ? 88 : margin
  const width = w - left - right
  const top = Math.min(84, Math.max(58, Math.round(h * 0.1)))
  const height = h - top - Math.min(Math.round(h * 0.23), 158)
  const columns = width >= 700 && h >= 750 ? 2 : 1
  const colWidth = Math.floor(width / columns)
  const gutter = Math.min(22, Math.round(width * 0.068))
  const textWidth = colWidth - gutter - 5
  const narrow = width < 320 && h > w
  const size = narrow
    ? Math.max(14, Math.min(17, Math.floor(textWidth / 10)))
    : Math.max(14, Math.min(23, Math.floor(Math.min(h / 58, colWidth / 23))))
  const step = Math.round(size * 1.34)
  const header = Math.min(96, Math.round(height * 0.28), size * 4 + 10)
  pen.font = lyricFont(size)
  const blocks = lyrics.map(({ text }, index) => ({ index, rows: wrap(text, pen, textWidth), x: 0, y: 0 }))
  const pages: Block[][] = []
  let col = 0,
    y = header
  // Balance unwrapped columns instead of leaving just a few lines on the last page.
  const verseGap = Math.floor(step * 0.36)
  const textHeight = blocks.reduce((sum, b) => sum + b.rows.length * step + (lyrics[b.index].stanza ? verseGap : 0), 0)
  const columnCount = Math.max(1, Math.ceil(textHeight / (height - header)))
  const perColumn = narrow
    ? 6
    : blocks.every((b) => b.rows.length === 1)
      ? Math.ceil(blocks.length / columnCount)
      : Infinity
  let count = 0
  for (const block of blocks) {
    const dy = block.rows.length * step
    const stanza = lyrics[block.index].stanza
    if (count) y += stanza ? verseGap : narrow ? 5 : 0
    const newVerse = narrow && stanza && count >= 3 && block.index < blocks.length - 1
    if (count && (y + dy > height || count >= perColumn || newVerse)) {
      col++
      count = 0
      y = header
    }
    if (count === 0 && col % columns === 0) pages.push([])
    block.x = (col % columns) * colWidth + gutter
    block.y = y
    pages[pages.length - 1].push(block)
    y += dy
    count++
  }
  return { left, top, width, height, header, size, step, textWidth, pages, gutter }
}

export type LyricLayout = ReturnType<typeof layoutLyrics>
