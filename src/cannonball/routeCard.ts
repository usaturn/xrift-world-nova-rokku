// The "tonight's run" card: a framed map of the whole route with a dot running from the start to the goal.
// Shown during the countdown (hudArt.ts calls it) and beside the aim on the storefront's how-to page.
// Distances and place names come from `course`; nothing here repeats them as text.
// Pure canvas 2D drawing, so the HUD and the storefront poster share it.
import type { Course } from './types'

type Box = { x: number; y: number; w: number; h: number }

const frameInk = '#0d0620e0',
  rim = '#ff3fd4',
  cyan = '#3ef4ff',
  white = '#f3e9ff',
  dim = '#8b7aa8',
  sea = '#0a2a44',
  land = '#1a1230'
const face = 'Arial, "Noto Sans JP", "IPAPGothic", "Yu Gothic", "Hiragino Sans", sans-serif'

// Provisional schematic of the route (north up, box units 0..1): Kisara Tatara in the north-east, west to the
// Midnight Road, south down the bay past the principality and Temple Float, under the Tateyama bay to the base
// and the airport in the south. Section starts are placed along it by distance.
const shape: readonly (readonly [number, number])[] = [
  [0.86, 0.06], [0.7, 0.1], [0.6, 0.16], [0.56, 0.3], [0.52, 0.44], [0.47, 0.53],
  [0.43, 0.62], [0.36, 0.7], [0.3, 0.77], [0.25, 0.85], [0.2, 0.95],
]
const coast: readonly (readonly [number, number])[] = [
  [0.66, -0.1], [0.66, 0.2], [0.63, 0.34], [0.6, 0.47], [0.52, 0.57], [0.5, 0.64], [0.42, 0.72],
  [0.38, 0.8], [0.33, 0.9], [0.3, 1.1], [1.1, 1.1], [1.1, -0.1],
]
const lengths = shape.map((_, i) => (i ? Math.hypot(shape[i][0] - shape[i - 1][0], shape[i][1] - shape[i - 1][1]) : 0))
const along = lengths.map((_, i) => lengths.slice(0, i + 1).reduce((a, b) => a + b, 0))
const total = along[along.length - 1]

/** Point on the schematic at fraction f (0..1) of the route */
function at(f: number): [number, number] {
  const d = Math.min(1, Math.max(0, f)) * total
  let i = 1
  while (i < along.length - 1 && along[i] < d) i++
  const k = (d - along[i - 1]) / Math.max(1e-6, along[i] - along[i - 1])
  return [shape[i - 1][0] + (shape[i][0] - shape[i - 1][0]) * k, shape[i - 1][1] + (shape[i][1] - shape[i - 1][1]) * k]
}

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2)

function label(c: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign, width: number) {
  c.font = 'bold ' + size + 'px ' + face
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = size * 0.28
  c.strokeStyle = '#05020c'
  c.strokeText(value, x, y, width)
  c.fillStyle = color
  c.fillText(value, x, y, width)
}

/**
 * Paint the route card into `box`. `progress` 0..1 runs the dot from the start to the goal (the countdown's
 * elapsed share); undefined draws the map without the dot. `size` is the text size: 'small' (HUD panels),
 * 'large', or pixels.
 */
