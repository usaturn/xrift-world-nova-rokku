// Simplified map of the Cannonball route: Tokyo N◎VA and Kisara Tatara in the north-east, down the Midnight Road
// along the bay past the Fesslar principality and Temple Float to the Japanese army's Tateyama base and Tateyama port.
// A hand-drawn schematic, north up, in map units (x east, y south). It is not to scale: the section boundaries of
// the course (each section's `start`, then `course.length` for the goal) are pinned to nodes on the drawn road, and
// a distance between two nodes is interpolated linearly along the drawn line.
// Pure canvas 2D drawing with no dependency on the HUD, so the storefront and posters can use it too.
import type { Course, SectionId } from './types'

export type MapPen = CanvasRenderingContext2D
type P = readonly [number, number]
export type MapRect = { x: number; y: number; w: number; h: number }

/** Crops of the map in map units. 'full' adds the airport in the south; 'route' is for small panels */
export const mapViews = {
  full: { x: 2, y: 0, w: 96, h: 112 },
  route: { x: 10, y: 2, w: 74, h: 80 },
} satisfies Record<string, MapRect>

// ---------------------------------------------------------------------------
// Geography (map units)
// ---------------------------------------------------------------------------

/** Land; everything outside is the bay (west) */
const land: P[] = [
  [42, -80], [44, -2], [45.5, 6], [48.5, 13], [50.5, 20], [51, 26], [49, 31], [46, 35.5], [43, 38.5],
  // Fesslar peninsula
  [38, 37], [31, 36], [24, 36.5], [18.5, 38.5], [15, 43], [14.5, 49], [17, 54], [22, 56.5], [28, 56.2], [32.5, 54.5],
  [35.2, 56], [35.3, 60], [33.5, 62.8],
  // Tateyama base peninsula
  [29, 63.5], [24, 62], [19, 62.2], [15.5, 64.5], [15, 68.5], [18, 71.5], [22.5, 73], [24.2, 75.5],
  // Boso coast, the hydrogen plant headland and the airport
  [22.5, 80], [19, 84.5], [14, 87.5], [9, 88.5], [6, 92], [7, 96], [11, 98], [14.5, 100], [14, 105], [12.5, 109], [13, 114], [12, 300],
  // Far corners, so wide boxes show land beyond the view
  [400, 300], [400, -80],
]
const lake: P[] = [[53.5, 11], [57, 8.5], [61.5, 9], [64, 12], [62.5, 16], [58, 17.2], [54.5, 15.5]]
const river: P[] = [[62.8, 10.5], [65.5, 7], [67, 3.5], [69.5, -1]]
const island: P[] = [[4, 68], [9, 66.5], [11, 70], [9.5, 75], [5, 75.5], [3.5, 72]]
const kisaraBlock: P[] = [[56, 18.5], [64, 17.8], [66.5, 21], [65, 27.5], [57.5, 28.2], [54.5, 23]]
const nova: P = [78, 12]
const fesslar: P = [24, 46.5]
const gate: P = [31, 41.6]
const temple: P = [31.5, 58.6]
const base: P = [23, 67.5]
const airport: P = [20.5, 104]
const plant: P = [11, 93]

/** The course road. `node` marks the start of section i (0..5) and the goal (6) */
const road: { p: P; node?: number }[] = [
  { p: [62.5, 21.5], node: 0 },
  { p: [59, 25.5] },
  { p: [55.5, 29.5], node: 1 },
  { p: [52.5, 33.5] },
  { p: [49, 37.8] },
  { p: [45.5, 41.8] },
  { p: [41.8, 46], node: 2 },
  { p: [40.2, 50] },
  { p: [38.8, 54], node: 3 },
  { p: [37.3, 58.2] },
  { p: [36, 61.5] },
  { p: [34.8, 65], node: 4 },
  { p: [32.8, 68.8] },
  { p: [30.6, 72], node: 5 },
  { p: [28.5, 74.6] },
  { p: [26.2, 77], node: 6 },
]

