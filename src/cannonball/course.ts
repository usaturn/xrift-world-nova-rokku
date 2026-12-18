// The Cannonball route: Kisara Tatara (NE) down the coast to Tateyama port (SW).
// The centerline is integrated from a heading profile, so `s` is exact arc length and every
// curve radius is known in advance. Course-local axes: +X east, +Z south (north is up on the map),
// so the sea lies on the right while heading south-west.
import { Color } from 'three'
import type { Checkpoint, Course, CourseEvent, Look, RoadFrame, Section } from './types'

export const length = 12300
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
  { id: 'kisara', name: '木更タタラ街', caption: 'KISARA TATARA', start: 0, end: 1400, rank: 'red', look: look('#07040f', '#2a1240', 0.0045, '#ff3fb4') },
  { id: 'midnight', name: 'ミッドナイトロード', caption: 'MIDNIGHT ROAD', start: 1400, end: 5400, rank: 'yellow', look: look('#03050c', '#0b1224', 0.0036, '#3ef4ff') },
  { id: 'gate', name: '公国正門', caption: 'FESSLAR GATE', start: 5400, end: 7000, rank: 'green', look: look('#0a0806', '#2a2214', 0.0042, '#ffc24a') },
  { id: 'temple', name: 'テンプル・フロート', caption: 'TEMPLE FLOAT', start: 7000, end: 8800, rank: 'yellow', look: look('#020d10', '#0c2a2e', 0.0034, '#3fffd0') },
  { id: 'base', name: '日本軍館山基地', caption: 'TATEYAMA BASE', start: 8800, end: 10500, rank: 'white', look: look('#080b0d', '#1c2629', 0.0046, '#e8f4ff') },
  { id: 'port', name: '館山港', caption: 'TATEYAMA PORT', start: 10500, end: length, rank: 'white', look: look('#100803', '#2e1a08', 0.005, '#ff9a2e') },
]

/** DAK gates (2.11 of the design): position and seconds added */
export const checkpoints: Checkpoint[] = [
  { s: 1400, bonus: 42 },
  { s: 3300, bonus: 44 },
  { s: 5400, bonus: 34 },
  { s: 7000, bonus: 36 },
  { s: 8800, bonus: 30 },
  { s: 10500, bonus: 27 },
]

/** Scripted stretches (2.15 of the design), sorted by start */
export const events: CourseEvent[] = [
  { kind: 'tutorial', start: 0, end: 1400 },
  { kind: 'bikes', start: 2200, end: 2800 },
  { kind: 'fortress', start: 3650, end: 4150 },
  // 新星狂走會 rolls across the road after the tunnel (it replaced the first LIMITS pack)
  { kind: 'shinsei', start: 4400, end: 5300 },
  { kind: 'convoy', start: 5500, end: 6900 },
  { kind: 'searchlight', start: 5900, end: 6500 },
  { kind: 'roadblock', start: 6000, end: 6700 },
  { kind: 'rival', start: 7100, end: 8700 },
  { kind: 'limits', start: 7150, end: 8700 },
  { kind: 'searchlight', start: 9300, end: 9900 },
  { kind: 'roadblock', start: 9400, end: 10100 },
  { kind: 'goldTruck', start: 11000, end: 11900 },
]

function km(d: number) {
  return d >= 1000 ? `${Math.round(d / 1000)}km` : `${Math.max(100, Math.round(d / 100) * 100)}m`
}
/** Overhead guide boards and what they say (one atlas tile each) */
export const guideSigns: { at: number; rows: [string, string][] }[] = [
  { at: 260, rows: [['公国正門', km(5400 - 260)], ['館山港', km(length - 260)]] },
  { at: 2300, rows: [['テンプル・フロート', km(7000 - 2300)], ['館山港', km(length - 2300)]] },
  { at: 3150, rows: [['潮騒トンネル', km(3650 - 3150)], ['館山港', km(length - 3150)]] },
  { at: 4700, rows: [['公国正門', km(5400 - 4700)], ['館山港', km(length - 4700)]] },
  { at: 6500, rows: [['テンプル・フロート', km(7000 - 6500)], ['館山港', km(length - 6500)]] },
  { at: 8500, rows: [['日本軍館山基地', km(8800 - 8500)], ['館山港', km(length - 8500)]] },
  { at: 9900, rows: [['館山港', km(length - 9900)]] },
  { at: 11650, rows: [['館山港 ゴール', km(length - 11650)]] },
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

/** Landmarks along s, shared by the scenery */
export const marks = {
  elevated: [150, 1300] as const,
  tunnel: [3650, 4150] as const,
  bridge: [7400, 8400] as const,
  pylon: 7900,
  gate: 6200,
  float: [7350, 8750] as const,
  base: [8900, 10400] as const,
  checkpoints: checkpoints.map((c) => c.s),
}

// [s, yaw in degrees]. yaw 152 heads SSW, 135 SW, 112 WSW; + turns left, - turns right.
const heading: [number, number][] = [
  [-PRE, 152],
  [600, 152],
  [1000, 146],
  [1400, 146],
  [1800, 133],
  [2200, 150],
  [2500, 150],
  [2850, 120],
  [3300, 140],
  [3650, 140],
  [4150, 150],
  [4500, 130],
  [4900, 150],
  [5400, 145],
  [5800, 138],
  [6200, 138],
  [6600, 155],
  [7000, 152],
  [7400, 145],
  [8400, 145],
  [8800, 140],
  [9200, 152],
  [9750, 118],
  [10200, 118],
  [10500, 110],
  [10900, 126],
  [11400, 104],
  [11800, 92],
  [length + POST, 92],
]

// [s, road height in m]. Gentle rolls along the coast, a long bridge over the Temple Float inlet.
const height: [number, number][] = [
  [-PRE, 0],
  [1400, 0],
  [1750, 3],
  [2150, 7],
  [2550, 4],
  [2950, 9],
  [3350, 5],
  [3650, 6],
  [4150, 4],
  [4600, 10],
  [5000, 5],
  [5400, 4],
  [5800, 3],
  [6700, 3],
  [7050, 4],
  [7400, 6],
  [7900, 21],
  [8400, 6],
  [8800, 3],
  [9200, 2],
  [10500, 1.5],
  [length + POST, 1.5],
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
const outline: [number, number][] = Array.from({ length: 124 }, (_, i) => {
  sample((i * length) / 123, scratch)
  return [scratch.x, scratch.z]
})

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
    if (i + 1 < sections.length && s > here.end - 150) {
      other = sections[i + 1]
      t = (s - (here.end - 150)) / 300
    } else if (i > 0 && s < here.start + 150) {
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
}
