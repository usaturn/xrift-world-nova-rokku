import { ice, panelFont, text, type Pen } from './art.ts'
import type { Track } from './deck.ts'
import type { LyricLayout } from './lyrics.ts'

export const serif =
  'Georgia, "Times New Roman", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif'
export const sans = '"Avenir Next", "Trebuchet MS", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif'

// Keep Latin words and Japanese punctuation with their neighbours.
function wrap(c: Pen, text: string, width: number, breakPenalty: number) {
  const rows: string[] = []
  for (const paragraph of text.split('\n')) {
    const units = paragraph.match(/[「『（“]*(?:[A-Za-z0-9◎]+|.)[、。！？」』）”ぁぃぅぇぉゃゅょっァィゥェォャュョッー]*/gu) ?? []
    const widths = units.map((unit) => c.measureText(unit).width)
    // Minimize the squared unused space across all lines, including the last.
    // Prefer a break after punctuation when the lengths are otherwise similar.
    const cost = Array<number>(units.length + 1).fill(Infinity)
    const next: number[] = []
    cost[units.length] = 0
    for (let start = units.length - 1; start >= 0; start--) {
      let space = width
      for (let end = start; end < units.length; end++) {
        space -= widths[end]
        if (space < 0 && end > start) break
        const penalty = /[、。]$/.test(units[end]) ? 0 : breakPenalty ** 2
        const score = space ** 2 + penalty + cost[end + 1]
        if (score < cost[start]) {
          cost[start] = score
          next[start] = end + 1
        }
      }
    }
    for (let i = 0; i < units.length; i = next[i]) rows.push(units.slice(i, next[i]).join('').trimEnd())
  }
  return rows
}

export function drawBio(c: Pen, bio: string, x: number, y: number, w: number, h: number) {
  // Keep the original three-line layout when it fits, then make room for extra rows.
  for (let rows = 3; ; rows++) {
    const step = Math.min(45, h / rows)
    const size = Math.max(1, Math.floor(step / 1.3))
    c.font = panelFont(size)
    // Prefer a break at punctuation even when the lines differ by a few characters.
    const lines = wrap(c, bio, w, size * 6)
    if (lines.length > rows && size > 1) continue
    const first = y + (h - (lines.length - 1) * step) / 2
    lines.forEach((s, i) => text(c, s, x, first + i * step, size, ice, w))
    return
  }
}

// Keep the world visible through the HUD. Only the glyphs cast a shadow.
export function hudText(c: Pen, text: string, x: number, y: number, width: number) {
  c.shadowBlur = 6
  c.strokeText(text, x, y, width)
  c.shadowBlur = 0
  c.fillText(text, x, y, width)
}

export function drawStory(c: Pen, story: string, x: number, y: number, w: number, h: number, size: number, hud = false) {
  c.save()
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  const split = story.indexOf('。') + 1 || story.length
  const opening = story.slice(0, split)
  const body = story.slice(split).trimStart()
  const accent = c.createLinearGradient(x, 0, x + w, 0)
  accent.addColorStop(0, '#72ffed')
  accent.addColorStop(0.5, '#d6c5ff')
  accent.addColorStop(1, '#ff9fbf')

  // Fit the two typefaces together so the opening never crowds out the rest.
  for (let em = size; em > 0; em--) {
    const titleFont = 'italic 700 ' + em * 1.08 + 'px ' + serif
    const bodyFont = '600 ' + em * 0.94 + 'px ' + sans
    c.font = titleFont
    const lead = wrap(c, opening, w, em)
    c.font = bodyFont
    const lines = body ? wrap(c, body, w, em) : []
    const leading = em * (hud && em >= 12 ? 1.5 : 1.35)
    const gap = body ? em * 0.34 : 0
    const height = leading * (lead.length + lines.length) + gap
    if (height > h && em > 1) continue

    let baseline = y + (h - height + leading) / 2
    const drawLine = (line: string) => {
      if (hud) hudText(c, line, x, baseline, w)
      else c.fillText(line, x, baseline, w)
      baseline += leading
    }
    c.font = titleFont
    c.fillStyle = accent
    lead.forEach(drawLine)
    baseline += gap
    c.font = bodyFont
    c.fillStyle = '#f1efff'
    lines.forEach(drawLine)
    break
  }
  c.restore()
}

export function drawNotes(c: Pen, track: Track, layout: LyricLayout, kind: 'intro' | 'credits') {
  const { width, drum, header } = layout
  const size = Math.min(layout.size, Math.floor(drum / 7.5), Math.floor(width / 12))
  c.save()
  c.translate(0, header)
  c.clearRect(0, 0, width, drum)
  const pad = size * 0.85
  c.lineWidth = Math.max(2, size * 0.16)
  if (kind === 'intro') {
    drawStory(c, track.story, pad, pad / 2, width - pad * 2, drum - pad, size, true)
  } else if (track.credit) {
    const middle = width / 2
    const title = track.credit.year + '年'
    const lines = ('出典: ' + track.credit.source).split('\n')
    const y = (drum - lines.length * size * 1.45) / 2
    c.font = 'italic bold ' + size * 1.75 + 'px ' + serif
    const gold = c.createLinearGradient(0, y - size, 0, y + size)
    gold.addColorStop(0, '#fffbe2')
    gold.addColorStop(1, '#ffb456')
    c.fillStyle = gold
    hudText(c, title, middle, y, width - 2 * pad)
    c.font = 'bold ' + size + 'px ' + sans
    c.fillStyle = '#def9ff'
    lines.forEach((line, i) => hudText(c, line, middle, y + size * (2.1 + i * 1.45), width - pad * 2))
  }
  c.restore()
}
