// The Cannonball route: Kisara Tatara (NE) → Boso-Minami International Airport (SW).
// The centerline is integrated from a heading profile, so `s` is exact arc length and every
// curve radius is known in advance. Course-local axes: +X east, +Z south (north is up on the map).
// The route follows the wide-area map (routeGeo.ts): the city link road, the Midnight Road along the lake and the
// river, the Boso trunk road (entered at the branch before the Fesslar main gate), Temple Float, the Tateyama undersea
// tunnel under the harbour inlet, the army base and the hydrogen plant branch, then the airport. The course is driven
// at real size, 17.1 km, while the drawn road is about 106 km on the map's scale: five cuts between stretches (cutPlan)
// join up what the course leaves out, so the told distance (mapDistance) jumps there and ends on the map's length.
import { Color } from 'three'
import { metresPerUnit, roadArcs } from './routeGeo'
import type { Checkpoint, Course, CourseEvent, Cut, GuideSign, Look, RoadFrame, Section, SectionId, SpurPoint } from './types'

// Measure the harbour and the rest of the course from the west portal, so the tunnel can grow independently.
const tunnelIn = 9870,
  tunnelApproach = tunnelIn - 620,
  tunnelOut = tunnelIn + 1240,
  baseStart = tunnelOut + 1590,
  baseFrom = baseStart + 150,
  baseTo = baseFrom + 1000
export const length = baseStart + 4400
const airportStart = length - 1050

/** Sampled before the start and after the goal so the garage and the run-out have road under them */
export const PRE = 320,
  POST = 560
const STEP = 2

/** Course-local water level (m) */
export const SEA = -3

/** Lateral layout (m, + = right). Japan keeps left, so the oncoming carriageway is on the right. */
export const lanes = 4,
  laneWidth = 3.6
export const road = {
  /** Paved edge and guardrail, left */
  left: -9.6,
  leftRail: -9.2,
  /** Centre of the median barrier */
  median: 8.7,
  /** Oncoming lanes span */
  far: [10.2, 24.6] as const,
  rightRail: 26.2,
  right: 26.6,
}

const look = (background: string, fog: string, density: number, accent: string): Look => ({ background, fog, density, accent })
export const sections: Section[] = [
  { id: 'kisara', name: '木更タタラ街', caption: 'KISARA TATARA', start: 0, end: 1666, rank: 'red', look: look('#07040f', '#2a1240', 0.0045, '#ff3fb4') },
  { id: 'midnight', name: 'ミッドナイトロード', caption: 'MIDNIGHT ROAD', start: 1666, end: 5282, rank: 'yellow', look: look('#03050c', '#0b1224', 0.0036, '#3ef4ff') },
  { id: 'trunk', name: '房総幹線道 JCT', caption: 'BOSO TRUNK JCT', start: 5282, end: 6050, rank: 'green', look: look('#0a0806', '#2a2214', 0.0042, '#ffc24a') },
  { id: 'temple', name: 'テンプル・フロート', caption: 'TEMPLE FLOAT', start: 6050, end: tunnelApproach, rank: 'yellow', look: look('#020d10', '#0c2a2e', 0.0034, '#3fffd0') },
  { id: 'undersea', name: '海底トンネル・館山港', caption: 'TATEYAMA TUNNEL & PORT', start: tunnelApproach, end: baseStart, rank: 'yellow', look: look('#020610', '#0a1a2c', 0.0036, '#4f9dff') },
  { id: 'base', name: '館山基地・水素プラント', caption: 'TATEYAMA BASE', start: baseStart, end: airportStart, rank: 'white', look: look('#080b0d', '#1c2629', 0.0046, '#e8f4ff') },
  { id: 'airport', name: '房総南国際空港', caption: 'BOSO-MINAMI AIRPORT', start: airportStart, end: length, rank: 'white', look: look('#060a12', '#1c2436', 0.004, '#5dff7a') },
]

