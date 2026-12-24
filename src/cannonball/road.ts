// Geometry builder for the course. Everything static is merged per material and per CHUNK metres of s,
// so each chunk is one draw call per material and can be culled as a whole.
import { BufferGeometry, Color } from 'three'
import { Batch, random, type XYZ } from '../build'
import { PRE, POST, SEA, gantries, hideout, length, marks, road, sample, sections } from './course'
import { forkS, rejoinS } from './fesslerLinks'
import type { RoadFrame, SectionId, SpurPoint } from './types'
import type { UV } from './signArt'

/** Materials. 'holo', 'ar' and 'arSign' are AR: they fade with arLayer (gone in the tunnel without signal) */
export const kinds = ['solid', 'paint', 'glow', 'halo', 'sign', 'holo', 'blink', 'ar', 'arSign'] as const
export type Kind = (typeof kinds)[number]
export const CHUNK = 400
type Parts = Record<Kind, Batch>

const tint = new Color()
function color(c: string | Color) {
  return typeof c === 'string' ? tint.set(c) : c
}

/** GLB landmarks in public/cannonball/props/ (see Props.tsx) */
export const propIds = [
  'crane',
  'crane-b',
  'gate',
  'float',
  'holo',
  'radar',
  'toll',
  'palm',
  'palm-curved',
  'palm-young',
  'shop',
  'yatai',
  'billboard',
  'billboard-b',
  'ship',
  'lighthouse',
  'factory',
  'pole',
  'apc',
  // Phase 8 (Meshy). Place one with b.prop only once its file is listed in the meshy report: a missing file is a 404
  'portal',
  'vent',
  'h2-tank',
  'h2-tower',
  'h2-flare',
  'basegate',
  'terminal',
  'atc',
  'hangar',
  'jet',
  'jet-b',
  'cargo',
  'jeep',
  'tug',
  'vtol',
] as const
export type PropId = (typeof propIds)[number]
/** One placed GLB: course-local position of its origin, yaw (three.js rotation.y) and scale */
export type Placed = { id: PropId; s: number; at: XYZ; yaw: number; scale: number }

