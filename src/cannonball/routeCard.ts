// The "tonight's run" card: the wide-area map of the whole route (routeMap.ts, full view) in a frame, with the car
// running from the start to the goal. Shown during the countdown (hudArt.ts calls it) and beside the aim on the
// storefront's how-to page. Distances and place names come from `course`; nothing here repeats them as text.
// Pure canvas 2D drawing, so the HUD and the storefront poster share it.
import { drawRouteMap } from './routeMap'
import type { Course } from './types'

type Box = { x: number; y: number; w: number; h: number }

const frameInk = '#0d0620e0',
  rim = '#ff3fd4',
  cyan = '#3ef4ff',
  white = '#f3e9ff'
const face = 'Arial, "Noto Sans JP", "IPAPGothic", "Yu Gothic", "Hiragino Sans", sans-serif'

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2)

/** The course distance whose told distance (course.mapDistance, which never goes back) is `d` */
function courseAt(course: Course, d: number): number {
  let lo = 0,
    hi = course.length
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (course.mapDistance(mid) < d) lo = mid
    else hi = mid
  }
  return hi
}

/** Draw a bordered label, squeezed into `width`; returns the width it took */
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
  return Math.min(width, c.measureText(value).width)
}

/** A line with a label at each end: the right one gets what the left leaves, and is dropped when too narrow */
function ends(c: CanvasRenderingContext2D, x: number, y: number, w: number, base: number, left: [string, number, string], right: [string, number, string][]) {
  const used = label(c, left[0], x, y, left[1], left[2], 'left', w * 0.6)
  const room = w - used - base * 0.8
  const fits = right.find(([value, size]) => {
    c.font = 'bold ' + size + 'px ' + face
    return c.measureText(value).width <= room * 1.15
  })
  if (fits) label(c, fits[0], x + w, y, fits[1], fits[2], 'right', room)
}

/**
 * Paint the route card into `box`. `progress` 0..1 runs the car from the start to the goal (the countdown's
 * elapsed share); undefined draws the map without the car. `size` is the text size: 'small' (HUD panels),
 * 'large', or pixels.
 */
export function paintRouteCard(
  c: CanvasRenderingContext2D,
  box: Box,
  course: Course,
  progress: number | undefined,
  t: number,
  size: 'small' | 'large' | number = 'small',
  labels: 'all' | 'current' = 'all',
) {
  const { x, y, w, h } = box
  if (!(w > 40 && h > 40)) return
  // Small boxes (the portrait HUD) shrink the text so the map keeps most of the card
  const base = Math.min(typeof size === 'number' ? size : size === 'large' ? 20 : 14, w / 15)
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
  ends(c, x + pad, y + head * 0.55, w - 2 * pad, base, ["TONIGHT'S RUN", base * 1.05, cyan], [['今夜のルート', base * 0.95, white]])
  c.fillStyle = rim + '88'
  c.fillRect(x + pad, y + head, w - 2 * pad, Math.max(1, base * 0.08))

  // The map: the whole sheet, every place name; the car and the lit road run with `progress`.
  const areaY = y + head + pad * 0.4,
    areaH = h - head - foot - pad * 0.8
  // The car runs along the map at a steady pace (told distance d); the course distance only decides what is passed
  const d = progress === undefined ? undefined : ease(Math.min(1, Math.max(0, progress))) * course.mapLength
  const s = d === undefined ? undefined : courseAt(course, d)
  drawRouteMap(c, x + pad * 0.5, areaY, w - pad, areaH, course, s === undefined ? {} : { s, reached: s, d }, t, {
    view: 'full',
    labels,
    size: Math.round(base * 0.8),
  })

  const last = course.sections[course.sections.length - 1]
  const km = (course.mapLength / 1000).toFixed(1) + ' km'
  c.fillStyle = rim + '88'
  c.fillRect(x + pad, y + h - foot, w - 2 * pad, Math.max(1, base * 0.08))
  ends(c, x + pad, y + h - foot * 0.48, w - 2 * pad, base, [km, base * 1.05, cyan], [
    ['GOAL  ' + last.name, base * 0.95, white],
    [last.name, base * 0.95, white],
  ])
  c.restore()
}