/** Ghost Gates: position and seconds added. Kept 316 m or more off the section starts, none inside the tunnel */
export const checkpoints: Checkpoint[] = [
  { s: 1350, bonus: 42 },
  { s: 3300, bonus: 38 },
  { s: 4950, bonus: 41 },
  // Allow for slowdowns in traffic: about 48 m/s to the next gate or the finish.
  { s: 7100, bonus: 38 },
  { s: 8900, bonus: 60 },
  { s: tunnelOut + 640, bonus: 27 },
  { s: baseStart + 350, bonus: 31 },
  { s: baseTo + 700, bonus: 24 },
  { s: airportStart - 350, bonus: 30 },
]

/** Scripted stretches, sorted by start */
export const events: CourseEvent[] = [
  { kind: 'tutorial', start: 0, end: 1666 },
  { kind: 'bikes', start: 2400, end: 3000 },
  // 新星狂走會 rolls across the Midnight Road (it replaced the first LIMITS pack)
  { kind: 'shinsei', start: 3700, end: 4600 },
  // The principality watches its wall; ends before the gate branch climbs off the road
  { kind: 'searchlight', start: 4650, end: 5100 },
  // Black Hound (traffic police) checkpoint just past the branch: announced at 5300, barricade at 5900
  { kind: 'roadblock', start: 5300, end: 5900 },
  { kind: 'convoy', start: 6400, end: 7300 },
  { kind: 'limits', start: 7450, end: 8300 },
  // The Tateyama undersea tunnel: no signal from portal to portal (= marks.undersea)
  { kind: 'fortress', start: tunnelIn, end: tunnelOut },
  { kind: 'searchlight', start: baseFrom + 300, end: baseTo - 100 },
  // N◎VA army's checkpoint; the barricade is at the south end of the base (marks.base[1])
  { kind: 'roadblock', start: baseTo - 650, end: baseTo },
  { kind: 'goldTruck', start: airportStart + 50, end: length - 300 },
  { kind: 'searchlight', start: airportStart + 250, end: length - 350 },
]

/** The gate branch: a link road that leaves the leftmost lane, climbs over the road and lands on the right */
const junction = 5282,
  plantJunction = airportStart - 256
/** [s, x, up] relative to a branch at s = j (x = road.left at the start; see road.ts spur()) */
const link = (j: number): SpurPoint[] => [
  [j - 160, road.left, 0],
  [j - 100, -14, 0.5],
  [j - 40, -17, 3],
  [j + 20, -12, 6.5],
  [j + 60, 4, 8.5],
  [j + 90, 22, 8.5],
  [j + 110, 40, 6],
  [j + 125, 62, 2],
]

/** Landmarks along s, shared by the scenery, the rules and the HUD. Scenery places things relative to these */
export const marks = {
  /** Kisara's elevated expressway over the road */
  elevated: [150, 1300] as const,
  /** End of the city link road (= kisara.end, the start of the Midnight Road) */
  cityEnd: 1666,
  /** The Fesslar main gate (gate.glb), right of the road; its front faces the road */
  gate: { s: 5214, x: 215 },
  /** The branch for the gate: the start of the Boso trunk road (= trunk.start). The HUD pins it here */
  junction,
  /**
   * The link road to the gate. Things measured "before the branch" (guide boards, the junction diagram gantry,
   * the gore, tankers changing lanes) count from its first point, gateSpur[0][0]. The access road from its end to
   * the plaza before the gate (gateAccess) is the scenery's
   */
  gateSpur: [...link(junction), [junction + 130, 80, 0]] as SpurPoint[],
  /** Temple Float (float.glb), offshore right of the road */
  temple: { s: 6323, x: 200 },
  /** East and west portals of the Tateyama undersea tunnel (= the fortress event) */
  undersea: [tunnelIn, tunnelOut] as const,
  /** Ventilation tower over the bay (right of the road) */
  ventTower: { s: tunnelIn + 150, x: 70 },
  /** Lighthouse on the outer harbour breakwater (left of the road) */
  lighthouse: { s: tunnelIn + 230, x: -90 },
  /** Tateyama harbour quay (right of the road: cranes and ships) */
  port: [tunnelOut - 110, baseFrom] as const,
  /** Fence of the Tateyama base (right of the road) and its gate on a short access road */
  base: [baseFrom, baseTo] as const,
  baseGate: baseFrom + 600,
  /** The hydrogen plant branch (the HUD pins it here) and its link road, ending at the plant gate */
  plantJunction,
  plantSpur: [...link(plantJunction), [plantJunction + 140, 90, 0], [plantJunction + 200, 160, 0], [plantJunction + 260, 260, 0]] as SpurPoint[],
  /**
   * The airport, the only entry for its layout: the s where landing aircraft cross over the road, the runway's angle
   * (degrees, turning left from the road's forward direction) and the terminal that closes the run-out
   */
  airport: { approach: length - 150, runwayAngle: 112, terminal: length + 470 },
  /** The army garrison by the airfield (left of the road) */
  garrison: [airportStart + 200, length - 350] as const,
  checkpoints: checkpoints.map((c) => c.s),
}