export class Builder {
  readonly chunks: Parts[]
  readonly props: Placed[] = []
  private used = new Set<string>()
  private f: RoadFrame = { x: 0, y: 0, z: 0, yaw: 0 }
  readonly rand = random(9127)
  constructor() {
    const n = Math.ceil((PRE + length + POST) / CHUNK)
    this.chunks = Array.from({ length: n }, () => Object.fromEntries(kinds.map((k) => [k, new Batch()])) as Parts)
  }
  /** Batch of `kind` for things anchored at s */
  at(kind: Kind, s: number) {
    const i = Math.min(Math.max(Math.floor((s + PRE) / CHUNK), 0), this.chunks.length - 1)
    this.used.add(i + kind)
    return this.chunks[i][kind]
  }
  yaw(s: number) {
    return sample(s, this.f).yaw
  }
  y(s: number) {
    return sample(s, this.f).y
  }
  /** Course-local point at distance s, lateral x (+ right), `up` above the road surface */
  p(s: number, x: number, up: number): XYZ {
    const f = sample(s, this.f)
    return [f.x + Math.cos(f.yaw) * x, f.y + up, f.z - Math.sin(f.yaw) * x]
  }
  /** Same, with an absolute height */
  pa(s: number, x: number, y: number): XYZ {
    const f = sample(s, this.f)
    return [f.x + Math.cos(f.yaw) * x, y, f.z - Math.sin(f.yaw) * x]
  }
  quad(kind: Kind, s: number, a: XYZ, b: XYZ, c: XYZ, d: XYZ, col: string | Color, uv?: UV) {
    this.at(kind, s).quad(a, b, c, d, color(col), uv)
  }
  /** Surface between lateral x0 and x1 along [s0, s1]; heights are above the road. x0 == x1 makes a wall. */
  strip(kind: Kind, s0: number, s1: number, x0: number, up0: number, x1: number, up1: number, col: string, step = 8) {
    const c = new Color(col)
    for (let s = s0; s < s1 - 0.01; s += step) {
      const e = Math.min(s + step, s1)
      this.quad(kind, s, this.p(s, x0, up0), this.p(s, x1, up1), this.p(e, x1, up1), this.p(e, x0, up0), c)
    }
  }
  /** Vertical face along the road at lateral x, from up0 to up1, facing sideways */
  wall(kind: Kind, s0: number, s1: number, x: number, up0: number, up1: number, col: string, step = 8) {
    const c = new Color(col)
    for (let s = s0; s < s1 - 0.01; s += step) {
      const e = Math.min(s + step, s1)
      this.quad(kind, s, this.p(s, x, up0), this.p(e, x, up0), this.p(e, x, up1), this.p(s, x, up1), c)
    }
  }
  /** Box resting at `up` above the road: w across the road, d along it, turned by `turn` from the road */
  box(kind: Kind, s: number, x: number, up: number, w: number, h: number, d: number, col: string, turn = 0) {
    const [px, py, pz] = this.p(s, x, up + h / 2)
    this.at(kind, s).box(px, py, pz, w, h, d, col, this.yaw(s) + turn)
  }
  /** Box resting at an absolute height */
  boxAt(kind: Kind, s: number, x: number, y: number, w: number, h: number, d: number, col: string, turn = 0) {
    const [px, , pz] = this.p(s, x, 0)
    this.at(kind, s).box(px, y + h / 2, pz, w, h, d, col, this.yaw(s) + turn)
  }
  /** Upright card centred at `up`, facing a driver coming along the road (turn ±π/2 faces sideways) */
  card(kind: Kind, s: number, x: number, up: number, w: number, h: number, col: string, uv?: UV, turn = 0) {
    const [px, py, pz] = this.p(s, x, up)
    this.cardAt(kind, s, px, py, pz, w, h, col, uv, this.yaw(s) + turn)
  }
  cardAt(kind: Kind, s: number, px: number, py: number, pz: number, w: number, h: number, col: string, uv?: UV, yaw = 0) {
    const a = (Math.cos(yaw) * w) / 2,
      b = (-Math.sin(yaw) * w) / 2
    this.quad(kind, s, [px - a, py - h / 2, pz - b], [px + a, py - h / 2, pz + b], [px + a, py + h / 2, pz + b], [px - a, py + h / 2, pz - b], col, uv)
  }
  /** Horizontal quad centred at (s, x), w across and d along the road */
  flat(kind: Kind, s: number, x: number, up: number, w: number, d: number, col: string, uv?: UV) {
    const [px, py, pz] = this.p(s, x, up)
    const yaw = this.yaw(s)
    const rx = Math.cos(yaw) * (w / 2),
      rz = -Math.sin(yaw) * (w / 2)
    const fx = -Math.sin(yaw) * (d / 2),
      fz = -Math.cos(yaw) * (d / 2)
    this.quad(kind, s, [px - rx - fx, py, pz - rz - fz], [px + rx - fx, py, pz + rz - fz], [px + rx + fx, py, pz + rz + fz], [px - rx + fx, py, pz - rz + fz], col, uv)
  }
  /**
   * A GLB landmark with its origin at (s, x) and `y` absolute height (default: the ground there).
   * `turn` is from the road's direction: 0 = its front (-Z) looks down the road, π = toward the driver,
   * -π/2 = toward the right (use on the left side to face the road), +π/2 = toward the left.
   */
  prop(id: PropId, s: number, x: number, turn = 0, scale = 1, y?: number) {
    const at = this.pa(s, x, y ?? Math.max(SEA, groundAt(s, x, this.y(s))))
    this.props.push({ id, s, at, yaw: this.yaw(s) + turn, scale })
  }
  rod(kind: Kind, s: number, a: XYZ, b: XYZ, r: number, col: string, n = 4) {
    this.at(kind, s).rod(a, b, r, col, n, r, false)
  }
  /** Geometries per chunk; empty batches are left out */
  finish() {
    return this.chunks.map((parts, i) => {
      const out: Partial<Record<Kind, BufferGeometry>> = {}
      for (const kind of kinds) if (this.used.has(i + kind)) out[kind] = parts[kind].finish()
      return out
    })
  }
}

export const S0 = -PRE + 10,
  S1 = length + POST - 10
export const inside = (s: number, [a, b]: readonly [number, number]) => s >= a && s <= b
export function sectionId(s: number): SectionId {
  return (sections.find((section) => s < section.end) ?? sections[sections.length - 1]).id
}

