// The wide-area route map of the Cannonball run: Kisara Tatara in the north-east to Boso-Minami International Airport
// in the south-west, drawn from the coordinates of NOVA-Boso.svg (routeGeo.ts; map units = the SVG's, x east, y south).
// Where the run is: a few vertices of the drawn road are pinned to course distances (the start, the end of the city
// link road, the gate branch, the tunnel portals, the hydrogen plant branch, the goal), and a distance between two
// pins is placed linearly along the drawn line. The course follows the map in proportion, so the two stay close.
// Pure canvas 2D drawing with no dependency on the HUD, so the storefront and posters can use it too.
import { marks } from './course'
import { areas, metresPerUnit, novaCentre, pins, roadArcs, routeLines, spurLines } from './routeGeo'
import type { Course, SectionId } from './types'

export type MapPen = CanvasRenderingContext2D
export type MapRect = { x: number; y: number; w: number; h: number }

/** Crops of the map in map units. 'full' is the whole sheet (storefront); 'route' frames the road for small panels */
export const mapViews = {
  full: { x: 0, y: 0, w: 2100, h: 1740 },
  route: { x: 200, y: 300, w: 1450, h: 1260 },
} satisfies Record<string, MapRect>
const sheet = mapViews.full

// ---------------------------------------------------------------------------
// Geometry, built on the first draw (no Path2D at import, so node scripts can import this module)
// ---------------------------------------------------------------------------

type AreaKey = keyof typeof areas
type PinKey = keyof typeof pins
type Geo = {
  /** The whole road as flat [x, y, ...] and the arc length (map units) at each vertex */
  road: number[]
  arcs: number[]
  /** Arc where each kind of road ends: the city link road, the Midnight Road, then the Boso trunk road */
  kinds: { end: number; color: string; dash: boolean }[]
  pinArc: Record<PinKey, number>
  paths: Record<AreaKey, Path2D>
  spurs: Record<keyof typeof spurLines, Path2D>
}
let geo: Geo | null = null

function polyline(points: readonly number[], close: boolean) {
  const p = new Path2D()
  for (let i = 0; i < points.length; i += 2) {
    if (i) p.lineTo(points[i], points[i + 1])
    else p.moveTo(points[i], points[i + 1])
  }
  if (close) p.closePath()
  return p
}

/** The road and its pins (routeGeo.ts roadArcs) with the legend's kinds of road: no canvas needed */
function roadGeometry() {
  const { road, arcs, lineEnd, pinArc } = roadArcs()
  const kinds: Geo['kinds'] = []
  const legend: Record<keyof typeof routeLines, [string, boolean]> = {
    link: ['#ff80bb', true],
    midnight: ['#ffc455', false],
    trunk: ['#49f4c9', false],
    tunnel: ['#49f4c9', false],
    afterTunnel: ['#49f4c9', false],
    toAirport: ['#49f4c9', false],
  }
  for (const name of Object.keys(routeLines) as (keyof typeof routeLines)[]) {
    const [color, dash] = legend[name]
    const last = kinds[kinds.length - 1]
    if (last && last.color === color && last.dash === dash) last.end = lineEnd[name]
    else kinds.push({ end: lineEnd[name], color, dash })
  }
  return { road, arcs, kinds, pinArc }
}
let roadGeo: ReturnType<typeof roadGeometry> | null = null
const roadOf = () => (roadGeo ??= roadGeometry())

function geometry(): Geo {
  if (geo) return geo
  const paths = {} as Record<AreaKey, Path2D>
  for (const key of Object.keys(areas) as AreaKey[]) paths[key] = polyline(areas[key], key !== 'riverNorth' && key !== 'riverToLake')
  geo = {
    ...roadOf(),
    paths,
    spurs: { gate: polyline(spurLines.gate, false), plant: polyline(spurLines.plant, false) },
  }
  return geo
}