function sectionStart(id: SectionId): number {
  const section = sections.find((x) => x.id === id)
  if (!section) throw new Error(`course: no section ${id}`)
  return section.start
}

const { pinArc } = roadArcs()
const onMap = (key: keyof typeof pinArc) => pinArc[key] * metresPerUnit
/** Course distances pinned to the map (told distance, m), in order. The told distance passes through each */
const anchors: [number, number][] = [
  [0, onMap('start')],
  [marks.junction, onMap('junction')],
  [marks.temple.s, onMap('temple')],
  [marks.undersea[0], onMap('tunnelIn')],
  [marks.undersea[1], onMap('tunnelOut')],
  [marks.plantJunction, onMap('plant')],
  [length, onMap('goal')],
]
/** Where the told distance jumps (course m) and what the caption counts down to. At most one between two anchors */
const cutPlan = [
  { s: marks.cityEnd, place: '公国正門', en: 'FESSLER MAIN GATE', at: marks.gate.s },
  { s: sectionStart('temple'), place: 'テンプル・フロート', en: 'TEMPLE FLOAT', at: marks.temple.s },
  { s: sectionStart('undersea'), place: '館山海底トンネル', en: 'TATEYAMA UNDERSEA', at: marks.undersea[0] },
  // Inside the base section: past the barricade (marks.base[1]) and the radio about it, on to the plant
  { s: marks.base[1] + 110, place: '水素プラント', en: 'HYDROGEN PLANT', at: marks.plantJunction },
  { s: sectionStart('airport'), place: '房総南国際空港', en: 'BOSO-MINAMI AIRPORT', at: length },
]

/**
 * Course distance → told distance (m, the map's scale). Between two anchors: 1:1 up to the cut, then 1:1 again
 * ending on the next anchor. Without a cut (the undersea tunnel only) it runs at the map's pace.
 */
export function mapDistance(s: number): number {
  const at = Math.min(Math.max(s, 0), length)
  let i = 1
  while (i < anchors.length - 1 && at > anchors[i][0]) i++
  const [a0, d0] = anchors[i - 1],
    [a1, d1] = anchors[i]
  const cut = cutPlan.find((c) => c.s > a0 && c.s < a1)
  if (!cut) return d0 + ((d1 - d0) * (at - a0)) / (a1 - a0)
  return at < cut.s ? d0 + (at - a0) : d1 - (a1 - at)
}
/** Told distance of the goal: the whole drawn road */
export const mapLength = mapDistance(length)
/** The cuts with the told distance just before and just after each */
export const cuts: Cut[] = cutPlan.map((c) => ({ ...c, from: mapDistance(c.s - 0.001), to: mapDistance(c.s) }))

function km(d: number) {
  return d >= 1000 ? `${Math.round(d / 1000)}km` : `${Math.max(100, Math.round(d / 100) * 100)}m`
}
const told = mapDistance
const gateExit = marks.gateSpur[0][0],
  plantExit = marks.plantSpur[0][0],
  goalSign = length - 650