const lampColors: Record<SectionId, string> = {
  kisara: '#ffd9a0',
  midnight: '#ffad55',
  trunk: '#ffe6bd',
  temple: '#cfe6ff',
  undersea: '#cfe8ff',
  base: '#ffa648',
  airport: '#fff0d4',
}
export const lampColor = (s: number) => lampColors[sectionId(s)]

// ---------------------------------------------------------------------------
// Ground: lateral height profiles per zone, blended along s
// ---------------------------------------------------------------------------

const W = -999 // under water
const LX = [road.left, -13, -30, -80, -180, -420]
const RX = [road.right, 30, 46, 72, 74, 196, 430]
type Profile = { left: number[]; right: number[] }
const F = -0.1
const zones = {
  city: { left: [F, F, F, F, F, F], right: [F, F, F, F, F, F, F] },
  /** Kisarazu lake on the right from x 73 */
  lake: { left: [0, 0.4, 4, 14, 30, 50], right: [0, 0.2, 0.4, 0.3, W, W, W] },
  /** The river on the right (about x 170–240), the far bank beyond */
  river: { left: [0, 1, 8, 26, 50, 80], right: [0, 0.3, 0.8, 1.2, 1.2, W, 4] },
  coast: { left: [0, 0.4, 7, 26, 55, 90], right: [W, W, W, W, W, W, W] },
  gate: { left: [0, 0.2, 2.5, 9, 22, 40], right: [F, F, F, F, F, F, F] },
  /** Open water on both sides (over the undersea tunnel) */
  sea: { left: [W, W, W, W, W, W], right: [W, W, W, W, W, W, W] },
  base: { left: [0, 0.3, 4, 16, 34, 55], right: [F, F, F, F, F, F, F] },
  /** The quay to x 72, then the harbour */
  port: { left: [F, F, F, F, F, F], right: [F, F, F, F, W, W, W] },
  plant: { left: [0, 0.3, 3, 12, 25, 40], right: [F, F, F, F, F, F, F] },
} satisfies Record<string, Profile>
const airportStart = sections.find((x) => x.id === 'airport')!.start
/**
 * Where each ground profile starts. Rows up to Temple Float are north's, from the undersea tunnel on south's
 * (phase 8); keep them sorted by s.
 */
const zoneKeys: [number, keyof typeof zones][] = [
  [-PRE - 100, 'city'],
  [marks.cityEnd, 'lake'],
  [marks.cityEnd + 700, 'river'],
  [marks.gate.s - 550, 'gate'],
  [marks.junction + 300, 'coast'],
  // south from here
  [marks.undersea[0] + 40, 'sea'],
  [marks.undersea[1] - 40, 'port'],
  [marks.port[1], 'base'],
  [marks.base[1], 'coast'],
  [marks.plantJunction - 80, 'plant'],
  [airportStart, 'city'],
]
const BLEND = 70

/**
 * Stretches roofed over by a tube (the undersea tunnel): no first ground row, retaining or sea walls, guardrails,
 * median lamps or speed signs there. The scenery builds the tube itself
 */
export const covered: (readonly [number, number])[] = [marks.undersea]
export const isCovered = (s: number) => covered.some((r) => inside(s, r))

// At the two Fessler junctions the oncoming carriageway passes under the turn.
const crossings = [[forkS, forkS + 100], [rejoinS - 100, rejoinS]] as const
const atCrossing = (s: number, e = s) => crossings.some(([a, b]) => e >= a && s <= b)
const clearance = 5
export function oncomingDepth(s: number) {
  for (const [a, b] of crossings) {
    const t = Math.max(a - s, s - b, 0) / 96
    if (t < 1) return clearance * (1 - t * t * (3 - 2 * t))
  }
  return 0
}

function absolute(rel: number, roadY: number) {
  return rel <= W ? SEA - 2.5 : roadY + rel
}
function ripple(s: number, i: number) {
  return 0.82 + 0.22 * Math.sin(s / 210 + i * 1.7) + 0.14 * Math.sin(s / 71 + i * 2.9)
}
/** Absolute ground heights at the profile offsets for side 'left' | 'right' */
export function ground(s: number, side: 'left' | 'right', roadY: number) {
  let k = 0
  while (k + 1 < zoneKeys.length && zoneKeys[k + 1][0] <= s) k++
  const here = zones[zoneKeys[k][1]][side]
  let mix: number[] | null = null,
    t = 0
  const next = zoneKeys[k + 1],
    prev = zoneKeys[k]
  if (next && s > next[0] - BLEND) {
    mix = zones[next[1]][side]
    t = (s - (next[0] - BLEND)) / (2 * BLEND)
  } else if (k > 0 && s < prev[0] + BLEND) {
    mix = zones[zoneKeys[k - 1][1]][side]
    t = (prev[0] + BLEND - s) / (2 * BLEND)
  }
  t = t * t * (3 - 2 * t)
  return here.map((v, i) => {
    const a = absolute(v > 1 ? v * ripple(s, i) : v, roadY)
    if (!mix) return a
    const m = mix[i]
    const b = absolute(m > 1 ? m * ripple(s, i) : m, roadY)
    return b + (a - b) * (1 - t)
  })
}
export const groundX = { left: LX, right: RX }

