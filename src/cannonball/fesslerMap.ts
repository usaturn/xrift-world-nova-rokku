import { districts, fraction, route, waypoints } from './fessler.ts'

const sea = '#081729', coast = '#408494', gold = '#ffcd64', white = '#eef9ff', aqua = '#60eddf'
const face = '"Noto Sans JP", "Yu Gothic", "IPAゴシック", sans-serif'
type Pen = CanvasRenderingContext2D
const shoreline = [
  [35, 451], [580, 451], [616, 440], [633, 421], [633, 361], [610, 277], [625, 244], [653, 219],
  [700, 227], [734, 248], [769, 234], [829, 247], [921, 247], [979, 284], [1035, 303],
  [1114, 245], [1250, 294], [1250, 380], [1109, 391], [1036, 465], [1023, 500], [1043, 594],
  [972, 646], [983, 681], [926, 693], [905, 680], [873, 650], [813, 641], [766, 667], [749, 713],
  [693, 813], [632, 849], [533, 890], [455, 956], [419, 941], [395, 871], [367, 779], [308, 713],
  [233, 659], [153, 622], [107, 523], [70, 499],
]
function trace(c: Pen, line: number[][]) {
  c.beginPath()
  line.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
}
function stroke(c: Pen, color: string, width: number) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function label(c: Pen, value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', max = 1000) {
  c.textAlign = align
  c.textBaseline = 'middle'
  c.font = 'bold ' + size + 'px ' + face
  c.fillStyle = color
  c.fillText(value, x, y, max)
}
function dot(c: Pen, x: number, y: number, radius: number, color: string) {
  c.beginPath()
  c.arc(x, y, radius, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
}
function line(c: Pen, points: number[][], color: string, w: number) {
  trace(c, points)
  stroke(c, color, w)
}

function base(c: Pen, detailed: boolean) {
  c.fillStyle = sea
  c.fillRect(-400, -400, 2300, 1900)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (let x = 0; x < 1500; x += 50) line(c, [[x, 0], [x, 1300]], '#18344a', 0.75)
  for (let y = 0; y < 1300; y += 50) line(c, [[0, y], [1500, y]], '#18344a', 0.75)
  trace(c, shoreline)
  c.closePath()
  stroke(c, '#143346', 30)
  stroke(c, '#205261', 12)
  stroke(c, coast, 4)
  c.fillStyle = '#14344a'
  c.fill()
  c.save()
  c.clip()
  const street = (points: number[][], w = 3.2) => line(c, points, '#467087', w)
  if (detailed) {
    // Western blocks, radiating avenues and the diagonal eastern grid.
    for (let i = 0; i < 13; i++) {
      street([[90 + i * 32, 493], [80 + i * 29, 704]])
      street([[70, 498 + i * 32], [425, 498 + i * 32]])
      street([[666 + i * 58, 286], [1034 + i * 58, 655]])
      street([[1280 - i * 67, 290], [904 - i * 67, 666]])
    }
    c.fillStyle = '#10263c'
    c.beginPath()
    c.arc(562, 688, 188, 0, Math.PI * 2)
    c.fill()
    for (let i = 0; i < 24; i++) {
      const theta = Math.PI * i / 12
      street([[562, 688], [562 + Math.cos(theta) * 213, 688 + Math.sin(theta) * 213]], i % 3 ? 2.5 : 6)
    }
  }
  for (const r of [31, 64, 95, 128, 158, 185]) {
    c.beginPath()
    c.arc(562, 688, r, 0, Math.PI * 2)
    stroke(c, r === 128 ? '#75acb6' : '#48738a', r === 128 ? 6 : 3.2)
  }
  street([[10, 475], [584, 475], [638, 458], [666, 404], [625, 277], [854, 277], [1058, 483]], 9)
  street([[478, 688], [840, 331], [1010, 450], [1110, 381], [1300, 365]], 8)
  street([[244, 688], [1200, 688]], 7)
  street([[631, 299], [882, 549], [984, 655]], 6)
  for (let i = 0; i < 7; i++) street([[407 + i * 22, 924], [461 + i * 22, 845]], 7)
  c.restore()
  // Offshore temple and the causeway along the far shore.
  trace(c, [[788, 934], [876, 780], [931, 814], [865, 945], [788, 934]])
  c.fillStyle = '#19374a'
  c.fill()
  stroke(c, coast, 4)
  line(c, [[900, 1030], [1008, 842], [1142, 690], [1280, 553]], '#315469', 12)
  line(c, [[900, 1030], [1008, 842], [1142, 690], [1280, 553]], sea, 3)
  line(c, [[710, 688], [1138, 688], [1215, 617], [1058, 490]], '#608095', 6)
  line(c, [[1032, 598], [1142, 690]], aqua, 5)
  if (detailed) {
    for (const r of [51, 42, 36]) {
      c.beginPath()
      c.ellipse(886, 612, r, r * 0.61, -0.68, 0, 2 * Math.PI)
      stroke(c, '#78b1ba', 3)
    }
    label(c, 'Y O K O H A M A    B A Y', 697, 937, 13, '#5e91a7')
  }
}

function path(c: Pen, s?: number) {
  line(c, route, '#06111c', 19)
  line(c, route, '#986b31', 12)
  line(c, route, gold, 7)
  for (let i = 48; i < route.length - 10; i += 82) {
    const [x, y] = route[i], [nx, ny] = route[i + 1]
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(ny - y, nx - x))
    line(c, [[-5, -5], [1, 0], [-5, 5]], '#102136', 3)
    c.restore()
  }
  if (s === undefined) return
  const i = Math.round(fraction(s) * (route.length - 1))
  line(c, route.slice(0, i + 1), aqua, 7)
  const [x, y] = route[i]
  dot(c, x, y, 29, '#fa4b7544')
  dot(c, x, y, 18, white)
  dot(c, x, y, 12, '#fa3469')
}