function plantSign(at: number): GuideSign {
  return { at, rows: [['水素プラント', km(told(plantExit) - told(at))], ['房総南国際空港', km(mapLength - told(at))]] }
}
/** Overhead guide boards and what they say (one atlas tile each). Branch distances count from the link road */
export const guideSigns: GuideSign[] = [
  { at: 260, rows: [['公国正門', km(told(gateExit) - told(260))], ['房総南国際空港', km(mapLength - told(260))]] },
  { at: 2700, rows: [['テンプル・フロート', km(told(marks.temple.s) - told(2700))], ['房総南国際空港', km(mapLength - told(2700))]] },
  { at: gateExit - 230, rows: [['公国正門', km(told(gateExit) - told(gateExit - 230))], ['房総南国際空港', km(mapLength - told(gateExit - 230))]], exit: 'left' },
  { at: 6600, rows: [['館山海底トンネル', km(told(marks.undersea[0]) - told(6600))], ['房総南国際空港', km(mapLength - told(6600))]] },
  { at: 9600, rows: [['館山海底トンネル', km(told(tunnelIn) - told(9600))], ['房総南国際空港', km(mapLength - told(9600))]] },
  plantSign(baseStart - 450),
  plantSign(baseTo + 400),
  { ...plantSign(plantExit - 170), exit: 'left' },
  { at: goalSign, rows: [['空港 ゴール', km(mapLength - told(goalSign))]] },
]
/** Where the median lamps must leave room for gantries */
export const gantries = [40, ...guideSigns.map((g) => g.at), ...events.filter((e) => e.kind === 'roadblock').map((e) => e.end)]

/** Searchlight towers stand at start + 75 + 150k on the left verge; the lamp head is `up` above the road */
export const searchlightTower = { x: -12.5, up: 16 }
export function searchlightTowers() {
  const list: number[] = []
  for (const e of events) if (e.kind === 'searchlight') for (let s = e.start + 75; s < e.end; s += 150) list.push(s)
  return list
}

/** The hideout: a warehouse over our lanes before the start. The car waits at `garage`, the shutter is at `front`. */
export const hideout = { back: -50, front: -10, left: -10.8, right: 7.2, height: 7, terminal: { s: -42, x: -8.2 } }

// [s, yaw in degrees]. 90 heads W, 135 SW, 180 S; + turns left, - turns right.
// Odd values (90.5, 138, 176, 181) cancel the drift of the integration against the map: keep them as they are.
const heading: [number, number][] = [
  [-PRE, 135], // the hideout and the first stretch of the city link road (SW)
  [300, 138],
  [650, 90], // round the city corner to the west, under the elevated road
  [1950, 90.5],
  [2500, 156], // onto the Midnight Road, SSW along the river
  [3000, 157.5],
  [3550, 153],
  [4100, 153],
  [4650, 143.5],
  [5250, 144],
  [5450, 139], // the gate branch (5282): on along the Boso trunk road
  [6000, 139.5],
  [6550, 153], // past Temple Float
  [7400, 111],
  [8340, 127], // follow the headland before turning back towards the bay
  [9400, 113.5],
  [tunnelOut, 113.5], // straight through the sea surface cutout
  [baseStart - 900, 128],
  [baseStart - 300, 118],
  [baseStart + 400, 131],
  [baseStart + 700, 141],
  [baseTo, 181], // south past the base
  [baseTo + 850, 158], // round the inlet towards the plant
  [airportStart - 250, 176],
  [airportStart + 100, 148],
  [length - 250, 145.5],
  [length + POST, 144], // the airport, then the run-out to the terminal
]

// [s, road height in m]. The undersea tunnel dips from -0.92 m at the portals to -11.5 m (grades about 5%).
const height: [number, number][] = [
  [-PRE, 0],
  [1666, 0],
  [2100, 4],
  [2600, 8],
  [3100, 4],
  [3600, 9],
  [4200, 5],
  [4700, 7],
  [5282, 4],
  [5800, 3],
  [6700, 3],
  [7400, 6],
  [8350, 10],
  [9400, 4],
  [tunnelIn - 120, 2],
  [tunnelIn + 280, -11.5],
  [tunnelOut - 280, -11.5],
  [tunnelOut + 120, 2],
  [baseStart + 300, 2],
  [baseStart + 900, 3.5],
  [baseTo + 850, 8],
  [airportStart - 250, 3],
  [airportStart + 250, 2],
  [length + POST, 2],
]

function ease(keys: [number, number][], s: number) {
  if (s <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [s1, v1] = keys[i]
    if (s > s1) continue
    const [s0, v0] = keys[i - 1]
    const t = (s - s0) / (s1 - s0)
    return v0 + (v1 - v0) * t * t * (3 - 2 * t)
  }
  return keys[keys.length - 1][1]
}