/** Ground height (absolute) at lateral x, interpolated from the profile */
export function groundAt(s: number, x: number, roadY: number) {
  const side = x < 0 ? 'left' : 'right'
  const xs = groundX[side],
    hs = ground(s, side, roadY)
  // Over the carriageways (between the paved edges) the ground is the edge's, not the far end of the profile
  if (Math.abs(x) <= Math.abs(xs[0])) return hs[0]
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1],
      b = xs[i]
    if ((x - a) * (x - b) <= 0) return hs[i - 1] + ((hs[i] - hs[i - 1]) * (x - a)) / (b - a)
  }
  return hs[hs.length - 1]
}

export function buildGround(b: Builder) {
  const step = 16
  const dark = new Color('#06090d'),
    flatCol = new Color('#101217'),
    hillTop = new Color('#0b1117')
  for (let s = S0 - 40; s < S1 + 40; s += step) {
    const e = s + step
    const ya = b.y(s),
      yb = b.y(e)
    for (const side of ['left', 'right'] as const) {
      const xs = groundX[side]
      const ha = ground(s, side, ya),
        hb = ground(e, side, yb)
      for (let i = 1; i < xs.length; i++) {
        if (Math.max(ha[i - 1], ha[i], hb[i - 1], hb[i]) < SEA - 0.5) continue
        if (i === 1 && covered.some((r) => inside(s, r) && inside(e, r))) continue
        const flat = Math.abs(ha[i] - ha[i - 1]) < 0.5 && Math.abs(ha[i] - ya) < 1
        const col = flat ? flatCol : ha[i] - ya > 30 ? hillTop : dark
        b.quad('solid', s, b.pa(s, xs[i - 1], ha[i - 1]), b.pa(s, xs[i], ha[i]), b.pa(e, xs[i], hb[i]), b.pa(e, xs[i - 1], hb[i - 1]), col)
      }
      // Retaining wall wherever the road edge stands above the ground; a sea wall with a parapet on the coast
      if (ha[0] < ya - 1 && !isCovered(s) && !isCovered(e)) {
        const x = side === 'left' ? road.left : road.right,
          out = side === 'left' ? -0.4 : 0.4
        b.quad('solid', s, b.p(s, x, 0), b.p(e, x, 0), b.pa(e, x + out, Math.max(SEA - 1, ha[0] - 1)), b.pa(s, x + out, Math.max(SEA - 1, ha[0] - 1)), '#1d222b')
        if (side === 'right' && ha[0] < SEA && !atCrossing(s, e)) {
          b.strip('solid', s, e, x - 0.1, 0, x - 0.1, 1.1, '#3b414c', step)
          b.strip('solid', s, e, x - 0.1, 1.1, x + 0.4, 1.1, '#4a515d', step)
          if (Math.round(s / step) % 3 === 0) b.card('glow', s, x - 0.12, 0.85, 0.5, 0.08, '#2f8dff', undefined, -Math.PI / 2)
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Road surface, markings and roadside furniture
// ---------------------------------------------------------------------------

const ASPHALT = '#1b1e25',
  ASPHALT_FAR = '#181a20'
const farEdge = 9.6

/** Continuous stretches of barrier or markings on either side of the openings. */
function spans(from: number, gaps: readonly (readonly [number, number])[]) {
  const list: [number, number][] = []
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (a > from) list.push([from, a])
    from = Math.max(from, b)
  }
  list.push([from, S1])
  return list
}

function oncomingRoad(b: Builder) {
  const left = farEdge, right = road.right
  for (const [a, c] of crossings) {
    b.strip('solid', a, c, left, 0, right, 0, ASPHALT)
    for (const s of [a, c]) {
      b.card('solid', s, (left + right) / 2, -clearance / 2, right - left, clearance, '#05070a')
      b.box('solid', s, road.median, 0, 1.6, 0.9, 0.2, '#e7aa13')
      b.box('glow', s, road.median, 0.56, 1.4, 0.14, 0.22, '#ffe77a')
    }
  }
  // Sample the slope for the asphalt, lane paint and retaining walls together.
  const line = (s: number, e: number, x: number, half: number, col: string) => {
    const y0 = 0.02 - oncomingDepth(s), y1 = 0.02 - oncomingDepth(e)
    b.quad('paint', s, b.p(s, x - half, y0), b.p(s, x + half, y0), b.p(e, x + half, y1), b.p(e, x - half, y1), col)
  }
  for (const [a, c] of spans(S0, crossings)) {
    for (let s = a; s < c; s += 8) {
      const e = Math.min(s + 8, c)
      const y0 = -oncomingDepth(s), y1 = -oncomingDepth(e)
      b.quad('solid', s, b.p(s, left, y0), b.p(s, right, y0), b.p(e, right, y1), b.p(e, left, y1), ASPHALT_FAR)
      if (y0 || y1) {
        for (const x of [left, right]) b.quad('solid', s, b.p(s, x, y0), b.p(e, x, y1), b.p(e, x, 0), b.p(s, x, 0), '#30353d')
      }
      if (s >= hideout.front) for (const x of [10.1, 24.7]) line(s, e, x, 0.08, '#747b88')
    }
    for (let s = Math.max(0, Math.ceil(a / 20) * 20); s + 8 <= c; s += 20) {
      for (const x of [13.8, 17.4, 21]) line(s, s + 8, x, 0.07, '#6c7380')
    }
  }
}

export function buildRoad(b: Builder) {
  // The asphalt continues under the median and across the two openings.
  b.strip('solid', S0, S1, road.left, 0, farEdge, 0, ASPHALT, 8)
  oncomingRoad(b)
  b.strip('paint', hideout.front, S1, -7.28, 0.02, -7.12, 0.02, '#8a7a3e')
  for (const [a, c] of spans(hideout.front, crossings)) b.strip('paint', a, c, 7.12, 0.02, 7.28, 0.02, '#747b88')
  for (let s = 0; s < S1; s += 20)
    for (const x of [-3.6, 0, 3.6]) b.strip('paint', s, s + 8, x - 0.07, 0.02, x + 0.07, 0.02, '#6c7380', 8)
  // Reflective studs on the edge lines
  for (let s = hideout.front; s < S1; s += 12) {
    b.card('glow', s, -7.05, 0.05, 0.16, 0.06, '#ffb53d')
    if (!atCrossing(s)) b.card('glow', s, 7.05, 0.05, 0.16, 0.06, '#e8f4ff')
  }

  // Median barrier with the cyan neon line that runs the whole night road
  for (const [a, c] of spans(S0, crossings)) {
    b.wall('solid', a, c, 7.9, 0, 0.9, '#353a42')
    b.wall('solid', a, c, 9.5, 0, 0.9, '#2e3239')
    b.strip('solid', a, c, 7.9, 0.9, 9.5, 0.9, '#454a53')
    b.wall('glow', a, c, 7.88, 0.62, 0.7, '#19d6ff')
    b.wall('glow', a, c, 9.52, 0.62, 0.7, '#19d6ff')
  }
  for (let s = S0; s < S1; s += 24) if (!atCrossing(s)) b.card('glow', s, 8.7, 1.05, 0.14, 0.14, '#dff3ff')

  // The plant flyover leaves on the left. Both Fessler ramps open on the right.
  const plant = marks.plantSpur[0][0]
  for (const x of [road.leftRail, road.rightRail]) {
    const gaps = x < 0 ? [[plant, plant + 95] as const] : crossings
    for (const [a, c] of spans(x < 0 ? hideout.front : S0, [...covered, ...gaps])) {
      b.wall('solid', a, c, x, 0.52, 0.86, '#4a515c', 8)
      for (let s = a; s < c; s += 8) b.box('solid', s, x + Math.sign(x) * 0.12, 0, 0.12, 0.8, 0.12, '#30353d')
      for (let s = a; s < c; s += 12) b.card('glow', s, x - Math.sign(x) * 0.02, 0.98, 0.15, 0.15, x < 0 ? '#ffae2e' : '#ffffff')
    }
  }

  // Twin-arm lamps on the median, with pools of light on both carriageways. None under a link road's deck where it
  // crosses over the median (its arms and heads would stick up through the deck)
  // The decks cross at a slant, so their edges reach a few metres further along s than the centre line
  const ARM = 2.9
  const flyover = spurSpan(marks.plantSpur, 8.7 - ARM - 1, 8.7 + ARM + 1, 6)
  for (let s = 20; s < S1; s += 40) {
    if (isCovered(s) || inside(s, marks.elevated) || gantries.some((g) => Math.abs(g - s) < 8)) continue
    if (atCrossing(s) || (flyover && inside(s, flyover))) continue
    const lamp = lampColor(s)
    const top = 10.6
    b.rod('solid', s, b.p(s, 8.7, 0.9), b.p(s, 8.7, top), 0.16, '#59606c', 5)
    for (const side of [-1, 1]) {
      const tip = 8.7 + side * ARM
      b.rod('solid', s, b.p(s, 8.7, top - 0.2), b.p(s, tip, top), 0.08, '#59606c', 4)
      b.box('glow', s, tip, top - 0.22, 1.1, 0.16, 0.42, lamp)
      b.card('halo', s, tip, top - 0.2, 3.6, 1.6, lamp)
      b.flat('halo', s, 8.7 + side * 5.2, 0.04, 17, 19, dim(lamp, 0.34))
    }
  }
}

export function dim(col: string, k: number) {
  return '#' + new Color(col).multiplyScalar(k).getHexString()
}

/** Overhead gantry across our carriageway. Returns nothing; boards are drawn by the caller. */
export function gantry(b: Builder, s: number, col = '#6a717d', top = 7.6) {
  for (const x of [road.left - 0.8, road.median]) b.box('solid', s, x, 0, 0.5, top + 0.6, 0.5, col)
  b.box('solid', s, (road.left - 0.8 + road.median) / 2, top, road.median - road.left + 1.3, 0.6, 0.6, col)
}

// ---------------------------------------------------------------------------
// Side roads (hydrogen plant flyover): spur()
// ---------------------------------------------------------------------------

export type SpurStyle = {
  /** Deck width (m), default 9 */
  width?: number
  /** Lamp colour (default: the section's lampColor) and spacing (m, default 36; 0 = no lamps) */
  lamp?: string
  lampEvery?: number
  /** Neon line on the parapets where the deck is raised (default the median's cyan) */
  neon?: string
  /** Yellow dashed centre line and studs */
  centre?: boolean
}

/** A point on a spur: course-local position, the spur's heading (three.js yaw) and the main road's s there */
export type SpurSpot = { x: number; y: number; z: number; yaw: number; s: number }
/** A point on a spur in road terms: s, lateral x and height above the main road surface */
export type SpurRoad = { s: number; x: number; up: number }

type Track = { s: number[]; x: number[]; up: number[]; px: number[]; py: number[]; pz: number[]; d: number[] }
const tracks = new WeakMap<readonly SpurPoint[], Track>()
const SPUR_STEP = 4
/** Deck width of a spur unless its style says otherwise (m) */
const SPUR_WIDTH = 9

/** Samples about every 4 m: Catmull-Rom through the control points in (s, x, up), lifted off the ground */
function trackOf(points: readonly SpurPoint[]): Track {
  const known = tracks.get(points)
  if (known) return known
  const pts = points.map(([s, x, up = 0]) => [s, x, up] as const)
  const t: Track = { s: [], x: [], up: [], px: [], py: [], pz: [], d: [] }
  const push = (s: number, x: number, up: number) => {
    t.s.push(s)
    t.x.push(x)
    t.up.push(up)
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(pts.length - 1, i + 2)]
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / SPUR_STEP))
    for (let k = 0; k < n; k++) {
      const u = k / n,
        u2 = u * u,
        u3 = u2 * u
      const c = (j: 0 | 1 | 2) =>
        0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u3)
      push(c(0), c(1), c(2))
    }
  }
  const last = pts[pts.length - 1]
  push(last[0], last[1], last[2])
  const f: RoadFrame = { x: 0, y: 0, z: 0, yaw: 0 }
  let d = 0
  for (let i = 0; i < t.s.length; i++) {
    sample(t.s[i], f)
    const y = Math.max(f.y + t.up[i], groundAt(t.s[i], t.x[i], f.y) + 0.03)
    t.up[i] = y - f.y
    t.px.push(f.x + Math.cos(f.yaw) * t.x[i])
    t.py.push(y)
    t.pz.push(f.z - Math.sin(f.yaw) * t.x[i])
    if (i) d += Math.hypot(t.px[i] - t.px[i - 1], t.py[i] - t.py[i - 1], t.pz[i] - t.pz[i - 1])
    t.d.push(d)
  }
  tracks.set(points, t)
  return t
}