// ---------------------------------------------------------------------------
// Course distance → map position: pins
// ---------------------------------------------------------------------------

type Pinned = { s: number[]; arc: number[] }
const pinned = new WeakMap<Course, Pinned>()

/** The course distances the pinned vertices stand for, in order. Pins without a distance on this course drop out */
function pinsOf(course: Course): Pinned {
  const known = pinned.get(course)
  if (known) return known
  const { pinArc } = roadOf()
  const tunnels = (course.events ?? []).filter((e) => e.kind === 'fortress')
  const tunnel = tunnels[0]
  const list: [number | undefined, PinKey][] = [
    [0, 'start'],
    [marks.cityEnd, 'link'],
    [marks.junction, 'junction'],
    [tunnel?.start, 'tunnelIn'],
    [tunnel?.end, 'tunnelOut'],
    [marks.plantJunction, 'plant'],
    [course.length, 'goal'],
  ]
  const out: Pinned = { s: [], arc: [] }
  for (const [s, key] of list) {
    if (s === undefined || !(s >= 0 && s <= course.length) || !Number.isFinite(pinArc[key])) continue
    out.s.push(s)
    out.arc.push(pinArc[key])
  }
  // Development check (design D 7): the pins climb in both s and arc, and only one tunnel is pinned to the map
  if (import.meta.env?.DEV) {
    const climbs = out.s.every((s, i) => !i || (s > out.s[i - 1] && out.arc[i] > out.arc[i - 1]))
    console.assert(climbs, 'routeMap: the pins must climb in s and along the drawn road', out)
    console.assert(tunnels.length <= 1, 'routeMap: only one tunnel is pinned to the map')
    console.assert(out.s.length === list.length, 'routeMap: a pin has no distance on this course', out)
  }
  pinned.set(course, out)
  // sectionEdge reads the pins, so it is checked once they are stored: the boundaries grow along the road
  if (import.meta.env?.DEV) {
    const edges = course.sections.map((sec) => sectionEdge(course, sec.start))
    console.assert(edges.every((e, i) => !i || e >= edges[i - 1]) && sectionEdge(course, course.length) >= edges[edges.length - 1], 'routeMap: the section boundaries must grow along the road (sectionEdge)', edges)
  }
  return out
}

/** Arc length along the drawn road (map units) for a course distance */
export function mapArc(course: Course, s: number) {
  const { s: at, arc } = pinsOf(course)
  if (s <= at[0]) return arc[0]
  for (let i = 1; i < at.length; i++)
    if (s <= at[i]) return arc[i - 1] + ((arc[i] - arc[i - 1]) * (s - at[i - 1])) / Math.max(1, at[i] - at[i - 1])
  return arc[arc.length - 1]
}

export type MapSpot = { x: number; y: number; angle: number }

function spotAtArc(arc: number, out: MapSpot) {
  const { road, arcs } = roadOf()
  let lo = 0,
    hi = arcs.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (arcs[mid] <= arc) lo = mid
    else hi = mid
  }
  const ax = road[lo * 2],
    ay = road[lo * 2 + 1],
    bx = road[hi * 2],
    by = road[hi * 2 + 1]
  const f = Math.min(1, Math.max(0, (arc - arcs[lo]) / Math.max(1e-6, arcs[hi] - arcs[lo])))
  out.x = ax + (bx - ax) * f
  out.y = ay + (by - ay) * f
  out.angle = Math.atan2(by - ay, bx - ax)
  return out
}

/** Map position (map units) and heading (canvas radians: 0 east, + toward south) of course distance `s`, by the told distance */
export function routeSpot(course: Course, s: number, out: MapSpot = { x: 0, y: 0, angle: 0 }) {
  return spotAtArc(course.mapDistance(s) / metresPerUnit, out)
}

/**
 * Where the section boundary `b` lies on the map (map units): the pinned position, kept between the told distance just
 * before and at `b`. A boundary with a cut falls inside the stretch the cut skips; one without sits on the told distance.
 */