export function drawFessler(c: Pen, x: number, y: number, w: number, h: number, s?: number, print = false) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  const zoom = Math.min(w / 1210, h / 850)
  c.translate(x + w / 2 - 610 * zoom, y + h / 2 - 578 * zoom)
  c.scale(zoom, zoom)
  base(c, print || zoom > 0.42)
  path(c, s)
  if (print) {
    districts.forEach(([, x, y], i) => {
      const stop = waypoints.some(p => p.district === i + 1)
      dot(c, x, y, 19, sea)
      dot(c, x, y, 16, stop ? gold : '#b1d7df')
      label(c, String(i + 1), x, y + 1, 19, sea)
    })
    label(c, 'N', 96, 240, 19, aqua)
    line(c, [[83, 301], [96, 257], [109, 301], [96, 287], [83, 301]], aqua, 3)
    line(c, [[79, 933], [79, 943], [307, 943], [307, 933]], white, 4)
    line(c, [[193, 933], [193, 943]], white, 3)
    label(c, '0', 79, 917, 16, white)
    label(c, '3', 193, 917, 16, white)
    label(c, '6 km', 307, 917, 16, white)
  }
  const captions = [[1088, 420], [629, 385], [546, 737], [369, 929], [955, 524], [1090, 734]]
  waypoints.forEach(({ name, en, x, z }, i) => {
    const [cx, cy] = captions[i]
    if (!print && zoom < 0.4 && i !== 0 && i !== 2 && i !== 3 && i !== 5) return
    const size = print ? 20 : zoom < 0.4 ? 46 : 24
    const width = size * (Array.from(name).length + 1)
    const tx = Math.min(1190 - width / 2, cx)
    const ty = print && i === 3 ? cy + 22 : cy
    line(c, [[x, z], [tx, ty]], gold, 1.5)
    c.fillStyle = '#061424f5'
    c.fillRect(tx - width / 2, ty - size * 0.74, width, size * (print ? 2.32 : 1.52))
    label(c, name, tx, ty, size, white)
    if (print) label(c, en, tx, ty + 23, 12, gold)
  })
  if (s !== undefined) {
    const [x, y] = route[Math.round(fraction(s) * (route.length - 1))]
    dot(c, x, y, Math.max(12, 6 / zoom), white)
    dot(c, x, y, Math.max(8, 4 / zoom), '#ff335c')
  }
  c.restore()
}