/** Length of a spur (m, along its deck) */
export function spurLength(points: readonly SpurPoint[]) {
  const t = trackOf(points)
  return t.d[t.d.length - 1]
}

/**
 * The s range where a spur's deck (at the default width) covers part of the main road between lateral x0 and x1,
 * widened by `pad` metres at both ends; null where it never does
 */
function spurSpan(points: readonly SpurPoint[], x0: number, x1: number, pad: number): readonly [number, number] | null {
  const t = trackOf(points)
  const half = SPUR_WIDTH / 2
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < t.s.length; i++)
    if (t.x[i] + half >= x0 && t.x[i] - half <= x1) {
      lo = Math.min(lo, t.s[i])
      hi = Math.max(hi, t.s[i])
    }
  return lo <= hi ? [lo - pad, hi + pad] : null
}

function locate(t: Track, d: number) {
  const n = t.d.length
  if (d <= 0) return { i: 0, f: 0 }
  if (d >= t.d[n - 1]) return { i: n - 2, f: 1 }
  let lo = 0,
    hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (t.d[mid] <= d) lo = mid
    else hi = mid
  }
  return { i: lo, f: (d - t.d[lo]) / Math.max(1e-6, t.d[lo + 1] - t.d[lo]) }
}

/** Course-local point `d` metres along a spur (clamped to its ends), with the spur's heading there */
export function spurAt(points: readonly SpurPoint[], d: number, out: SpurSpot): SpurSpot {
  const t = trackOf(points)
  const { i, f } = locate(t, d)
  const j = i + 1
  out.x = t.px[i] + (t.px[j] - t.px[i]) * f
  out.y = t.py[i] + (t.py[j] - t.py[i]) * f
  out.z = t.pz[i] + (t.pz[j] - t.pz[i]) * f
  out.s = t.s[i] + (t.s[j] - t.s[i]) * f
  out.yaw = Math.atan2(-(t.px[j] - t.px[i]), -(t.pz[j] - t.pz[i]))
  return out
}