const count = Math.round((PRE + length + POST) / STEP) + 1
const X = new Float32Array(count),
  Y = new Float32Array(count),
  Z = new Float32Array(count),
  YAW = new Float32Array(count)
{
  const sub = 4
  let x = 0,
    z = 0
  for (let i = 0; i < count; i++) {
    const s = -PRE + i * STEP
    const yaw = (ease(heading, s) * Math.PI) / 180
    X[i] = x
    Z[i] = z
    Y[i] = ease(height, s)
    YAW[i] = yaw
    for (let k = 0; k < sub; k++) {
      const a = (ease(heading, s + ((k + 0.5) * STEP) / sub) * Math.PI) / 180
      x -= (Math.sin(a) * STEP) / sub
      z -= (Math.cos(a) * STEP) / sub
    }
  }
  // Put the start (s = 0) at the course-local origin
  const o = PRE / STEP
  const ox = X[o],
    oz = Z[o]
  for (let i = 0; i < count; i++) {
    X[i] -= ox
    Z[i] -= oz
  }
}

/** Like course.frame, but not clamped to the race: valid from -PRE to length + POST */
export function sample(s: number, out: RoadFrame) {
  const u = Math.min(Math.max((s + PRE) / STEP, 0), count - 1.0001)
  const i = Math.floor(u),
    f = u - i
  out.x = X[i] + (X[i + 1] - X[i]) * f
  out.y = Y[i] + (Y[i + 1] - Y[i]) * f
  out.z = Z[i] + (Z[i + 1] - Z[i]) * f
  out.yaw = YAW[i] + (YAW[i + 1] - YAW[i]) * f
  return out
}

const scratch: RoadFrame = { x: 0, y: 0, z: 0, yaw: 0 }
const outlineSteps = Math.ceil(length / 100)
const outline: [number, number][] = Array.from({ length: outlineSteps + 1 }, (_, i) => {
  sample((i * length) / outlineSteps, scratch)
  return [scratch.x, scratch.z]
})

/** Section borders that a cut sits on (lookAt switches the sky there instead of blending over ±150 m) */
const cutEdges = new Set(cuts.map((c) => c.s).filter((s) => sections.some((section) => section.start === s)))

const mixA = new Color(),
  mixB = new Color()
const blend = (a: string, b: string, t: number) => '#' + mixA.set(a).lerp(mixB.set(b), t).getHexString()

export const course: Course = {
  length,
  pre: PRE,
  post: POST,
  lanes,
  laneWidth,
  edge: (lanes / 2) * laneWidth - 0.9,
  sections,
  frame(s: number, out: RoadFrame) {
    return sample(Math.min(Math.max(s, 0), length), out)
  },
  sample,
  sectionAt(s: number) {
    return sections.find((section) => s < section.end) ?? sections[sections.length - 1]
  },
  laneX: (i: number) => (i - (lanes - 1) / 2) * laneWidth,
  outline,
  atmosphere: { background: '#07040f', fog: '#2a1240', density: 0.0045 },
  checkpoints,
  startClock: 40,
  events,
  garage: { s: -30, x: -1.8 },
  lookAt(s: number, out: Look) {
    const found = sections.findIndex((section) => s < section.end)
    const i = found < 0 ? sections.length - 1 : found
    const here = sections[i]
    let other = here,
      t = 0
    // A border with a cut switches there, behind the veil, so the sky after it looks like somewhere else
    if (i + 1 < sections.length && s > here.end - 150 && !cutEdges.has(here.end)) {
      other = sections[i + 1]
      t = (s - (here.end - 150)) / 300
    } else if (i > 0 && s < here.start + 150 && !cutEdges.has(here.start)) {
      other = sections[i - 1]
      t = (here.start + 150 - s) / 300
    }
    const a = here.look,
      b = other.look
    out.background = blend(a.background, b.background, t)
    out.fog = blend(a.fog, b.fog, t)
    out.density = a.density + (b.density - a.density) * t
    out.accent = t < 0.5 ? a.accent : b.accent
    return out
  },
  mapDistance,
  mapLength,
  cuts,
}

