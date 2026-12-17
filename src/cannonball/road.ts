// Geometry builder for the course. Everything static is merged per material and per CHUNK metres of s,
// so each chunk is one draw call per material and can be culled as a whole.
import { BufferGeometry, Color } from 'three'
import { Batch, random, type XYZ } from '../build'
import { PRE, POST, SEA, gantries, hideout, length, marks, road, sample, sections } from './course'
import type { RoadFrame, SectionId } from './types'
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
  gate: '#ffe6bd',
  temple: '#cfe6ff',
  base: '#ffa648',
  port: '#fff0d4',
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
const zones: Record<string, Profile> = {
  city: { left: [F, F, F, F, F, F], right: [F, F, F, F, F, F, F] },
  coast: { left: [0, 0.4, 7, 26, 55, 90], right: [W, W, W, W, W, W, W] },
  hill: { left: [0, 9, 30, 52, 68, 85], right: [0, 9, 24, 16, 12, W, W] },
  gate: { left: [0, 0.2, 2.5, 9, 22, 40], right: [F, F, F, F, F, F, F] },
  bridge: { left: [W, W, W, W, W, W], right: [W, W, W, W, W, W, W] },
  base: { left: [0, 0.3, 4, 16, 34, 55], right: [F, F, F, F, F, F, F] },
  port: { left: [F, F, F, F, F, F], right: [F, F, F, F, W, W, W] },
}
const zoneKeys: [number, keyof typeof zones][] = [
  [-PRE - 100, 'city'],
  [1380, 'coast'],
  [marks.tunnel[0] - 90, 'hill'],
  [marks.tunnel[1] + 80, 'coast'],
  [5450, 'gate'],
  [6980, 'coast'],
  [marks.bridge[0] - 30, 'bridge'],
  [marks.bridge[1] + 30, 'coast'],
  [8860, 'base'],
  [10450, 'port'],
]
const BLEND = 70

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
        if (i === 1 && inside(s, marks.tunnel) && inside(e, marks.tunnel)) continue
        const flat = Math.abs(ha[i] - ha[i - 1]) < 0.5 && Math.abs(ha[i] - ya) < 1
        const col = flat ? flatCol : ha[i] - ya > 30 ? hillTop : dark
        b.quad('solid', s, b.pa(s, xs[i - 1], ha[i - 1]), b.pa(s, xs[i], ha[i]), b.pa(e, xs[i], hb[i]), b.pa(e, xs[i - 1], hb[i - 1]), col)
      }
      // Retaining wall wherever the road edge stands above the ground; a sea wall with a parapet on the coast
      if (ha[0] < ya - 1 && !inside(s, marks.bridge)) {
        const x = side === 'left' ? road.left : road.right,
          out = side === 'left' ? -0.4 : 0.4
        b.quad('solid', s, b.p(s, x, 0), b.p(e, x, 0), b.pa(e, x + out, Math.max(SEA - 1, ha[0] - 1)), b.pa(s, x + out, Math.max(SEA - 1, ha[0] - 1)), '#1d222b')
        if (side === 'right' && ha[0] < SEA) {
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

export function buildRoad(b: Builder) {
  const tunnel = (s: number) => inside(s, marks.tunnel)
  // Surface
  b.strip('solid', S0, S1, road.left, 0, 7.8, 0, ASPHALT, 8)
  b.strip('solid', S0, S1, 9.6, 0, road.right, 0, ASPHALT_FAR, 8)
  // Edge lines and lane dashes (our side and the oncoming side)
  const solid = [-7.2, 7.2, 10.1, 24.7]
  for (const x of solid) b.strip('paint', hideout.front, S1, x - 0.08, 0.02, x + 0.08, 0.02, x < 0 ? '#8a7a3e' : '#747b88', 8)
  for (let s = 0; s < S1; s += 20)
    for (const x of [-3.6, 0, 3.6, 13.8, 17.4, 21]) b.strip('paint', s, s + 8, x - 0.07, 0.02, x + 0.07, 0.02, '#6c7380', 8)
  // Reflective studs on the edge lines
  for (let s = hideout.front; s < S1; s += 12) {
    b.card('glow', s, -7.05, 0.05, 0.16, 0.06, '#ffb53d')
    b.card('glow', s, 7.05, 0.05, 0.16, 0.06, '#e8f4ff')
  }

  // Median barrier with the cyan neon line that runs the whole night road
  for (const [x0, x1] of [[7.9, 9.5]] as const) {
    b.wall('solid', S0, S1, x0, 0, 0.9, '#353a42', 8)
    b.wall('solid', S0, S1, x1, 0, 0.9, '#2e3239', 8)
    b.strip('solid', S0, S1, x0, 0.9, x1, 0.9, '#454a53', 8)
  }
  b.wall('glow', S0, S1, 7.88, 0.62, 0.7, '#19d6ff', 8)
  b.wall('glow', S0, S1, 9.52, 0.62, 0.7, '#19d6ff', 8)
  for (let s = S0; s < S1; s += 24) b.card('glow', s, 8.7, 1.05, 0.14, 0.14, '#dff3ff')

  // Guardrails (outside the tunnel, where walls take over)
  for (const x of [road.leftRail, road.rightRail]) {
    const spans: [number, number][] = [
      [x < 0 ? hideout.front : S0, marks.tunnel[0]],
      [marks.tunnel[1], S1],
    ]
    for (const [a, c] of spans) {
      b.wall('solid', a, c, x, 0.52, 0.86, '#4a515c', 8)
      for (let s = a; s < c; s += 8) b.box('solid', s, x + Math.sign(x) * 0.12, 0, 0.12, 0.8, 0.12, '#30353d')
      for (let s = a; s < c; s += 12) b.card('glow', s, x - Math.sign(x) * 0.02, 0.98, 0.15, 0.15, x < 0 ? '#ffae2e' : '#ffffff')
    }
  }

  // Twin-arm lamps on the median, with pools of light on both carriageways
  for (let s = 20; s < S1; s += 40) {
    if (tunnel(s) || inside(s, marks.elevated) || gantries.some((g) => Math.abs(g - s) < 8)) continue
    const lamp = lampColor(s)
    const top = 10.6
    b.rod('solid', s, b.p(s, 8.7, 0.9), b.p(s, 8.7, top), 0.16, '#59606c', 5)
    for (const side of [-1, 1]) {
      const tip = 8.7 + side * 2.9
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