/** The same point in road terms, for the rules (a car's s, x and lift while it drives the spur) */
export function spurRoadAt(points: readonly SpurPoint[], d: number, out: SpurRoad): SpurRoad {
  const t = trackOf(points)
  const { i, f } = locate(t, d)
  const j = i + 1
  out.s = t.s[i] + (t.s[j] - t.s[i]) * f
  out.x = t.x[i] + (t.x[j] - t.x[i]) * f
  out.up = t.up[i] + (t.up[j] - t.up[i]) * f
  return out
}

/**
 * A side road through `points`: asphalt deck, edge lines, lamps, and where it stands 1.5 m or more off the ground a
 * viaduct (parapets with a neon line, the slab's underside, piers every 24 m except on the main carriageways, and
 * fluorescent tubes where it crosses over the road). Signs, booths and parked cars are the caller's (use spurAt).
 */
export function spur(b: Builder, points: readonly SpurPoint[], style: SpurStyle = {}) {
  const t = trackOf(points)
  const w = style.width ?? SPUR_WIDTH,
    half = w / 2
  const neonCol = style.neon ?? '#19d6ff'
  const every = style.lampEvery ?? 36
  const n = t.s.length
  // Horizontal left normal of each sample (left of the spur's direction of travel)
  const nx: number[] = [],
    nz: number[] = []
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1),
      c = Math.min(n - 1, i + 1)
    const dx = t.px[c] - t.px[a],
      dz = t.pz[c] - t.pz[a]
    const len = Math.hypot(dx, dz) || 1
    // forward (dx, dz) → left is (dz, -dx)
    nx.push(dz / len)
    nz.push(-dx / len)
  }
  const at = (i: number, off: number, dy = 0): XYZ => [t.px[i] + nx[i] * off, t.py[i] + dy, t.pz[i] + nz[i] * off]
  const ground = (i: number) => {
    const f = sample(t.s[i], { x: 0, y: 0, z: 0, yaw: 0 })
    return groundAt(t.s[i], t.x[i], f.y)
  }
  const raised = t.py.map((y, i) => y - ground(i) >= 1.5)
  const overRoad = (i: number) => t.x[i] > road.left - 1 && t.x[i] < road.right + 1
  let nextLamp = every > 0 ? every / 2 : Infinity,
    nextPier = 12,
    nextStud = 0,
    side = 1
  for (let i = 0; i + 1 < n; i++) {
    const j = i + 1,
      s = t.s[i]
    b.quad('solid', s, at(i, half), at(i, -half), at(j, -half), at(j, half), ASPHALT)
    for (const off of [half - 0.35, -half + 0.35])
      b.quad('paint', s, at(i, off + 0.08, 0.02), at(i, off - 0.08, 0.02), at(j, off - 0.08, 0.02), at(j, off + 0.08, 0.02), '#747b88')
    if (style.centre && Math.floor(t.d[i] / 10) % 2 === 0)
      b.quad('paint', s, at(i, 0.07, 0.02), at(i, -0.07, 0.02), at(j, -0.07, 0.02), at(j, 0.07, 0.02), '#c9a640')
    if (style.centre && t.d[i] >= nextStud) {
      nextStud += 12
      const p = at(i, 0, 0.05)
      b.at('glow', s).card(p[0], p[1], p[2], 0.16, 0.06, Math.atan2(-(t.px[j] - t.px[i]), -(t.pz[j] - t.pz[i])), undefined, '#ffb53d')
    }
    if (raised[i] || raised[j]) {
      for (const off of [half, -half]) {
        b.quad('solid', s, at(i, off), at(j, off), at(j, off, 0.9), at(i, off, 0.9), '#353a42')
        b.quad('glow', s, at(i, off * 0.995, 0.62), at(j, off * 0.995, 0.62), at(j, off * 0.995, 0.7), at(i, off * 0.995, 0.7), neonCol)
        b.quad('solid', s, at(i, off, -1.2), at(j, off, -1.2), at(j, off), at(i, off), '#262a32')
      }
      b.quad('solid', s, at(i, half, -1.2), at(i, -half, -1.2), at(j, -half, -1.2), at(j, half, -1.2), '#16181d')
      if (overRoad(i) && Math.floor(t.d[i] / 6) % 3 === 0) {
        const p = at(i, 0, -1.3)
        b.at('glow', s).box(p[0], p[1], p[2], 2.4, 0.1, 0.7, '#cfe9ff', Math.atan2(-(t.px[j] - t.px[i]), -(t.pz[j] - t.pz[i])))
      }
    }
    if (raised[i] && t.d[i] >= nextPier) {
      nextPier = t.d[i] + 24
      if (!overRoad(i)) {
        const g = ground(i)
        b.at('solid', s).box(t.px[i], (g + t.py[i] - 1.2) / 2, t.pz[i], 1.6, Math.max(0.1, t.py[i] - 1.2 - g), 1.6, '#2c3038')
      }
    }
    if (t.d[i] >= nextLamp) {
      nextLamp += every
      side = -side
      const lamp = style.lamp ?? lampColor(s)
      const foot = at(i, side * (half + 0.4), 0),
        top = at(i, side * (half + 0.4), 9),
        tip = at(i, side * (half - 2.2), 9)
      b.rod('solid', s, foot, top, 0.12, '#59606c', 5)
      b.rod('solid', s, top, tip, 0.07, '#59606c', 4)
      b.at('glow', s).box(tip[0], tip[1] - 0.15, tip[2], 0.9, 0.16, 0.4, lamp, Math.atan2(nx[i], nz[i]))
      b.at('halo', s).card(tip[0], tip[1] - 0.15, tip[2], 3.2, 1.4, Math.atan2(-(t.px[j] - t.px[i]), -(t.pz[j] - t.pz[i])), undefined, lamp)
      const pool = at(i, side * (half - 2.6), 0.05)
      const r = 5
      b.quad('halo', s, [pool[0] - r, pool[1], pool[2] - r], [pool[0] + r, pool[1], pool[2] - r], [pool[0] + r, pool[1], pool[2] + r], [pool[0] - r, pool[1], pool[2] + r], dim(lamp, 0.3))
    }
  }
}