/**
 * Failures tsc cannot see (development only): a section that does not follow on, Ghost Gates out of order, a second tunnel
 * (the map and the music pin one), LIMITS too close to 新星狂走會, guide boards out of order, a told distance that goes
 * back or misses the map's length, a cut misplaced. Shows as "Assertion failed" in the dev server console.
 */
function checkCourse() {
  const say = (ok: boolean, what: string) => console.assert(ok, `course: ${what}`)
  sections.forEach((x, i) => say(x.start === (i ? sections[i - 1].end : 0) && x.end > x.start, `${x.id} does not follow on`))
  say(sections[sections.length - 1].end === length, 'the last section does not end at the goal')
  const tunnels = events.filter((e) => e.kind === 'fortress')
  say(tunnels.length === 1 && tunnels[0].start === marks.undersea[0] && tunnels[0].end === marks.undersea[1], 'the tunnel event must match marks.undersea')
  checkpoints.forEach((c, i) => say(c.s > (i ? checkpoints[i - 1].s : 0) && c.s < length, `Ghost Gate ${i + 1} is out of order`))
  events.forEach((e, i) => say(!i || e.start >= events[i - 1].start, `event ${e.kind} at ${e.start} is out of order`))
  guideSigns.forEach((g, i) => say(!i || g.at > guideSigns[i - 1].at, `guide board at ${g.at} is out of order`))
  const crew = events.find((e) => e.kind === 'shinsei'),
    gang = events.find((e) => e.kind === 'limits')
  if (crew && gang) say(gang.start >= crew.end + 1500 || crew.start >= gang.end + 1500, 'LIMITS and 新星狂走會 are too close')
  say(sections.find((x) => x.id === 'trunk')?.start === marks.junction, 'the trunk road starts at the gate branch')
  // The HUD pins these on the map in this order
  const pins = [0, marks.cityEnd, marks.junction, marks.temple.s, marks.undersea[0], marks.undersea[1], marks.plantJunction, marks.airport.approach, length]
  pins.forEach((p, i) => say(!i || p > pins[i - 1], `map pin ${i} (${p}) is out of order`))
  say(marks.gateSpur[0][0] < marks.junction && marks.plantSpur[0][0] < marks.plantJunction, 'a link road must leave before its branch')
  // The told distance (mapDistance) never goes back and ends on the whole drawn road
  let back = -1
  for (let s = 100; s <= length && back < 0; s += 100) if (!(mapDistance(s) >= mapDistance(s - 100))) back = s
  say(back < 0, `the told distance goes back (or is not a number) between ${back - 100} and ${back}`)
  const { arcs } = roadArcs()
  say(Math.abs(mapLength - arcs[arcs.length - 1] * metresPerUnit) < 0.01, `the told distance ends at ${mapLength}, not on the whole drawn road`)
  // At most one cut between two anchors, and only the undersea tunnel goes without one (stretched at the map's pace)
  let placed = 0
  for (let i = 1; i < anchors.length; i++) {
    const a0 = anchors[i - 1][0],
      a1 = anchors[i][0]
    const n = cuts.filter((c) => c.s > a0 && c.s < a1).length
    const tunnel = a0 === marks.undersea[0] && a1 === marks.undersea[1]
    placed += n
    say(a1 > a0 && n <= 1 && (n === 1 || tunnel), `anchors ${a0}–${a1}: ${n} cuts (one, or none over the tunnel only)`)
  }
  say(placed === cuts.length, 'a cut must lie strictly between two anchors')
  cuts.forEach((c, i) => say(c.to >= c.from && (!i || c.s > cuts[i - 1].s), `cut ${i + 1} at ${c.s} goes back or is out of order`))
  // The cut's first 100 m show no guide board: the board's distance would be told before the jump
  for (const c of cuts) say(!guideSigns.some((g) => g.at >= c.s && g.at < c.s + 100), `a guide board lies within 100 m after the cut at ${c.s}`)
  // A checkpoint's announcement counts real metres to its barricade ("検問 600m"): no cut in between
  for (const e of events)
    if (e.kind === 'roadblock') say(!cuts.some((c) => c.s >= e.start && c.s <= e.end), `a cut lies inside the checkpoint ${e.start}–${e.end}`)
}
if (import.meta.env?.DEV) checkCourse()
