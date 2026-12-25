import { tileRect } from './atlas'
import { storyCount, typeset, type Page } from './programme'

type Pen = CanvasRenderingContext2D
type Atlas = CanvasImageSource & { width: number; height: number }
const sans = '"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif'
const serif = 'Georgia,"Times New Roman",serif'
const ivory = '#fffbf1'
const ink = '#101d25'
const gold = '#eaca91'
const desks: Record<string, [string, string, string]> = {
  怪奇: ['MYSTERY', '#c4baff', '#493778'],
  事件: ['CRIME', '#ff9e7c', '#9f3d2b'],
  美食: ['FOOD', '#ffcf7c', '#92521f'],
  話題: ['CULTURE', '#ffb5c7', '#953657'],
  社会: ['SOCIETY', '#9fd5fc', '#234e77'],
  電脳: ['CYBER', '#7ce8d6', '#116254'],
}

export const width = 1280
export const plateHeight = 300
export const height = width + plateHeight
export const glassFraction = width / height

function text(c: Pen, copy: string, x: number, y: number, max: number, font: string, color: string) {
  c.font = font
  c.fillStyle = color
  c.fillText(copy, x, y, max)
}

function rule(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

// A brass orbital mark and a two-weight newspaper masthead.
function masthead(c: Pen, issue: number, w: number) {
  c.save()
  c.translate(47, 54)
  c.strokeStyle = gold
  c.lineWidth = 4
  for (const angle of [-0.8, 0, 0.8]) {
    c.beginPath()
    c.ellipse(35, 0, 33, 15, angle, 0, 2 * Math.PI)
    c.stroke()
  }
  c.fillStyle = gold
  c.beginPath()
  c.arc(35, 0, 6, 0, Math.PI * 2)
  c.fill()
  text(c, 'NEURO AGE', 91, 2, 329, 'bold 54px ' + serif, ivory)
  const end = 91 + Math.min(329, c.measureText('NEURO AGE').width)
  text(c, 'NOW', end + 13, 2, 148, 'italic bold 54px ' + serif, gold)
  c.textAlign = 'right'
  text(c, String(issue).padStart(3, '0'), w - 166, 0, 101, 'bold 48px ' + serif, ivory)
  text(c, '/  ' + storyCount, w - 94, 2, 71, '29px ' + serif, '#d9dfdf')
  rule(c, 0, 48, w - 94, 2, '#ffffff59')
  c.restore()
}

function photograph(c: Pen, atlas: Atlas, image: number, w: number, h: number, top: number) {
  const tile = tileRect(image, atlas.width)
  const sw = tile.size * Math.min(1, w / (2 * h))
  const sh = Math.min(tile.size / 2, tile.size * h / w)
  c.drawImage(atlas, tile.x + (tile.size - sw) / 2, tile.y, sw, sh, 0, top, w, h)
  const shade = c.createLinearGradient(0, top, 0, top + h)
  if (top === 0) {
    // The street and portrait layouts set the masthead and headline over the image.
    shade.addColorStop(0, '#07131cf5')
    shade.addColorStop(0.35, '#07131c08')
    shade.addColorStop(0.54, '#07131c00')
    shade.addColorStop(0.8, '#07131cbe')
  } else {
    shade.addColorStop(0.75, '#07131c00')
  }
  shade.addColorStop(1, '#07131c')
  c.fillStyle = shade
  c.fillRect(0, top, w, h)
}

function sectionFlag(c: Pen, section: string, desk: string, highlight: string, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.font = 'bold 30px sans-serif'
  c.letterSpacing = '5px'
  const end = 185 + c.measureText(desk).width
  c.fillStyle = '#07131ce8'
  c.beginPath()
  c.moveTo(100, -33)
  c.lineTo(end + 23, -33)
  c.lineTo(end, 33)
  c.lineTo(100, 33)
  c.fill()
  c.fillStyle = highlight
  c.fillText(desk, 156, 2)
  c.beginPath()
  c.moveTo(0, -33)
  c.lineTo(147, -33)
  c.lineTo(124, 33)
  c.lineTo(0, 33)
  c.fill()
  c.letterSpacing = '0px'
  text(c, section, 22, 0, 91, 'bold 43px ' + sans, ink)
  c.restore()
}

function* body(c: Pen, copy: string, x: number, y: number, w: number, h: number) {
  const { size, step, lines } = typeset(copy, w, h)
  c.textAlign = 'left'
  c.font = '500 ' + size + 'px ' + sans
  c.fillStyle = ink
  const first = y + (h - (lines.length - 1) * step) / 2
  for (const [i, line] of lines.entries()) {
    yield
    c.fillText(line, x, first + step * i, w)
  }
}

function footer(c: Pen, via: string, x: number, bottom: number, w: number, reading: boolean, accent: string) {
  const y = bottom - 59
  rule(c, x, y - 47, w, 2, '#a6a8a0')
  rule(c, x, y - 47, 80, 4, accent)
  text(c, via, x, y, w - 380, 'bold 36px ' + sans, accent)
  c.save()
  c.translate(x + w, y)
  c.textAlign = 'right'
  text(c, reading ? 'もう一度押して閉じる' : 'クリックで拡大', -70, 0, 286, 'bold 32px ' + sans, ink)
  c.strokeStyle = ink
  c.lineWidth = 4
  c.translate(-26, 0)
  c.beginPath()
  if (reading) {
    c.arc(0, 0, 24, 0, 2 * Math.PI)
    c.moveTo(-10, -10)
    c.lineTo(10, 10)
    c.moveTo(-10, 10)
    c.lineTo(10, -10)
  } else {
    for (let i = 0; i < 4; i++) {
      c.moveTo(-5, -21)
      c.lineTo(-21, -21)
      c.lineTo(-21, -5)
      c.rotate(Math.PI / 2)
    }
  }
  c.stroke()
  c.restore()
}

export function readerSize(aspect: number) {
  if (aspect >= 1.25) return { w: 1920, h: Math.round(1920 / Math.min(aspect, 1.8)) }
  return { w: width, h: Math.round(width / Math.max(0.57, Math.min(aspect, 1))) }
}

type ReaderLayout = { w: number; h: number; plate: HTMLImageElement }

// The reader needs the whole page immediately. The street can prepare the
// next issue a line at a time, using the same layout and drawing commands.
export function drawPage(c: Pen, page: Page, atlas: Atlas, reader?: ReaderLayout) {
  const parts = pageParts(c, page, atlas, reader)
  while (!parts.next().done) continue
}

export function* pageParts(c: Pen, page: Page, atlas: Atlas, reader?: ReaderLayout) {
  c.save()
  try {
    yield* content(c, page, atlas, reader)
  } finally {
    c.restore()
  }
}

function* content(c: Pen, page: Page, atlas: Atlas, reader?: ReaderLayout) {
  const { article, issue } = page
  const [desk, highlight, accent] = desks[article.section]
  const { w, h } = reader ?? { w: width, h: width }
  const wide = w > h
  const cover = wide ? 876 : w
  // Leave the photograph clear between the masthead and headline on wide screens.
  const top = wide ? 106 : 0
  const imageHeight = wide ? Math.min(542, Math.round(h * 0.43)) : Math.min(640, Math.round(h * 0.423))
  const edge = top + imageHeight + (wide ? 158 : 0)
  const margin = 52
  c.textAlign = 'start'
  c.textBaseline = 'middle'
  c.fillStyle = '#f2efe6'
  c.fillRect(0, 0, w, h)
  if (wide) {
    rule(c, 0, 0, cover, h, '#07131c')
    rule(c, cover, 0, 9, h, highlight)
  }
  photograph(c, atlas, article.image, cover, imageHeight, top)
  masthead(c, issue, cover)
  yield

  const headlineSize = wide ? 91 : 113
  sectionFlag(c, article.section, desk, highlight, margin, edge - headlineSize - 77)
  text(c, article.headline, margin - 5, edge - headlineSize * 0.62 - 11, cover - 2 * margin, 'bold ' + headlineSize + 'px ' + sans, ivory)

  const title = article.title.split('\n')
  const step = wide ? Math.min(68, Math.round(h / 19)) : h > 1500 ? 70 : 51
  const start = edge + (wide ? 26 : 30)
  rule(c, margin, start, 8, title.length * step, wide ? highlight : accent)
  for (const [i, line] of title.entries()) {
    yield
    text(c, line.trim(), margin + 34, start + (i + 0.5) * step, cover - margin * 2 - 34,
      'bold ' + Math.round(step * 0.82) + 'px ' + sans, wide ? ivory : accent)
  }
  if (wide && reader) {
    const titleEnd = start + title.length * step
    const logoHeight = Math.min(120, h - titleEnd - 40)
    const logoWidth = logoHeight * reader.plate.width / reader.plate.height
    c.drawImage(reader.plate, (cover - logoWidth) / 2, (titleEnd + h - logoHeight) / 2, logoWidth, logoHeight)
  }
  const x = wide ? cover + 68 : margin
  const y = wide ? 39 : start + title.length * step + 14
  const measure = w - x - margin
  yield
  footer(c, article.via, x, h, measure, !!reader, accent)
  yield* body(c, article.body, x, y, measure, h - 125 - y)
}
