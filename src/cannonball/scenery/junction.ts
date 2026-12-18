// The Boso trunk road junction and Temple Float (gate − 550 to the undersea tunnel's approach): the Fesslar wall
// and main gate on the right, the link road that climbs off the leftmost lane over the road to the gate, the access
// road and its checkpoint booths, the principality's spires, then the coast with Temple Float, the torii and boats.
// Owner from phase 8 stage 1: north (marks.gateSpur's middle points too).
// Stage 0 placeholder: the old gate() and temple() moved onto the new marks.
import { random } from '../../build'
import { SEA, marks } from '../course'
import { Builder, groundAt, spur, spurAt, spurLength, spurRoadAt, type SpurSpot } from '../road'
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
  // Spires of the principality behind the wall
  for (let i = 0; i < 11; i++) {
    const s = from + 50 + i * 100 + rand() * 60,
      x = wallX + 60 + rand() * 200,
      w = 14 + rand() * 14,
      h = 60 + rand() * 90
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
}

function temple(b: Builder, art: SignSet) {
  // The megafloat (GLB, 300 m along the road and 267 m across), its near side marks.temple.x offshore
  const ts = marks.temple.s,
    near = marks.temple.x
  b.prop('float', ts, near + 134, Math.PI / 2, 1, SEA - 24)
  b.card('halo', ts, near - 4, 40 - b.y(ts), 300, 80, '#0a2a30', undefined, RIGHT)
  b.card('halo', ts + 20, near + 120, 120 - b.y(ts), 120, 120, '#3a1a10', undefined, RIGHT)
  // Neon torii on the water in front of it, and its name
  const gx = near - 20,
    deck = SEA
  for (const ds of [-16, 16]) b.boxAt('glow', ts + ds, gx, deck, 2.2, 34, 2.2, '#ff4a2a')
  b.boxAt('glow', ts, gx, deck + 34, 3, 1.8, 46, '#ff4a2a')
  b.boxAt('glow', ts, gx, deck + 27, 2.2, 1.4, 38, '#ff4a2a')
  b.card('halo', ts, gx - 2, deck + 18 - b.y(ts), 60, 50, '#4a1408', undefined, RIGHT)
  b.card('sign', ts - 110, near - 2, SEA + 40 - b.y(ts - 110), 40, 10, '#ffffff', art.temple, RIGHT)
  // Buoys between the road and the float
  for (let s = ts - 240; s < ts + 240; s += 160) {
    const p = b.pa(s, near - 40, SEA + 1.4)
    b.at('blink', s).card(p[0], p[1], p[2], 0.8, 0.8, b.yaw(s), undefined, Math.round(s) % 320 ? '#30ff60' : '#ff3030')
  }
  // Palms on the shore before the float
  const palms = ['palm', 'palm-curved', 'palm-young'] as const
  for (let i = 0; i < 7; i++) {
    const s = ts - 450 + i * 48 + rand() * 16
    b.prop(palms[i % 3], s, 31 + rand() * 6, rand() * 6.28, 0.9 + rand() * 0.25)
  }
  // Fishing boats and moored ships in the bay beyond
  ships(b, rand, marks.junction + 300, marks.undersea[0] - 150, 150, 300, [[ts - 260, ts + 260]])
  billboard(b, art, 7600, -36, 1)
  b.prop('billboard-b', 7650, -36, Math.PI + 0.3)
}

export function build(b: Builder, art: SignSet) {
  gate(b, art)
  temple(b, art)
}