/** Other roads, drawn thin */
const sideRoads: P[][] = [
  // Kisara Tatara to central N◎VA
  [[62.5, 21.5], [67, 19.5], [72, 16.5], nova],
  // Junction to the principality's main gate
  [[41.8, 46], [37, 43.2], gate],
  // Base access
  [[34, 66.6], [29, 67.2], base],
  // Boso trunk road to the airport, with the hydrogen plant branch
  [[26.2, 77], [25.5, 82], [23.5, 88], [22, 95], [20.5, 101], airport],
  [[23.2, 90], [17, 92], plant],
]

/** Where the Midnight Road's name stands: east of its middle stretch */
const midnightLabel: P = [51, 36.5]

type Place = {
  name: string
  at: P
  /** Offset of the label from `at` in ems, and its alignment */
  dx: number
  dy: number
  align: CanvasTextAlign
  section?: SectionId
  /** Faint extras, drawn only with `minor` */
  minor?: boolean
  /** Small text (water and districts) */
  small?: boolean
}
const places: Place[] = [
  { name: 'トーキョーN◎VA市街', at: nova, dx: 0, dy: 0, align: 'center' },
  { name: '木更津湖', at: [58.5, 12.8], dx: 0, dy: -2.3, align: 'center', small: true },
  { name: '木更タタラ街', at: [55, 23], dx: -0.4, dy: 0, align: 'right', section: 'kisara' },
  { name: 'フェスラー公国', at: fesslar, dx: 0, dy: 0, align: 'center' },
  { name: 'ミッドナイトロード', at: midnightLabel, dx: 0, dy: 0, align: 'left', section: 'midnight' },
  { name: '公国正門', at: [41.8, 46], dx: 0.7, dy: 0.15, align: 'left', section: 'trunk' },
  { name: 'テンプル・フロート', at: [37.3, 58.2], dx: 0.7, dy: 0, align: 'left', section: 'temple' },
  { name: '日本軍館山基地', at: [34.8, 65], dx: 0.7, dy: 0.35, align: 'left', section: 'base' },
  { name: '館山港', at: [26.2, 77], dx: 0.8, dy: 0.5, align: 'left', section: 'undersea' },
  { name: '房総幹線道', at: [23.5, 88], dx: 0.6, dy: 0, align: 'left', minor: true, small: true },
  { name: '房総南国際空港', at: airport, dx: 0.8, dy: 0.2, align: 'left', minor: true, small: true, section: 'airport' },
  { name: '新館山水素発電所', at: [7.2, 77.5], dx: 0, dy: 0, align: 'center', minor: true, small: true },
]

// ---------------------------------------------------------------------------
// Course distance → map position
// ---------------------------------------------------------------------------

const arcs: number[] = [0]
for (let i = 1; i < road.length; i++) {
  const [ax, ay] = road[i - 1].p,
    [bx, by] = road[i].p
  arcs.push(arcs[i - 1] + Math.hypot(bx - ax, by - ay))
}
const nodeArcs: number[] = []
road.forEach((r, i) => {
  if (r.node !== undefined) nodeArcs[r.node] = arcs[i]
})

/** Distances (m) that the nodes stand for: each section's start, then the goal */
function bounds(course: Course) {
  const list = course.sections.slice(0, nodeArcs.length - 1).map((s) => s.start)
  list.push(course.length)
  return list
}

/** Arc length along the drawn road (map units) for a course distance */
export function mapArc(course: Course, s: number) {
  const b = bounds(course)
  if (s <= b[0]) return nodeArcs[0]
  for (let i = 1; i < b.length; i++) {
    if (s <= b[i]) {
      const f = (s - b[i - 1]) / Math.max(1, b[i] - b[i - 1])
      return nodeArcs[i - 1] + (nodeArcs[i] - nodeArcs[i - 1]) * f
    }
  }
  return nodeArcs[b.length - 1] ?? arcs[arcs.length - 1]
}

export type MapSpot = { x: number; y: number; angle: number }

