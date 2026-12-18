// The Boso trunk road junction and Temple Float (gate − 550 to the undersea tunnel's approach): the Fesslar wall
// and main gate on the right, the link road that climbs off the leftmost lane over the road to the gate, the access
// road and its checkpoint booths, the principality's spires, then the coast with Temple Float, the torii and boats.
// Owner from phase 8 stage 1: north (marks.gateSpur's middle points too).
// Stage 0 placeholder: the old gate() and temple() moved onto the new marks.
import { random } from '../../build'
import { SEA, marks } from '../course'
import { Builder, dim, gantry, groundAt, spur, spurAt, spurLength, spurRoadAt, type SpurRoad, type SpurSpot } from '../road'
import type { SignSet } from '../signArt'
import type { SpurPoint } from '../types'
import { RIGHT, beacon, billboard, facade, pick, ships, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(3303)

/** The access road from the end of the link road to the plaza before the main gate */
const j = marks.junction,
  g = marks.gate.s
export const gateAccess: SpurPoint[] = [
  [j + 130, 80],
  [j + 120, 120],
  [j + 80, 150],
  [j + 10, 170],
  [g + 80, 182],
  [g + 10, 200],
]

/** Wall of the principality (lateral x of its road face) */
const wallX = marks.gate.x - 4

export const beams: BeamSpot[] = [
  // Sky beams from the main gate's towers
  { mode: 'sky', s: marks.gate.s - 30, x: marks.gate.x, up: 67, tint: '#ffe2a0' },
  { mode: 'sky', s: marks.gate.s + 30, x: marks.gate.x, up: 67, tint: '#ffe2a0' },
]
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

function gate(b: Builder, art: SignSet) {
  const from = marks.gate.s - 550,
    to = marks.junction + 300,
    H = 26
  const gs = marks.gate.s
  for (let s = from; s < to; s += 20) {
    if (Math.abs(s + 10 - gs) < 32) continue
    b.box('solid', s + 10, wallX + 4, -0.1, 8, H, 20, '#262931')
    for (let k = 0; k < 20; k += 5) b.box('solid', s + k + 1.5, wallX + 0.8, H - 0.1, 1.6, 2.2, 2.6, '#2c3039')
    b.card('glow', s + 10, wallX - 0.05, 17.4, 20, 0.35, '#ffcf6a', undefined, RIGHT)
    b.card('glow', s + 10, wallX - 0.05, H - 0.3, 18, 0.2, '#3ff6ff', undefined, RIGHT)
  }
  for (let s = from; s < to; s += 40) {
    if (Math.abs(s - gs) < 40) continue
    b.box('solid', s, wallX - 1, -0.1, 2.2, H + 2, 3, '#30343e')
    b.card('halo', s, wallX - 2.6, 8, 6, 20, '#22324a', undefined, RIGHT)
    b.card('glow', s, wallX - 2.2, H + 1.6, 0.5, 0.5, '#ffe7a0', undefined, RIGHT)
  }
  // Towers along the wall
  for (let s = from + 100; s < to; s += 200) {
    if (Math.abs(s - gs) < 80) continue
    b.box('solid', s, wallX + 4, -0.1, 16, 46, 16, '#2a2d36')
    facade(b, art, rand, s - 7, s + 7, wallX - 4.06, 30, 44, true)
    b.box('glow', s, wallX + 4, 45.4, 16.4, 0.5, 16.4, '#d8ecff')
    b.box('glow', s - 8.2, wallX + 4, 40, 3, 1.2, 0.3, '#eef6ff')
    b.flat('halo', s - 20, wallX - 30, 0.08, 40, 50, '#1c2838')
    beacon(b, s, b.p(s, wallX + 4, 48.5), 1.4)
  }
  // The main gate (GLB, 90 m wide): armoured towers and a glowing doorway; the crest floats above it
  b.prop('gate', gs, marks.gate.x, Math.PI / 2, 1.5, 0)
  for (const ds of [-24, 24]) beacon(b, gs + ds, b.p(gs + ds, wallX - 2, 66), 1.6)
  b.card('halo', gs, wallX - 14, 16, 70, 40, '#0c2a36', undefined, RIGHT)
  b.card('sign', gs, wallX - 11.5, 46, 13, 13, '#ffffff', art.crest, RIGHT)
  b.card('halo', gs, wallX - 11.7, 46, 26, 26, '#3a2a08', undefined, RIGHT)
  b.card('holo', gs - 60, wallX - 6, 34, 22, 12.4, '#ffffff', art.holo[3])
  // The link road over the trunk road, and the access road to the plaza before the gate
  spur(b, marks.gateSpur)
  spur(b, gateAccess, { width: 8, lampEvery: 30 })
  // The border guards' booths (GLB) on the access road, with floodlights
  const spot: SpurSpot = { x: 0, y: 0, z: 0, yaw: 0, s: 0 }
  const half = spurLength(gateAccess) / 2
  const here = spurRoadAt(gateAccess, half, { s: 0, x: 0, up: 0 })
  spurAt(gateAccess, half, spot)
  b.prop('toll', here.s, here.x, spot.yaw - b.yaw(here.s), 1, spot.y)
  for (const [ds, dx] of [
    [-16, -14],
    [16, -14],
    [-16, 14],
    [16, 14],
  ]) {
    const s = here.s + ds,
      x = here.x + dx
    const up = groundAt(s, x, b.y(s)) - b.y(s)
    b.box('solid', s, x, up, 0.5, 18, 0.5, '#4a4f59')
    b.box('glow', s, x, up + 17.6, 3, 0.8, 1.2, '#f2f8ff')
    b.card('halo', s, x, up + 17.6, 10, 6, '#4a5260')
    b.flat('halo', s, x, up + 0.06, 34, 34, '#2c3644')
  }
  // Spires of the principality behind the wall (x 300–430, 100–180 m)
  for (let i = 0; i < 11; i++) {
    const s = from + 50 + i * 100 + rand() * 60,
      x = wallX + 90 + rand() * 110,
      w = 14 + rand() * 14,
      h = 100 + rand() * 80
    b.box('solid', s, x + w / 2, -0.1, w, h, w, '#1a1c25')
    facade(b, art, rand, s - w / 2, s + w / 2, x - 0.06, 20, h - 2, rand() < 0.5)
    b.box('glow', s, x + w / 2, h - 0.2, w + 0.4, 0.4, w + 0.4, pick(rand, ['#ffcf6a', '#3ff6ff', '#ff7ae0']))
    beacon(b, s, b.p(s, x + w / 2, h + 3), 1.6)
  }
  // Scattered lights on the lowland to the left
  for (let s = from; s < marks.junction + 700; s += 120 + rand() * 160) {
    const x = -50 - rand() * 140
    const ground = groundAt(s, x, b.y(s))
    b.boxAt('solid', s, x, ground - 0.3, 10, 4, 8, '#13151a')
    b.boxAt('glow', s - 4.1, x, ground + 1.2, 3, 1.2, 0.05, '#ffd99a')
  }
  plaza(b)
}

/** The plaza before the main gate, where the access road ends: paving, bays and the border guards' vehicles */
function plaza(b: Builder) {
  const gs = marks.gate.s
  const x1 = gateAccess[gateAccess.length - 1][1]
  b.flat('solid', gs + 15, x1 - 10, 0.01, 34, 110, '#1c1f26')
  // Parking bays along the plaza's inner edge
  for (let s = gs - 30; s < gs + 64; s += 6) b.flat('paint', s, x1 - 24, 0.03, 6, 0.14, '#7a808c')
  b.strip('paint', gs - 30, gs + 64, x1 - 21.1, 0.03, x1 - 20.9, 0.03, '#7a808c', 8)
  // Bollard lights along the gate's frontage
  for (let s = gs - 36; s <= gs + 66; s += 12) {
    b.box('solid', s, x1 + 4, 0, 0.3, 1, 0.3, '#3a3f48')
    b.box('glow', s, x1 + 4, 1, 0.34, 0.2, 0.34, '#fff1c8')
    b.flat('halo', s, x1 + 2, 0.05, 6, 6, '#2a2618')
  }
  // Border guards' armoured cars parked facing out
  for (const ds of [30, 46]) b.prop('apc', gs + ds, x1 - 24, Math.PI / 2)
}

/** Junction diagram on a gantry 450 m before the link road leaves, the gore at the split, and its striped taper */
function branch(b: Builder, art: SignSet) {
  const exit = marks.gateSpur[0][0]
  const at = exit - 450
  gantry(b, at, '#6a717d', 8.2)
  b.card('sign', at - 0.4, -2.2, 6.3, 9, 3.6, '#ffffff', art.junction.gate)
  for (const x of [-5.6, -2.2, 1.2]) {
    b.box('glow', at - 0.8, x, 8.05, 0.6, 0.12, 0.3, '#f4f7ff')
    b.card('halo', at - 0.9, x, 7.6, 2.6, 1.4, '#30363c')
  }
  // The striped taper between our leftmost lane and the link road, up to the gore
  const spot: SpurRoad = { s: 0, x: 0, up: 0 }
  const len = spurLength(marks.gateSpur)
  let nose = exit
  for (let d = 0; d < len; d += 2) {
    spurRoadAt(marks.gateSpur, d, spot)
    const edge = spot.x + 4.5
    if (edge > -7.3) continue
    if (edge < -10.6) {
      nose = spot.s
      break
    }
    if (Math.round(d) % 6 === 0) b.quad('paint', spot.s, b.p(spot.s, -7.3, 0.03), b.p(spot.s + 2.4, -7.3, 0.03), b.p(spot.s + 4.2, edge, 0.03), b.p(spot.s + 1.8, edge, 0.03), '#d8dce4')
  }
  // Crash cushion on the nose, and the exit sign on its posts
  b.box('solid', nose, -10.4, 0, 1.2, 1, 3, '#d8b018')
  for (let k = 0; k < 3; k++) b.box('solid', nose - 1 + k, -10.4, 1, 1.22, 0.02, 0.5, '#111111')
  b.box('glow', nose - 1.55, -10.4, 0.5, 0.9, 0.3, 0.05, '#ffcc33')
  for (const dx of [-1.1, 1.1]) b.box('solid', nose + 2, -10.4 + dx, 0, 0.14, 2.2, 0.14, '#7a808a')
  b.card('sign', nose + 1.9, -10.4, 2.9, 2.6, 1.3, '#ffffff', art.gore.gate)
  b.card('halo', nose + 1.8, -10.4, 2.9, 4.5, 2.6, '#14301e')
}

function temple(b: Builder, art: SignSet) {
  // The megafloat (GLB, 300 m along the road and 267 m across), its near side marks.temple.x offshore
  const ts = marks.temple.s,
    near = marks.temple.x
  b.prop('float', ts, near + 134, Math.PI / 2, 1, SEA - 24)
  b.card('halo', ts, near - 4, 40 - b.y(ts), 300, 80, '#0a2a30', undefined, RIGHT)
  b.card('halo', ts + 20, near + 120, 120 - b.y(ts), 120, 120, '#3a1a10', undefined, RIGHT)
  // Neon torii on the water in front of it (x 170), and its name
  const gx = near - 30,
    deck = SEA
  for (const ds of [-16, 16]) b.boxAt('glow', ts + ds, gx, deck, 2.2, 34, 2.2, '#ff4a2a')
  b.boxAt('glow', ts, gx, deck + 34, 3, 1.8, 46, '#ff4a2a')
  b.boxAt('glow', ts, gx, deck + 27, 2.2, 1.4, 38, '#ff4a2a')
  b.card('halo', ts, gx - 2, deck + 18 - b.y(ts), 60, 50, '#4a1408', undefined, RIGHT)
  b.card('sign', ts - 110, near - 2, SEA + 40 - b.y(ts - 110), 40, 10, '#ffffff', art.temple, RIGHT)
  // Buoys between the road and the float (x 120)
  for (let s = ts - 240, k = 0; s < ts + 240; s += 120, k++) {
    const p = b.pa(s, 120, SEA + 1.4)
    b.boxAt('solid', s, 120, SEA - 0.5, 1.2, 1.6, 1.2, k % 2 ? '#1c5a2a' : '#7a1c1c')
    b.at('blink', s).card(p[0], p[1], p[2], 0.8, 0.8, b.yaw(s), undefined, k % 2 ? '#30ff60' : '#ff3030')
    b.flat('halo', s, 120, SEA + 0.05 - b.y(s), 6, 6, k % 2 ? '#0c2a14' : '#2a0c0c')
  }
  // The beach below the sea wall, and palms on it
  const beach = { from: ts - 480, to: ts + 60, x0: 27.2, x1: 64, y0: SEA + 1.6, y1: SEA - 0.8 }
  const sandY = (x: number) => beach.y0 + ((beach.y1 - beach.y0) * (x - beach.x0)) / (beach.x1 - beach.x0)
  for (let s = beach.from; s < beach.to; s += 16) {
    const e = s + 16
    b.quad('solid', s, b.pa(s, beach.x0, beach.y0), b.pa(e, beach.x0, beach.y0), b.pa(e, beach.x1, beach.y1), b.pa(s, beach.x1, beach.y1), '#2a2722')
    // Surf: a pale line where the sand meets the sea
    const fx = beach.x0 + ((beach.x1 - beach.x0) * (beach.y0 - SEA)) / (beach.y0 - beach.y1)
    b.quad('halo', s, b.pa(s, fx - 1.5, SEA + 0.08), b.pa(e, fx - 1.5, SEA + 0.08), b.pa(e, fx + 2.5, SEA + 0.08), b.pa(s, fx + 2.5, SEA + 0.08), '#1e2a34')
  }
  const palms = ['palm', 'palm-curved', 'palm-young'] as const
  for (let i = 0; i < 9; i++) {
    const s = ts - 450 + i * 48 + rand() * 16,
      x = 31 + rand() * 6
    b.prop(palms[i % 3], s, x, rand() * 6.28, 0.9 + rand() * 0.25, sandY(x))
  }
  // Fishing boats and moored ships in the bay beyond
  ships(b, rand, marks.junction + 300, marks.undersea[0] - 150, 150, 300, [[ts - 260, ts + 260]])
  billboard(b, art, 7600, -36, 1)
  b.prop('billboard-b', 7650, -36, Math.PI + 0.3)
}

/** The principality's night view behind the float, as far as 6600 */
function skyline(b: Builder, art: SignSet) {
  const from = marks.junction + 340,
    to = 6600
  for (let s = from; s < to; s += 60 + rand() * 70) {
    const x = 470 + rand() * 90,
      w = 18 + rand() * 20,
      h = 50 + rand() * 90
    b.boxAt('solid', s, x + w / 2, SEA - 1, w, h, w, '#141720')
    facade(b, art, rand, s - w / 2 + 1, s + w / 2 - 1, x - 0.06, SEA + 4 - b.y(s), SEA + h - 2 - b.y(s), rand() < 0.6)
    b.boxAt('glow', s, x + w / 2, SEA + h - 1, w + 0.4, 0.4, w + 0.4, pick(rand, ['#ffcf6a', '#3ff6ff', '#ff7ae0', '#ffe7a0']))
    beacon(b, s, b.pa(s, x + w / 2, SEA + h + 3), 1.8)
  }
}

/** Houses on the hills left of the trunk road and the bay */
function hills(b: Builder) {
  for (let s = marks.junction + 340; s < marks.undersea[0] - 320; s += 160 + rand() * 240) {
    if (Math.abs(s - 7620) < 60) continue
    const x = -40 - rand() * 90
    const g = groundAt(s, x, b.y(s))
    b.boxAt('solid', s, x, g - 0.5, 9, 5, 7, '#14161c')
    b.boxAt('solid', s, x, g + 4.5, 10, 0.6, 8, '#101216')
    b.boxAt('glow', s - 3.6, x + 1, g + 1.2, 2.4, 1.1, 0.05, dim(pick(rand, ['#ffcf8a', '#ffe0b0', '#ffb070', '#bfe6ff']), 0.8))
    b.card('halo', s - 3.8, x + 1, g + 1.8 - b.y(s), 7, 4, '#2a2014')
  }
}

export function build(b: Builder, art: SignSet) {
  gate(b, art)
  branch(b, art)
  temple(b, art)
  skyline(b, art)
  hills(b)
}
