import { storyCount, type Page } from './programme'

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

function disc(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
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

// A backlit enamel badge for each desk. Kept in silhouette so it reads from the pedestrian rail.
function badge(c: Pen, section: string, accent: string, bright: string) {
  c.save()
  c.translate(144, 212)
  c.rotate(-0.13)
  disc(c, 0, 0, 109, ink)
  disc(c, 0, 0, 101, accent)
  disc(c, 0, 0, 95, ink)
  c.fillStyle = accent
  switch (section) {
    case '怪奇':
      c.beginPath()
      c.moveTo(-84, 0)
      c.quadraticCurveTo(0, -96, 84, 0)
      c.quadraticCurveTo(0, 96, -84, 0)
      c.fill()
      disc(c, 0, 0, 39, ink)
      disc(c, 0, 0, 29, bright)
      disc(c, 0, 0, 15, ink)
      disc(c, -12, -12, 9, white)
      for (let x = -1; x <= 1; x++) polygon(c, accent, x * 38 - 8, -48, x * 53, -82 + Math.abs(x) * 14, x * 38 + 8, -48)
      break
    case '事件':
      disc(c, 0, -6, 45, bright)
      c.fillRect(-45, -6, 90, 40)
      c.fillStyle = white
      c.fillRect(-27, -22, 14, 42)
      c.fillRect(-63, 43, 126, 12)
      for (let i = -2; i <= 2; i++) {
        c.save()
        c.rotate(i * 0.64)
        c.fillRect(-5, -86, 10, 21)
        c.restore()
      }
      break
    case '美食':
      c.beginPath()
      c.arc(0, 3, 70, 0, Math.PI)
      c.fill()
      c.fillStyle = ink
      c.fillRect(-70, 16, 140, 8)
      c.strokeStyle = white
      c.lineWidth = 10
      for (const x of [-35, 0, 35]) {
        c.beginPath()
        c.moveTo(x, -11)
        c.bezierCurveTo(x + 21, -35, x - 15, -37, x, -65)
        c.stroke()
      }
      break
    case '話題':
      star(c, 0, 5, 89, accent)
      star(c, 0, 5, 56, bright)
      star(c, 0, 5, 32, white)
      break
    case '社会':
      for (const x of [-45, 0, 45]) {
        const top = x === 0 ? -68 : x < 0 ? -31 : -9
        c.fillStyle = accent
        c.fillRect(x - 18, top, 36, 54 - top)
        c.fillStyle = ink
        for (let y = top + 12; y < 44; y += 19) c.fillRect(x - 11, y, 22, 7)
      }
      break
    case '電脳':
      for (let i = -2; i <= 2; i++) {
        c.fillRect(i * 20 - 5, -73, 10, 146)
        c.fillRect(-73, i * 20 - 5, 146, 10)
      }
      c.fillStyle = ink
      c.fillRect(-46, -46, 92, 92)
      polygon(c, white, -30, 8, 14, -40, 5, -7, 30, -7, -15, 40, -5, 8)
  }
  c.restore()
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
export const height = 864
const glass = 720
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

export function drawPage(c: Pen, page: Page) {
  const { article, issue, number, pages, lines } = page
  const [base, bright, accent] = channels[article.section]
  const cover = number === 0
  const fold = cover ? 340 : 209
  c.save()
  c.beginPath()
  c.rect(0, 0, width, glass)
  c.clip()
  c.fillStyle = ink
  c.fillRect(0, 0, width, glass)
  const sky = c.createLinearGradient(0, 0, width, fold)
  sky.addColorStop(0, bright)
  sky.addColorStop(0.83, base)
  c.fillStyle = sky
  c.fillRect(0, 0, width, fold)

  // A fan of print rays behind the headline and a slanted news ticker.
  c.save()
  c.translate(144, 212)
  c.globalAlpha = 0.29
  for (let i = 0; i < 32; i++) {
    polygon(c, bright, 0, 0, 1300, -52, 1300, 52)
    c.rotate(Math.PI / 16)
  }
  c.restore()
  c.fillStyle = ink
  c.fillRect(0, fold, width, glass - fold)
  polygon(c, ink, 0, 0, 965, 0, 915, 78, 0, 78)
  polygon(c, accent, 0, 0, 243, 0, 200, 78, 0, 78)
  lettering(c, article.section, 108, 42, 62, 164, ink)
  c.save()
  c.transform(1, 0, -0.2, 1, 0, 0)
  lettering(c, 'NEURO AGE NOW', 537, 45, 65, 555, white)
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i === 0 ? white : accent
    c.fillRect(839 + i * 29, 13, 17, 51)
  }
  c.restore()
  lettering(c, String(issue).padStart(3, '0') + ' / ' + storyCount, 1118, 44, 51, 277, white, 6)
  if (cover) badge(c, article.section, accent, bright)
  lettering(
    c,
    article.headline,
    cover ? 762 : 640,
    cover ? 211 : 142,
    cover ? 154 : 100,
    cover ? 947 : 1180,
    white,
    cover ? 21 : 13,
  )
  c.fillStyle = accent
  c.fillRect(0, fold, width, 10)
  const step = (641 - fold) / lines.length
  const size = Math.min(cover ? 89 : 75, step * 0.84)
  for (const [i, line] of lines.entries()) {
    const y = fold + 11 + step * (i + 0.5)
    if (cover) lettering(c, line.trim(), 640, y, size, 1196, i === 0 ? accent : white)
    else {
      c.font = 'bold ' + size + 'px ' + font
      c.textAlign = 'left'
      c.fillStyle = white
      c.fillText(line, 38, y, 1204)
    }
  }
  polygon(c, base, 0, 649, 925, 649, 885, 720, 0, 720)
  lettering(c, article.via, 442, 682, 49, 832, white)
  lettering(c, cover ? '街頭 DAK' : number + ' / ' + pages, 1101, 682, 50, 276, accent)
  c.restore()
}