function spotAtArc(arc: number, out: MapSpot) {
  let i = 1
  while (i < arcs.length - 1 && arcs[i] < arc) i++
  const [ax, ay] = road[i - 1].p,
    [bx, by] = road[i].p
  const f = Math.min(1, Math.max(0, (arc - arcs[i - 1]) / Math.max(1e-6, arcs[i] - arcs[i - 1])))
  out.x = ax + (bx - ax) * f
  out.y = ay + (by - ay) * f
  out.angle = Math.atan2(by - ay, bx - ax)
  return out
}

/** Map position (map units) and heading (canvas radians: 0 east, + toward south) of course distance `s` */
export function routeSpot(course: Course, s: number, out: MapSpot = { x: 0, y: 0, angle: 0 }) {
  return spotAtArc(mapArc(course, s), out)
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

export type RouteMapState = {
  /** Player position along the course (m). Omit for a static map (storefront, posters) */
  s?: number
  /** Distance painted as already driven; defaults to `s` */
  reached?: number
  /** Index of the next DAK gate: earlier ones are drawn as passed */
  next?: number
  /** Section to highlight; defaults to the section at `s` */
  section?: SectionId
  /** Course distances of pursuing police cars */
  chasers?: number[]
}

export type RouteMapStyle = {
  /** Part of the map to fit into the box (default 'route') */
  view?: keyof typeof mapViews | MapRect
  /** Label size in canvas units (default from the box width) */
  size?: number
  /** 'all' place names (default), only the highlighted section's, or none */
  labels?: 'all' | 'current' | 'none'
  /** Draw the faint extras south of the port (default: when the view shows them) */
  minor?: boolean
  /** Event marks on the road: DAK gates, roadblocks, the tunnel (default true) */
  marks?: boolean
  /** Fill the sea and the land (default true). Without it the map is lines on whatever lies below */
  ground?: boolean
}

const font = 'Arial, "Noto Sans JP", "IPAPGothic", "Yu Gothic", "Hiragino Sans", sans-serif'
const sea = '#0a3554b8',
  ground = '#0d1520e8',
  coastLine = '#7fdcff70',
  faint = '#9fd8ff38',
  label = '#dff6ff',
  green = '#5cff8a',
  red = '#ff3156',
  blue = '#3d7bff',
  amber = '#ffb340',
  white = '#f3fbff',
  ink = '#01060ee0'

function path(c: MapPen, points: readonly P[], close = false) {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  if (close) c.closePath()
}

/** Road polyline between two arc lengths */
function roadPath(c: MapPen, from: number, to: number) {
  const a = spotAtArc(from, { x: 0, y: 0, angle: 0 })
  c.beginPath()
  c.moveTo(a.x, a.y)
  for (let i = 1; i < road.length; i++) {
    if (arcs[i] <= from) continue
    if (arcs[i] >= to) break
    c.lineTo(road[i].p[0], road[i].p[1])
  }
  const b = spotAtArc(to, { x: 0, y: 0, angle: 0 })
  c.lineTo(b.x, b.y)
}

function pulse(t: number, rate = 2) {
  return 0.5 + 0.5 * Math.sin(t * Math.PI * rate)
}

/**
 * Draw the map into the box (x, y, w, h) of `c`, fitted to `style.view`, clipped to the box.
 * Lines and marks keep their size in canvas units whatever the box size; `style.size` sets the labels.
 */
export function drawRouteMap(c: MapPen, x: number, y: number, w: number, h: number, course: Course, state: RouteMapState, t: number, style: RouteMapStyle = {}) {
  if (!(w > 0 && h > 0)) return
  const view = typeof style.view === 'object' ? style.view : mapViews[style.view ?? 'route']
  const k = Math.min(w / view.w, h / view.h)
  const ox = x + (w - view.w * k) / 2 - view.x * k,
    oy = y + (h - view.h * k) / 2 - view.y * k
  const size = style.size ?? Math.max(11, Math.min(17, w * 0.042))
  const minor = style.minor ?? view.y + view.h > 90
  const labels = style.labels ?? 'all'
  const marks = style.marks ?? true
  const glow = Math.abs(c.getTransform().a) || 1
  // The box in map units: the view is the part that must show, the rest of the box shows more map
  const bx0 = (x - ox) / k,
    bx1 = (x + w - ox) / k,
    by0 = (y - oy) / k,
    by1 = (y + h - oy) / k
  const sx = (mx: number) => ox + mx * k,
    sy = (my: number) => oy + my * k
  const s = state.s
  const reachedArc = mapArc(course, state.reached ?? s ?? -Infinity)
  const current = state.section ?? (s !== undefined ? course.sectionAt(Math.max(0, Math.min(course.length, s))).id : undefined)
  const accents = course.sections.map((sec) => sec.look?.accent ?? '#3ef4ff')

  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.lineJoin = 'round'
  c.lineCap = 'round'

  // Ground, drawn in map units
  c.save()
  c.translate(ox, oy)
  c.scale(k, k)
  const line = 1 / k
  if (style.ground !== false) {
    c.fillStyle = sea
    c.fillRect(bx0, by0, bx1 - bx0, by1 - by0)
    path(c, land, true)
    c.fillStyle = ground
    c.fill()
    path(c, island, true)
    c.fill()
  }
  // Waves on the bay: short dashes, only on the water
  c.save()
  path(c, land, true)
  c.rect(bx0 - 2, by0 - 2, bx1 - bx0 + 4, by1 - by0 + 4)
  c.clip('evenodd')
  c.strokeStyle = '#3ef4ff16'
  c.lineWidth = line
  c.setLineDash([2.2, 3.4])
  for (let wy = Math.ceil(by0 / 4) * 4; wy < by1; wy += 4) {
    c.beginPath()
    c.moveTo(bx0 + (wy % 8 ? 2.5 : 0), wy)
    c.lineTo(bx1, wy)
    c.stroke()
  }
  c.setLineDash([])
  c.restore()
  // Coast
  c.strokeStyle = coastLine
  c.lineWidth = 1.3 * line
  path(c, land, true)
  c.stroke()
  path(c, island, true)
  c.stroke()
  path(c, lake, true)
  c.fillStyle = '#0d4268d0'
  c.fill()
  c.stroke()
  path(c, river)
  c.strokeStyle = '#0d4268d0'
  c.lineWidth = 1.2
  c.stroke()
  c.strokeStyle = coastLine
  c.lineWidth = line
  c.stroke()

  // Tokyo N◎VA: concentric rings and spokes of the central ward
  c.strokeStyle = '#9fd8ff2a'
  c.lineWidth = 1.2 * line
  for (const r of [2.75, 5.5, 8.25, 11]) {
    c.beginPath()
    c.arc(nova[0], nova[1], r, 0, Math.PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    c.beginPath()
    c.moveTo(nova[0] + Math.cos(a) * 2.75, nova[1] + Math.sin(a) * 2.75)
    c.lineTo(nova[0] + Math.cos(a) * 11, nova[1] + Math.sin(a) * 11)
    c.stroke()
  }
  c.fillStyle = '#9fd8ff30'
  c.beginPath()
  c.arc(nova[0], nova[1], 1.6, 0, Math.PI * 2)
  c.fill()

  // Kisara Tatara: hatched district
  const kisaraLit = current === 'kisara'
  path(c, kisaraBlock, true)
  c.fillStyle = kisaraLit ? '#ff3fb430' : '#ff3fb418'
  c.fill()
  c.save()
  c.clip()
  c.strokeStyle = kisaraLit ? '#ff3fb470' : '#ff3fb440'
  c.lineWidth = line
  for (let d = -40; d < 40; d += 1.6) {
    c.beginPath()
    c.moveTo(54 + d, 17)
    c.lineTo(54 + d + 12, 29)
    c.stroke()
  }
  c.restore()
  path(c, kisaraBlock, true)
  c.strokeStyle = kisaraLit ? '#ff3fb4c0' : '#ff3fb470'
  c.lineWidth = line
  c.stroke()

  // The Fesslar principality: a radial city on its own peninsula
  const fessColor = '#ffc24a'
  c.strokeStyle = fessColor + (current === 'trunk' ? '70' : '40')
  c.lineWidth = 1.2 * line
  for (const r of [2.4, 5.2, 8.2]) {
    c.beginPath()
    c.arc(fesslar[0], fesslar[1], r, 0, Math.PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    c.beginPath()
    c.moveTo(fesslar[0] + Math.cos(a) * 2.4, fesslar[1] + Math.sin(a) * 2.4)
    c.lineTo(fesslar[0] + Math.cos(a) * 8.2, fesslar[1] + Math.sin(a) * 8.2)
    c.stroke()
  }
  c.fillStyle = fessColor + '30'
  c.beginPath()
  c.arc(fesslar[0], fesslar[1], 2.4, 0, Math.PI * 2)
  c.fill()
  // The main gate: two towers and a lintel
  c.fillStyle = fessColor + (current === 'trunk' ? 'e0' : '90')
  c.fillRect(gate[0] - 1.5, gate[1] - 1.2, 0.8, 2.4)
  c.fillRect(gate[0] + 0.7, gate[1] - 1.2, 0.8, 2.4)
  c.fillRect(gate[0] - 1.9, gate[1] - 1.6, 3.8, 0.7)

  // Japanese army base: a fenced block with a grid
  const baseLit = current === 'base'
  c.strokeStyle = baseLit ? '#e8f4ffa0' : '#e8f4ff50'
  c.lineWidth = line
  c.setLineDash([1.2, 0.8])
  c.strokeRect(base[0] - 4, base[1] - 2.8, 8, 5.6)
  c.setLineDash([])
  c.fillStyle = baseLit ? '#e8f4ff30' : '#e8f4ff14'
  c.fillRect(base[0] - 4, base[1] - 2.8, 8, 5.6)
  c.beginPath()
  for (let gx = -2; gx <= 2; gx += 2) {
    c.moveTo(base[0] + gx, base[1] - 2.8)
    c.lineTo(base[0] + gx, base[1] + 2.8)
  }
  c.moveTo(base[0] - 4, base[1])
  c.lineTo(base[0] + 4, base[1])
  c.stroke()

  // Temple Float: a moored platform in the bay with a pier to the shore
  const templeLit = current === 'temple'
  c.strokeStyle = templeLit ? '#3fffd0a0' : '#3fffd050'
  c.lineWidth = 1.2 * line
  c.beginPath()
  c.moveTo(temple[0] + 1.6, temple[1] + 0.2)
  c.lineTo(35.4, 58.4)
  c.stroke()
  c.save()
  c.translate(temple[0], temple[1])
  c.rotate(-0.35)
  c.fillStyle = templeLit ? '#3fffd060' : '#3fffd030'
  c.fillRect(-2, -1.1, 4, 2.2)
  c.strokeRect(-2, -1.1, 4, 2.2)
  c.restore()

  // Island of the New Tateyama hydrogen power plant, the hydrogen plant and the airport (faint)
  if (minor) {
    c.strokeStyle = faint
    c.lineWidth = line
    c.beginPath()
    c.arc(7.2, 71, 1.4, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.arc(plant[0], plant[1], 1.6, 0, Math.PI * 2)
    c.stroke()
    c.lineWidth = 1.4
    c.strokeStyle = '#9fd8ff26'
    c.beginPath()
    c.moveTo(airport[0] - 5, airport[1] - 1.5)
    c.lineTo(airport[0] + 6, airport[1] + 1.8)
    c.moveTo(airport[0] - 4, airport[1] + 1.2)
    c.lineTo(airport[0] + 5, airport[1] + 4)
    c.stroke()
  }
  c.restore()

  // Roads (canvas units for line widths)
  const stroke = (points: readonly P[], color: string, width: number) => {
    c.beginPath()
    points.forEach(([px, py], i) => (i ? c.lineTo(sx(px), sy(py)) : c.moveTo(sx(px), sy(py))))
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  sideRoads.forEach((points, i) => {
    if (i >= 3 && !minor) {
      stroke(points.slice(0, 3), faint, 2)
      return
    }
    stroke(points, faint, 2)
  })
  const roadLine = (from: number, to: number, color: string, width: number) => {
    c.save()
    c.translate(ox, oy)
    c.scale(k, k)
    roadPath(c, from, to)
    c.restore()
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  const total = nodeArcs[nodeArcs.length - 1]
  roadLine(0, total, ink, 9)
  course.sections.forEach((sec, i) => {
    const a = nodeArcs[i],
      b = nodeArcs[i + 1]
    if (a === undefined || b === undefined) return
    const color = accents[i]
    const lit = sec.id === current
    roadLine(a, b, color + (lit ? '70' : '48'), lit ? 5 : 4)
    const done = Math.min(b, reachedArc)
    if (done > a) {
      c.save()
      c.shadowColor = color
      c.shadowBlur = 6 * glow
      roadLine(a, done, color, 4.5)
      c.restore()
    }
    if (lit) {
      c.save()
      c.globalAlpha *= 0.35 + 0.4 * pulse(t, 1.2)
      roadLine(a, b, color, 9)
      c.restore()
    }
  })
  // Section boundaries: short ticks across the road
  const spot: MapSpot = { x: 0, y: 0, angle: 0 }
  for (let i = 1; i < nodeArcs.length - 1; i++) {
    spotAtArc(nodeArcs[i], spot)
    const nx = -Math.sin(spot.angle),
      ny = Math.cos(spot.angle)
    c.strokeStyle = '#01060e'
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(sx(spot.x) - nx * 6, sy(spot.y) - ny * 6)
    c.lineTo(sx(spot.x) + nx * 6, sy(spot.y) + ny * 6)
    c.stroke()
  }

  if (marks) {
    // The tunnel (fortress zone): amber hatching across the road
    for (const e of course.events ?? []) {
      if (e.kind !== 'fortress') continue
      const a = mapArc(course, e.start),
        b = mapArc(course, e.end)
      c.save()
      c.translate(ox, oy)
      c.scale(k, k)
      roadPath(c, a, b)
      c.restore()
      c.strokeStyle = amber
      c.lineWidth = 7
      c.setLineDash([1.5, 2.5])
      c.stroke()
      c.setLineDash([])
    }
    // DAK gates: diamonds, dim once passed
    const passed = state.next ?? -1
    ;(course.checkpoints ?? []).forEach((cp, i) => {
      routeSpot(course, cp.s, spot)
      const done = passed >= 0 ? i < passed : (state.reached ?? s ?? -1) >= cp.s
      const px = sx(spot.x),
        py = sy(spot.y)
      c.beginPath()
      c.moveTo(px, py - 5.5)
      c.lineTo(px + 5.5, py)
      c.lineTo(px, py + 5.5)
      c.lineTo(px - 5.5, py)
      c.closePath()
      c.fillStyle = done ? '#0e3a22' : green
      c.fill()
      c.strokeStyle = done ? green + '90' : '#01060e'
      c.lineWidth = 1.5
      c.stroke()
    })
    // Roadblocks: a red cross at the barricade line
    for (const e of course.events ?? []) {
      if (e.kind !== 'roadblock') continue
      routeSpot(course, e.end, spot)
      const px = sx(spot.x),
        py = sy(spot.y)
      const gone = (state.reached ?? s ?? -1) > e.end
      c.strokeStyle = ink
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(px - 5, py - 5)
      c.lineTo(px + 5, py + 5)
      c.moveTo(px + 5, py - 5)
      c.lineTo(px - 5, py + 5)
      c.stroke()
      c.strokeStyle = gone ? red + '70' : red
      c.lineWidth = 2.4
      c.stroke()
    }
  }

  // Start bar and the goal flag
  spotAtArc(0, spot)
  {
    const nx = -Math.sin(spot.angle),
      ny = Math.cos(spot.angle)
    c.strokeStyle = white
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(sx(spot.x) - nx * 7, sy(spot.y) - ny * 7)
    c.lineTo(sx(spot.x) + nx * 7, sy(spot.y) + ny * 7)
    c.stroke()
  }
  spotAtArc(total, spot)
  {
    const px = sx(spot.x),
      py = sy(spot.y)
    c.strokeStyle = white
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(px, py + 2)
    c.lineTo(px, py - 20)
    c.stroke()
    const fw = 14,
      fh = 9
    c.fillStyle = ink
    c.fillRect(px, py - 20, fw, fh)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        if ((i + j) % 2) continue
        c.fillStyle = white
        c.fillRect(px + (i * fw) / 4, py - 20 + (j * fh) / 2, fw / 4, fh / 2)
      }
  }

  // Place names, kept inside the box
  if (labels !== 'none') {
    for (const place of places) {
      if (place.minor && !minor) continue
      const lit = place.section !== undefined && place.section === current
      if (labels === 'current' && !lit) continue
      const fontSize = place.small ? size * 0.82 : lit ? size * 1.12 : size
      const index = place.section ? course.sections.findIndex((sec) => sec.id === place.section) : -1
      const color = lit ? accents[index] : place.minor ? '#9fd8ff88' : place.small ? '#9fd8ffb0' : label
      c.font = 'bold ' + fontSize + 'px ' + font
      const tw = c.measureText(place.name).width
      const pad = 4
      let left = sx(place.at[0]) + place.dx * fontSize
      if (place.align === 'center') left -= tw / 2
      else if (place.align === 'right') left -= tw
      left = Math.max(x + pad, Math.min(x + w - pad - tw, left))
      const py = Math.max(y + fontSize * 0.7, Math.min(y + h - fontSize * 0.7, sy(place.at[1]) + place.dy * fontSize))
      c.save()
      c.textAlign = 'left'
      c.textBaseline = 'middle'
      c.lineJoin = 'round'
      c.strokeStyle = ink
      c.lineWidth = Math.max(3, fontSize * 0.28)
      c.strokeText(place.name, left, py)
      if (lit) {
        c.shadowColor = color
        c.shadowBlur = 10 * glow
      }
      c.fillStyle = color
      c.fillText(place.name, left, py)
      c.restore()
    }
  }

  // Pursuers: blinking red / blue dots on the road
  if (state.chasers?.length) {
    const on = Math.floor(t * 3) % 2 === 0
    for (const cs of state.chasers) {
      routeSpot(course, cs, spot)
      c.fillStyle = ink
      c.beginPath()
      c.arc(sx(spot.x), sy(spot.y), 5, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = on ? red : blue
      c.beginPath()
      c.arc(sx(spot.x), sy(spot.y), 3.4, 0, Math.PI * 2)
      c.fill()
    }
  }

  // The player: a ring that pulses outward and an arrow along the road
  if (s !== undefined) {
    routeSpot(course, s, spot)
    const px = sx(spot.x),
      py = sy(spot.y)
    const p = (t * 1.1) % 1
    c.strokeStyle = `rgba(243, 251, 255, ${0.7 * (1 - p)})`
    c.lineWidth = 2
    c.beginPath()
    c.arc(px, py, 6 + p * 14, 0, Math.PI * 2)
    c.stroke()
    c.save()
    c.translate(px, py)
    c.rotate(spot.angle)
    c.shadowColor = white
    c.shadowBlur = 10 * glow
    c.beginPath()
    c.moveTo(11, 0)
    c.lineTo(-7, 7.5)
    c.lineTo(-3, 0)
    c.lineTo(-7, -7.5)
    c.closePath()
    c.fillStyle = white
    c.fill()
    c.shadowBlur = 0
    c.strokeStyle = ink
    c.lineWidth = 1.5
    c.stroke()
    c.restore()
  }
  c.restore()
}
