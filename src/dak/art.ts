import { tileRect } from './atlas'
import { storyCount, typeset, type Page } from './programme'

type Pen = CanvasRenderingContext2D
const ink = '#08091e'
const white = '#fffdf2'
const font = '"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif'
const channels: Record<string, [string, string, string]> = {
  怪奇: ['#481190', '#bd2fff', '#68ffe6'],
  事件: ['#990526', '#ff254a', '#ffea43'],
  美食: ['#ba210f', '#ff8130', '#fff36a'],
  話題: ['#9e1172', '#ff3794', '#ffef8e'],
  社会: ['#1124a6', '#0088ff', '#53faff'],
  電脳: ['#00517c', '#00d0ce', '#dfff37'],
}

function polygon(c: Pen, fill: string, ...points: number[]) {
  c.fillStyle = fill
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}

function star(c: Pen, x: number, y: number, r: number, color: string) {
  const points: number[] = []
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    const d = i % 2 ? r * 0.46 : r
    points.push(x + d * Math.sin(a), y - d * Math.cos(a))
  }
  polygon(c, color, ...points)
}

function lettering(c: Pen, text: string, x: number, y: number, size: number, width: number, fill: string, outline = 0) {
  c.font = '900 ' + size + 'px ' + font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (outline) {
    c.lineJoin = 'round'
    c.lineWidth = outline
    c.strokeStyle = ink
    c.strokeText(text, x + 4, y + 7, width)
    c.strokeText(text, x, y, width)
  }
  c.fillStyle = fill
  c.fillText(text, x, y, width)
}

export const width = 1280
const glass = width
export const height = glass + 144
export const glassFraction = glass / height

// This strip is mapped onto the gold crown, outside the changing picture.
export function drawSponsor(c: Pen) {
  c.save()
  c.translate(0, glass)
  const enamel = c.createLinearGradient(0, 0, 0, 144)
  enamel.addColorStop(0, '#3a092a')
  enamel.addColorStop(0.45, '#d61744')
  enamel.addColorStop(1, '#5b0527')
  c.fillStyle = enamel
  c.fillRect(0, 0, width, 144)
  for (const x of [102, 1178]) {
    for (const dx of [-1, 1]) {
      polygon(c, '#ffd451', x + dx * 42, 72, x + dx * 100, 58, x + dx * 100, 86)
    }
    star(c, x, 74, 61, '#ffb72e')
    star(c, x, 74, 41, white)
  }
  lettering(c, 'マリオネット提供', 640, 75, 114, 887, '#fff194', 14)
  c.restore()
}

type Atlas = CanvasImageSource & { width: number; height: number }

function illustration(c: Pen, atlas: Atlas, image: number, x: number, y: number, w: number, h: number) {
  const tile = tileRect(image, atlas.width)
  // Trim from the lower edge for the street headline, keeping faces near the top in view.
  c.drawImage(atlas, tile.x, tile.y, tile.size, tile.size * h / w, x, y, w, h)
}

function body(c: Pen, text: string, x: number, y: number, w: number, h: number) {
  const { size, step, lines } = typeset(text, w, h)
  c.font = '500 ' + size + 'px ' + font
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = white
  const first = y + (h - (lines.length - 1) * step) / 2
  lines.forEach((line, i) => c.fillText(line, x, first + step * i, w))
}

// The street screen is square. The floating edition can set the copy beside the art.
export function readerSize(aspect: number) {
  if (aspect >= 1.25) return { w: 1920, h: Math.round(1920 / Math.min(aspect, 1.8)) }
  return { w: width, h: Math.round(width / Math.max(0.57, Math.min(aspect, 1))) }
}

export function drawPage(c: Pen, page: Page, atlas: Atlas, reader?: { w: number; h: number }) {
  const { article, issue } = page
  const [base, bright, accent] = channels[article.section]
  const { w, h } = reader ?? { w: width, h: glass }
  const wide = w > h
  const top = wide ? 100 : 80
  const bottom = h - (wide ? 98 : 86)
  c.save()
  c.fillStyle = ink
  c.fillRect(0, 0, w, h)
  const sky = c.createLinearGradient(0, 0, w, 0)
  sky.addColorStop(0, bright)
  sky.addColorStop(0.7, base)
  sky.addColorStop(1, bright)
  c.fillStyle = sky
  c.fillRect(0, 0, w, top)
  polygon(c, ink, 0, 0, 984, 0, 928, top, 0, top)
  polygon(c, accent, 0, 0, 250, 0, 209, top, 0, top)
  lettering(c, article.section, 113, top / 2 + 3, 58, 164, ink)
  c.save()
  c.transform(1, 0, -0.2, 1, 0, 0)
  lettering(c, 'NEURO AGE NOW', 540, top / 2 + 4, 63, 550, white)
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i === 0 ? white : accent
    c.fillRect(844 + i * 29, (top - 50) / 2, 17, 50)
  }
  c.restore()
  if (wide) lettering(c, '街頭 DAK   //   マリオネット提供', 1290, top / 2 + 3, 36, 595, white)
  lettering(c, String(issue).padStart(3, '0') + ' / ' + storyCount, w - 158, top / 2 + 4, 49, 270, white, 6)

  const x = wide ? 38 : 0
  const photoW = wide ? 800 : w
  const photoH = wide ? 400 : Math.min(620, Math.round(h * 0.39))
  const title = article.title.split('\n')
  const step = wide ? 67 : h > 1500 ? 75 : 52
  const y = wide ? top + (bottom - top - photoH - 150 - step * title.length) / 2 : top
  const centre = x + photoW / 2
  const edge = y + photoH
  illustration(c, atlas, article.image, x, y, photoW, photoH)

  if (wide) {
    c.fillStyle = sky
    c.fillRect(x, edge, photoW, 135)
    lettering(c, article.headline, centre, edge + 70, 104, photoW - 40, white, 13)
    c.fillStyle = accent
    c.fillRect(x, edge - 5, photoW, 6)
    c.fillRect(x + photoW + 35, top + 40, 3, bottom - top - 80)
    body(c, article.body, 913, top + 25, w - 960, bottom - top - 50)
  } else {
    const shade = c.createLinearGradient(0, edge - 180, 0, edge)
    shade.addColorStop(0, 'transparent')
    shade.addColorStop(1, ink)
    c.fillStyle = shade
    c.fillRect(0, edge - 180, w, 180)
    lettering(c, article.headline, centre, edge - 57, 117, w - 86, white, 17)
    c.fillStyle = accent
    c.fillRect(0, edge, w, 7)
  }

  const start = edge + (wide ? 150 : 16)
  for (const [i, line] of title.entries()) {
    lettering(c, line.trim(), centre, start + (i + 0.5) * step, step * 0.86, photoW - 60, accent)
  }
  if (!wide) {
    const copy = start + step * title.length + 12
    body(c, article.body, 42, copy, w - 84, bottom - copy - 15)
  }
  c.fillStyle = sky
  c.fillRect(0, bottom, w, 5)
  polygon(c, base, 0, bottom, w - 460, bottom, w - 510, h, 0, h)
  const mid = (bottom + h) / 2
  lettering(c, article.via, (w - 510) / 2, mid, 45, w - 565, white)
  lettering(c, reader ? '×  もう一度押して閉じる' : '＋  クリックで拡大', w - 237, mid, 44, 428, accent)
  c.restore()
}
