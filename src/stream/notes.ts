import { aqua, plate, rose, type Pen } from './art.ts'
import type { Track } from './deck.ts'
import type { LyricLayout } from './lyrics.ts'

export const serif =
  'Georgia, "Times New Roman", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif'
export const sans = '"Avenir Next", "Trebuchet MS", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif'

// The console and HUD have different aspect ratios. Keep Latin words and
// Japanese punctuation with their neighbours when fitting the same story.
function wrap(c: Pen, story: string, width: number) {
  const rows: string[] = []
  for (const paragraph of story.split('\n')) {
    let line = ''
    const units = paragraph.match(/[「『（“]*(?:[A-Za-z0-9◎]+|.)[、。！？」』）”ぁぃぅぇぉゃゅょっァィゥェォャュョッー]*/gu) ?? []
    for (const unit of units) {
      if (line && c.measureText(line + unit).width > width) {
        rows.push(line.trimEnd())
        line = ''
      }
      line += unit
    }
    rows.push(line.trimEnd())
  }
  return rows
}

export function drawStory(c: Pen, story: string, x: number, y: number, w: number, h: number, size: number) {
  c.save()
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff5e3'
  let lines: string[]
  let leading: number
  do {
    c.font = 'bold ' + size + 'px ' + serif
    lines = wrap(c, story, w)
    leading = size * 1.4
    size--
  } while (lines.length * leading > h && size > 0)
  const top = y + (h - (lines.length - 1) * leading) / 2
  lines.forEach((line, i) => c.fillText(line, x, top + i * leading, w))
  c.restore()
}

export function drawNotes(c: Pen, track: Track, layout: LyricLayout, kind: 'intro' | 'credits') {
  const { width, drum, header } = layout
  const size = Math.min(layout.size, Math.floor(drum / 7.5), Math.floor(width / 12))
  c.save()
  c.translate(0, header)
  c.clearRect(0, 0, width, drum)
  const pad = size * 0.85
  const shade = c.createLinearGradient(0, 0, width, drum)
  shade.addColorStop(0, '#07172bea')
  shade.addColorStop(1, '#190f2acd')
  plate(c, 0, 0, width, drum, shade, size * 0.4)
  if (kind === 'intro') {
    plate(c, 0, pad, 3, drum - pad * 2, aqua)
    plate(c, 0, pad, 3, size * 1.5, rose)
    drawStory(c, track.story, pad, pad / 2, width - pad * 2, drum - pad, size)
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
    c.fillText(title, middle, y, width - 2 * pad)
    const gap = c.measureText(title).width / 2 + pad
    for (const sign of [-1, 1]) {
      plate(c, middle + sign * gap, y, sign * (middle - gap - pad), 1.5, sign < 0 ? aqua : rose)
    }
    c.font = 'bold ' + size + 'px ' + sans
    c.fillStyle = '#def9ff'
    lines.forEach((line, i) => c.fillText(line, middle, y + size * (2.1 + i * 1.45), width - pad * 2))
  }
  c.restore()
}