export function sectionEdge(course: Course, b: number): number {
  const lo = course.mapDistance(b - 0.001) / metresPerUnit,
    hi = course.mapDistance(b) / metresPerUnit
  return Math.min(hi, Math.max(lo, mapArc(course, b)))
}

const followed: MapRect = { x: 0, y: 0, w: 0, h: 0 }
const ahead: MapSpot = { x: 0, y: 0, angle: 0 },
  here: MapSpot = { x: 0, y: 0, angle: 0 }
/**
 * A crop `width` map units wide that follows the player (portrait phones, the VR dashboard): centred between the
 * player and the road 72 map units (4.3 km) on, north up, kept inside the sheet. Fits a box w × h. Returns a shared object.
 */
export function followView(course: Course, s: number, w: number, h: number, width = 420): MapRect {
  const d = course.mapDistance(s) / metresPerUnit
  spotAtArc(d, here)
  spotAtArc(Math.min(course.mapLength / metresPerUnit, d + 72), ahead)
  const vw = Math.min(width, sheet.w),
    vh = Math.min(sheet.h, (width * h) / Math.max(1, w))
  followed.w = vw
  followed.h = vh
  followed.x = Math.max(sheet.x, Math.min(sheet.x + sheet.w - vw, (here.x + ahead.x) / 2 - vw / 2))
  followed.y = Math.max(sheet.y, Math.min(sheet.y + sheet.h - vh, (here.y + ahead.y) / 2 - vh / 2))
  return followed
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

export type RouteMapState = {
  /** Player position along the course (m). Omit for a static map (storefront, posters) */
  s?: number
  /** Distance painted as already driven; defaults to `s` */
  reached?: number
  /** The told distance (m on the map's scale) of the car and the lit road, placed directly. Without it, from `s`/`reached` */
  d?: number
  /** Index of the next DAK gate: earlier ones are drawn as passed */
  next?: number
  /** Section to highlight; defaults to the section at `s` */
  section?: SectionId
  /** Course distances of pursuing police cars */
  chasers?: number[]
  /** Added by kaze: a place to pulse (course m; drawn at its told distance), e.g. what a cut's caption counts down to */
  target?: number
}

export type RouteMapStyle = {
  /** Part of the map to fit into the box (default 'route'), or a crop such as followView() */
  view?: keyof typeof mapViews | MapRect
  /** Label size in canvas units (default from the box width) */
  size?: number
  /** 'all' place names (default), only the highlighted section's, or none */
  labels?: 'all' | 'current' | 'none'
  /** Draw the far-off names (N◎VA, the Pacific, the power plant island); default: when the view spans the sheet */
  minor?: boolean
  /** Event marks on the road: DAK gates, roadblocks, the tunnel (default true) */
  marks?: boolean
  /** Fill the sea and the land (default true). Without it the map is lines on whatever lies below */
  ground?: boolean
}

type Area = { key: AreaKey; fill: string; line?: string; hatch?: string; section?: SectionId }
/** Areas in drawing order; `section` lights an area while the run is in that section */
const areaLooks: Area[] = [
  { key: 'lake', fill: '#0c3859e0', line: '#7fdcff40' },
  { key: 'nova', fill: '#1a2a44c0', line: '#9fd8ff40' },
  { key: 'kisara', fill: '#ff3fb418', line: '#ff3fb470', hatch: '#ff3fb440', section: 'kisara' },
  { key: 'dream', fill: '#ff80bb30', line: '#ff80bb60' },
  { key: 'fesslar', fill: '#7d5cff22', line: '#b49cff60', section: 'trunk' },
  { key: 'temple', fill: '#3a576fc0', line: '#3fffd070', section: 'temple' },
  { key: 'powerIsland', fill: '#3a3f4ac0', line: '#9fd8ff40' },
  { key: 'port', fill: '#557389a0', line: '#9fd8ff60', section: 'undersea' },
  { key: 'base', fill: '#514e55a0', line: '#e8f4ff60', hatch: '#e8f4ff30', section: 'base' },
  { key: 'plant', fill: '#3a3f4ac0', line: '#49f4c960', section: 'base' },
  { key: 'airport', fill: '#49637ab0', line: '#9fd8ff70', section: 'airport' },
  { key: 'garrison', fill: '#ff315618', line: '#ff315670', hatch: '#ff315640', section: 'airport' },
  { key: 'runway', fill: '#14283c', line: '#dff6ff60' },
  { key: 'runway2', fill: '#14283c', line: '#dff6ff60' },
]

type Place = {
  /** A section's label takes the section's name from the course */
  section?: SectionId
  name?: string
  at: readonly [number, number]
  align: CanvasTextAlign
  /** Rotation (degrees) and offset of the label from `at` (ems) */
  angle?: number
  dy?: number
  /** 'landmark' and 'small' show with labels 'all' on a big enough map; 'minor' only on the whole sheet */
  kind: 'section' | 'landmark' | 'small' | 'minor'
}
const places: Place[] = [
  { section: 'kisara', at: [1574, 367], align: 'center', dy: -1.4, kind: 'section' },
  { section: 'midnight', at: [1238, 615], align: 'center', angle: -62, kind: 'section' },
  { section: 'trunk', at: [1085, 820], align: 'left', kind: 'section' },
  { section: 'temple', at: [1058, 939], align: 'left', kind: 'section' },
  { section: 'undersea', at: [839, 1167], align: 'left', kind: 'section' },
  { section: 'base', name: '館山基地', at: [640, 1088], align: 'right', dy: -2.0, kind: 'section' },
  { section: 'base', name: '水素プラント', at: [478, 1336], align: 'right', dy: -0.85, kind: 'section' },
  { section: 'airport', at: [470, 1470], align: 'left', kind: 'section' },
  { name: '公国正門', at: [969, 688], align: 'right', kind: 'landmark' },
  { name: 'フェスラー公国', at: [729, 777], align: 'center', kind: 'landmark' },
  { name: '館山港', at: [640, 1088], align: 'right', dy: -0.7, kind: 'small' },
  { name: '日本軍房総南駐屯地', at: [704, 1491], align: 'left', kind: 'small' },
  { name: '木更津湖', at: [1425, 256], align: 'center', kind: 'small' },
  { name: 'トーキョーN◎VA', at: [1780, 80], align: 'center', kind: 'minor' },
  { name: '太平洋', at: [272, 650], align: 'center', kind: 'minor' },
  { name: '新館山水素発電所', at: [68, 799], align: 'left', kind: 'minor' },
]

const font = 'Arial, "Noto Sans JP", "IPAPGothic", "Yu Gothic", "Hiragino Sans", sans-serif'
const sea = '#0a3554b8',
  ground = '#0d1520e8',
  coastLine = '#7fdcff70',
  label = '#dff6ff',
  green = '#5cff8a',
  red = '#ff3156',
  blue = '#3d7bff',
  amber = '#ffb340',
  teal = '#49f4c9',
  white = '#f3fbff',
  ink = '#01060ee0'

/** Boxes of the names placed on this draw (x, y, w, h, ...), so a later name does not cover an earlier one */
const taken: number[] = []
function claim(x: number, y: number, w: number, h: number, force = false) {
  if (!force)
    for (let i = 0; i < taken.length; i += 4)
      if (x < taken[i] + taken[i + 2] + 2 && x + w + 2 > taken[i] && y < taken[i + 1] + taken[i + 3] && y + h > taken[i + 1]) return false
  taken.push(x, y, w, h)
  return true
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
  const g = geometry()
  const view = typeof style.view === 'object' ? style.view : mapViews[style.view ?? 'route']
  const k = Math.min(w / view.w, h / view.h)
  const ox = x + (w - view.w * k) / 2 - view.x * k,
    oy = y + (h - view.h * k) / 2 - view.y * k
  const size = style.size ?? Math.max(11, Math.min(17, w * 0.042))
  const minor = style.minor ?? view.w >= 1800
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
  const litFrom = state.reached ?? s
  const reachedArc = (state.d ?? (litFrom === undefined ? -Infinity : course.mapDistance(litFrom))) / metresPerUnit
  const current = state.section ?? (s !== undefined ? course.sectionAt(Math.max(0, Math.min(course.length, s))).id : undefined)
  const section = course.sections.find((sec) => sec.id === current)
  const accent = section?.look?.accent ?? '#3ef4ff'
  const total = g.arcs[g.arcs.length - 1]

  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.lineJoin = 'round'
  c.lineCap = 'round'

  // 1-3. Sea and its grid, the glow along the coast, the land, the areas: drawn in map units
  c.save()
  c.translate(ox, oy)
  c.scale(k, k)
  const px = 1 / k
  const land = g.paths.land
  if (style.ground !== false) {
    c.fillStyle = sea
    c.fillRect(bx0, by0, bx1 - bx0, by1 - by0)
    c.save()
    c.beginPath()
    c.rect(bx0 - 2, by0 - 2, bx1 - bx0 + 4, by1 - by0 + 4)
    const water = new Path2D()
    water.rect(bx0 - 2, by0 - 2, bx1 - bx0 + 4, by1 - by0 + 4)
    water.addPath(land)
    c.clip(water, 'evenodd')
    c.strokeStyle = '#3ef4ff14'
    c.lineWidth = px
    c.beginPath()
    for (let gx = Math.ceil(bx0 / 105) * 105; gx < bx1; gx += 105) {
      c.moveTo(gx, by0)
      c.lineTo(gx, by1)
    }
    for (let gy = Math.ceil(by0 / 105) * 105; gy < by1; gy += 105) {
      c.moveTo(bx0, gy)
      c.lineTo(bx1, gy)
    }
    c.stroke()
    c.restore()
    // The glow off the coast: wide faint strokes of the land outline, the land covers the inland half
    c.strokeStyle = '#3ef4ff0c'
    c.lineWidth = 140
    c.stroke(land)
    c.strokeStyle = '#3ef4ff10'
    c.lineWidth = 70
    c.stroke(land)
    c.fillStyle = ground
    c.fill(land)
  }
  c.strokeStyle = coastLine
  c.lineWidth = 1.3 * px
  c.stroke(land)
  for (const area of areaLooks) {
    const path = g.paths[area.key]
    const lit = area.section !== undefined && area.section === current
    c.fillStyle = area.fill
    c.fill(path)
    if (lit) {
      c.fillStyle = accent + '30'
      c.fill(path)
    }
    if (area.hatch) {
      c.save()
      c.clip(path)
      c.strokeStyle = lit ? accent + '80' : area.hatch
      c.lineWidth = px
      c.beginPath()
      for (let d = -1800; d < 2200; d += 12) {
        c.moveTo(d, 0)
        c.lineTo(d + 1740, 1740)
      }
      c.stroke()
      c.restore()
    }
    if (area.line) {
      c.strokeStyle = lit ? accent : area.line
      c.lineWidth = (lit ? 1.6 : 1) * px
      c.stroke(path)
    }
  }
  c.strokeStyle = '#7ed1e570'
  c.lineWidth = Math.max(1.2 * px, 4)
  c.stroke(g.paths.riverNorth)
  c.stroke(g.paths.riverToLake)
  // N◎VA: ring roads around the central ward
  c.strokeStyle = '#9fd8ff38'
  c.lineWidth = 1.2 * px
  for (const r of [40, 90, 150]) {
    c.beginPath()
    c.arc(novaCentre[0], novaCentre[1], r, 0, Math.PI * 2)
    c.stroke()
  }
  // 4. Side roads: the gate's link road (amber) and the hydrogen plant branch (teal), thin and faint
  c.lineWidth = 2 * px
  c.strokeStyle = amber + '90'
  c.stroke(g.spurs.gate)
  c.strokeStyle = teal + '90'
  c.stroke(g.spurs.plant)
  c.restore()

  // 5. The road (canvas units for line widths): ink under it all, the legend's colours, the driven part lit
  const roadLine = (from: number, to: number, color: string, width: number, dash: number[] = []) => {
    if (to <= from) return
    const a = spotAtArc(from, spot)
    c.beginPath()
    c.moveTo(sx(a.x), sy(a.y))
    for (let i = 1; i < g.arcs.length; i++) {
      if (g.arcs[i] <= from) continue
      if (g.arcs[i] >= to) break
      c.lineTo(sx(g.road[i * 2]), sy(g.road[i * 2 + 1]))
    }
    const b = spotAtArc(to, spot)
    c.lineTo(sx(b.x), sy(b.y))
    c.strokeStyle = color
    c.lineWidth = width
    c.setLineDash(dash)
    c.stroke()
    c.setLineDash([])
  }
  const legend = (from: number, to: number, alpha: string, width: number) => {
    let start = 0
    for (const kind of g.kinds) {
      roadLine(Math.max(from, start), Math.min(to, kind.end), kind.color + alpha, width, kind.dash ? [width * 1.6, width * 1.2] : [])
      start = kind.end
    }
  }
  const spot: MapSpot = { x: 0, y: 0, angle: 0 }
  roadLine(0, total, ink, 9)
  legend(0, total, '55', 4)
  if (reachedArc > 0) {
    c.save()
    c.shadowBlur = 6 * glow
    c.shadowColor = white
    legend(0, Math.min(total, reachedArc), '', 4.5)
    c.restore()
  }
  if (section) {
    c.save()
    c.globalAlpha *= 0.35 + 0.4 * pulse(t, 1.2)
    roadLine(sectionEdge(course, section.start), sectionEdge(course, section.end), accent, 9)
    c.restore()
  }
  // 6. Section boundaries: short ticks across the road
  for (let i = 1; i < course.sections.length; i++) {
    spotAtArc(sectionEdge(course, course.sections[i].start), spot)
    const nx = -Math.sin(spot.angle),
      ny = Math.cos(spot.angle)
    c.strokeStyle = '#01060e'
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(sx(spot.x) - nx * 6, sy(spot.y) - ny * 6)
    c.lineTo(sx(spot.x) + nx * 6, sy(spot.y) + ny * 6)
    c.stroke()
  }

  // 7. Marks: the tunnel, the DAK gates, the roadblocks
  if (marks) {
    for (const e of course.events ?? []) {
      if (e.kind !== 'fortress') continue
      roadLine(course.mapDistance(e.start) / metresPerUnit, course.mapDistance(e.end) / metresPerUnit, amber, 7, [1.5, 2.5])
      // Portal bars across the road at both ends
      for (const end of [e.start, e.end]) {
        routeSpot(course, end, spot)
        c.save()
        c.translate(sx(spot.x), sy(spot.y))
        c.rotate((-23 * Math.PI) / 180)
        const bw = Math.max(3, 10 * k),
          bh = Math.max(9, 28 * k)
        c.fillStyle = ink
        c.fillRect(-bw / 2 - 1, -bh / 2 - 1, bw + 2, bh + 2)
        c.fillStyle = amber
        c.fillRect(-bw / 2, -bh / 2, bw, bh)
        c.restore()
      }
    }
    const passed = state.next ?? -1
    ;(course.checkpoints ?? []).forEach((cp, i) => {
      routeSpot(course, cp.s, spot)
      const done = passed >= 0 ? i < passed : (state.reached ?? s ?? -1) >= cp.s
      const qx = sx(spot.x),
        qy = sy(spot.y)
      c.beginPath()
      c.moveTo(qx, qy - 5.5)
      c.lineTo(qx + 5.5, qy)
      c.lineTo(qx, qy + 5.5)
      c.lineTo(qx - 5.5, qy)
      c.closePath()
      c.fillStyle = done ? '#0e3a22' : green
      c.fill()
      c.strokeStyle = done ? green + '90' : '#01060e'
      c.lineWidth = 1.5
      c.stroke()
    })
    for (const e of course.events ?? []) {
      if (e.kind !== 'roadblock') continue
      routeSpot(course, e.end, spot)
      const qx = sx(spot.x),
        qy = sy(spot.y)
      const gone = (state.reached ?? s ?? -1) > e.end
      c.strokeStyle = ink
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(qx - 5, qy - 5)
      c.lineTo(qx + 5, qy + 5)
      c.moveTo(qx + 5, qy - 5)
      c.lineTo(qx - 5, qy + 5)
      c.stroke()
      c.strokeStyle = gone ? red + '70' : red
      c.lineWidth = 2.4
      c.stroke()
    }
  }

  // 8. Start bar, goal flag, place names, pursuers, the player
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
    const qx = sx(spot.x),
      qy = sy(spot.y)
    c.strokeStyle = white
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(qx, qy + 2)
    c.lineTo(qx, qy - 20)
    c.stroke()
    const fw = 14,
      fh = 9
    c.fillStyle = ink
    c.fillRect(qx, qy - 20, fw, fh)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        if ((i + j) % 2) continue
        c.fillStyle = white
        c.fillRect(qx + (i * fw) / 4, qy - 20 + (j * fh) / 2, fw / 4, fh / 2)
      }
  }

  if (labels !== 'none') {
    // Landmarks need room: the PC panel and the result screens (about 0.2 canvas units per map unit and up)
    const roomy = k >= 0.2 || view.w <= 900
    // Section names first (the lit one before the rest), then the other names where they do not hit one already placed
    const order = (place: Place) => (place.section === current ? 0 : place.section ? 1 : place.kind === 'landmark' ? 2 : place.kind === 'small' ? 3 : 4)
    taken.length = 0
    for (const place of [...places].sort((a, b) => order(a) - order(b))) {
      const lit = place.section !== undefined && place.section === current
      if (labels === 'current' && !lit) continue
      if (place.kind === 'minor' && !minor) continue
      if ((place.kind === 'landmark' || place.kind === 'small') && !roomy) continue
      const name = place.name ?? (place.section ? course.sections.find((sec) => sec.id === place.section)?.name : undefined)
      if (!name) continue
      const small = place.kind === 'small' || place.kind === 'minor'
      const fontSize = small ? size * 0.82 : lit ? size * 1.12 : size
      const color = lit ? accent : place.kind === 'minor' ? '#9fd8ff88' : small ? '#9fd8ffb0' : place.kind === 'landmark' ? '#ffd9a0' : label
      c.font = 'bold ' + fontSize + 'px ' + font
      const tw = c.measureText(name).width
      const pad = 4
      let plainLeft = 0,
        plainLy = 0
      if (!place.section) {
        // Off the box, or over a name already placed: leave it out (section names are kept in the box instead)
        const ax = sx(place.at[0]),
          ay = sy(place.at[1])
        if (ax < x || ax > x + w || ay < y || ay > y + h) continue
        const left = place.align === 'center' ? ax - tw / 2 : place.align === 'right' ? ax - tw : ax
        const ly = ay + (place.dy ?? 0) * fontSize
        if (left < x + pad || left + tw > x + w - pad || ly < y + fontSize * 0.7 || ly > y + h - fontSize * 0.7) continue
        if (!claim(left, ly - fontSize * 0.6, tw, fontSize * 1.2)) continue
        plainLeft = left
        plainLy = ly
      }
      c.save()
      c.textBaseline = 'middle'
      c.lineJoin = 'round'
      c.strokeStyle = ink
      c.lineWidth = Math.max(3, fontSize * 0.28)
      if (lit) {
        c.shadowColor = color
        c.shadowBlur = 10 * glow
      }
      c.fillStyle = color
      if (place.angle) {
        // A rotated name (the Midnight Road along its road): centred on its anchor, the anchor kept in the box
        const ax = Math.max(x + pad + fontSize, Math.min(x + w - pad - fontSize, sx(place.at[0]))),
          ay = Math.max(y + tw / 2, Math.min(y + h - tw / 2, sy(place.at[1])))
        const cos = Math.abs(Math.cos((place.angle * Math.PI) / 180)),
          sin = Math.abs(Math.sin((place.angle * Math.PI) / 180))
        const bw = tw * cos + fontSize * sin,
          bh = tw * sin + fontSize * cos
        claim(ax - bw / 2, ay - bh / 2, bw, bh, true)
        c.translate(ax, ay)
        c.rotate((place.angle * Math.PI) / 180)
        c.textAlign = 'center'
        c.strokeText(name, 0, 0)
        c.shadowBlur = lit ? 10 * glow : 0
        c.fillText(name, 0, 0)
      } else {
        let left = plainLeft,
          ly = plainLy
        if (place.section) {
          left = sx(place.at[0])
          if (place.align === 'center') left -= tw / 2
          else if (place.align === 'right') left -= tw
          left = Math.max(x + pad, Math.min(x + w - pad - tw, left))
          ly = Math.max(y + fontSize * 0.7, Math.min(y + h - fontSize * 0.7, sy(place.at[1]) + (place.dy ?? 0) * fontSize))
          claim(left, ly - fontSize * 0.6, tw, fontSize * 1.2, true)
        }
        c.textAlign = 'left'
        c.strokeText(name, left, ly)
        c.fillText(name, left, ly)
      }
      c.restore()
    }
  }

  if (state.chasers?.length) {
    const on = Math.floor(t * 3) % 2 === 0
    for (const cs of state.chasers) {
      spotAtArc(Math.max(0, (s !== undefined ? course.mapDistance(s) + (cs - s) : course.mapDistance(cs)) / metresPerUnit), spot)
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

  if (state.target !== undefined) {
    // Under the player's mark: a dot and two rings spreading from it
    routeSpot(course, state.target, spot)
    const qx = sx(spot.x),
      qy = sy(spot.y)
    c.save()
    const alpha = c.globalAlpha
    c.strokeStyle = accent
    c.lineWidth = 2
    for (const lag of [0, 0.5]) {
      const p = (t * 0.9 + lag) % 1
      c.globalAlpha = alpha * 0.9 * (1 - p)
      c.beginPath()
      c.arc(qx, qy, 5 + p * 18, 0, Math.PI * 2)
      c.stroke()
    }
    c.globalAlpha = alpha
    c.fillStyle = ink
    c.beginPath()
    c.arc(qx, qy, 5.5, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = accent
    c.shadowColor = accent
    c.shadowBlur = (6 + 6 * pulse(t, 1.8)) * glow
    c.beginPath()
    c.arc(qx, qy, 3.6, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }

  if (s !== undefined || state.d !== undefined) {
    if (state.d !== undefined) spotAtArc(state.d / metresPerUnit, spot)
    else routeSpot(course, s as number, spot)
    const qx = sx(spot.x),
      qy = sy(spot.y)
    const p = (t * 1.1) % 1
    c.strokeStyle = `rgba(243, 251, 255, ${0.7 * (1 - p)})`
    c.lineWidth = 2
    c.beginPath()
    c.arc(qx, qy, 6 + p * 14, 0, Math.PI * 2)
    c.stroke()
    c.save()
    c.translate(qx, qy)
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