export function paintRouteCard(
  c: CanvasRenderingContext2D,
  box: Box,
  course: Course,
  progress: number | undefined,
  t: number,
  size: 'small' | 'large' | number = 'small',
) {
  const { x, y, w, h } = box
  if (!(w > 40 && h > 40)) return
  const base = typeof size === 'number' ? size : size === 'large' ? 20 : 14
  c.save()
  c.beginPath()
  c.roundRect(x, y, w, h, base * 0.6)
  c.fillStyle = frameInk
  c.fill()
  c.lineWidth = Math.max(2, base * 0.16)
  c.strokeStyle = rim
  c.shadowColor = rim
  c.shadowBlur = base * 0.8
  c.stroke()
  c.shadowBlur = 0
  c.clip()

  const pad = base * 0.8
  const head = base * 1.9
  const foot = base * 1.8
  label(c, "TONIGHT'S RUN", x + pad, y + head * 0.55, base * 1.05, cyan, 'left', w * 0.5)
  label(c, '今夜のルート', x + w - pad, y + head * 0.55, base * 0.95, white, 'right', w * 0.45)
  c.fillStyle = rim + '88'
  c.fillRect(x + pad, y + head, w - 2 * pad, Math.max(1, base * 0.08))

  // The map area keeps the schematic's proportions (taller than wide), centred.
  const areaY = y + head + pad * 0.5,
    areaH = h - head - foot - pad
  const side = Math.min(w - 2 * pad, areaH / 1.05)
  const mx = x + (w - side) / 2,
    my = areaY + (areaH - side * 1.05) / 2
  const px = (u: number) => mx + u * side,
    py = (v: number) => my + v * side * 1.05
  c.save()
  c.beginPath()
  c.rect(x + pad * 0.5, areaY, w - pad, areaH)
  c.clip()
  c.fillStyle = sea
  c.fillRect(x, areaY, w, areaH)
  c.beginPath()
  coast.forEach(([u, v], i) => (i ? c.lineTo(px(u), py(v)) : c.moveTo(px(u), py(v))))
  c.closePath()
  c.fillStyle = land
  c.fill()
  c.strokeStyle = '#7fdcff55'
  c.lineWidth = 1.5
  c.stroke()

  const fraction = (s: number) => s / course.length
  const reached = progress === undefined ? 0 : ease(Math.min(1, Math.max(0, progress)))
  // The road: dim ahead, lit in each section's colour behind the dot.
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const road = (from: number, to: number, color: string, width: number) => {
    c.beginPath()
    const steps = 24
    for (let i = 0; i <= steps; i++) {
      const [u, v] = at(from + ((to - from) * i) / steps)
      if (i) c.lineTo(px(u), py(v))
      else c.moveTo(px(u), py(v))
    }
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  road(0, 1, '#2a2140', base * 0.55)
  road(0, 1, dim, base * 0.2)
  for (const section of course.sections) {
    const a = fraction(section.start),
      b = Math.min(fraction(section.end), reached)
    if (b > a) road(a, b, section.look.accent, base * 0.36)
  }
  // Section starts and names, alternating sides of the road where it runs down the middle.
  course.sections.forEach((section, i) => {
    const [u, v] = at(fraction(section.start))
    const passed = reached >= fraction(section.start)
    c.beginPath()
    c.arc(px(u), py(v), base * 0.32, 0, Math.PI * 2)
    c.fillStyle = passed ? section.look.accent : '#1a1230'
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = section.look.accent
    c.stroke()
    const right = u < 0.55 ? i % 2 === 0 : false
    const lx = right ? px(u) + base * 0.8 : px(u) - base * 0.8
    const room = right ? x + w - pad - lx : lx - x - pad
    label(c, section.name, lx, py(v), base * 0.82, passed ? white : '#c8bce0', right ? 'left' : 'right', Math.max(30, room))
  })
  // The goal: a chequered flag.
  const [gu, gv] = at(1)
  const g = base * 0.32
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 3; k++) {
      c.fillStyle = (r + k) % 2 ? '#05020c' : '#ffffff'
      c.fillRect(px(gu) + k * g, py(gv) - base * 1.2 + r * g, g, g)
    }
  c.fillStyle = '#ffffff'
  c.fillRect(px(gu) - 1, py(gv) - base * 1.2, 2, base * 1.2)
  // The car: a pulsing dot running the route.
  if (progress !== undefined) {
    const [u, v] = at(reached)
    const pulse = 0.5 + 0.5 * Math.sin(t * 9)
    c.beginPath()
    c.arc(px(u), py(v), base * (0.7 + 0.35 * pulse), 0, Math.PI * 2)
    c.fillStyle = '#ff3fd455'
    c.fill()
    c.beginPath()
    c.arc(px(u), py(v), base * 0.42, 0, Math.PI * 2)
    c.fillStyle = '#ffffff'
    c.fill()
  }
  c.restore()

  const last = course.sections[course.sections.length - 1]
  const km = (course.length / 1000).toFixed(1) + ' km'
  c.fillStyle = rim + '88'
  c.fillRect(x + pad, y + h - foot, w - 2 * pad, Math.max(1, base * 0.08))
  label(c, km, x + pad, y + h - foot * 0.48, base * 1.05, cyan, 'left', w * 0.3)
  label(c, 'GOAL  ' + last.name, x + w - pad, y + h - foot * 0.48, base * 0.95, white, 'right', w * 0.66)
  c.restore()
}
