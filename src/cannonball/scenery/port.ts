// Out of the undersea tunnel: Tateyama harbour on the right (marks.port: quay cranes, a gantry crane over the road,
// containers, ships), then the Tateyama base behind its fence (marks.base: watch towers, hangars, control tower,
// radar, fuel tanks and the gate at marks.baseGate with its short access road). Owner from phase 8 stage 1: south.
import { random } from '../../build'
import { SEA, marks, road } from '../course'
import { Builder } from '../road'
import type { SignSet } from '../signArt'
import { LEFT, RIGHT, beacon, containers, fence, floodlight, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(5505)

/** The quay starts just past the west portal (the tunnel ends inside marks.port) */
const quay: [number, number] = [Math.max(marks.port[0], marks.undersea[1] + 30), marks.port[1]]
const [baseFrom, baseTo] = marks.base
const gate = marks.baseGate
/** The base fence on the right, with the gate's gap in it */
const FENCE_X = 31.6
/** Watch towers on the base fence (x 36): their searchlights sweep the grounds */
const towers = [baseFrom + 60, baseFrom + 360, baseFrom + 760, baseFrom + 960]
const radar = { s: baseFrom + 500, x: 140, up: 24 }
/** Hangars (hangar.glb) with their doors toward the road */
const hangars = [
  { s: baseFrom + 150, x: 140 },
  { s: baseFrom + 740, x: 150 },
  { s: baseFrom + 880, x: 128 },
]

export const beams: BeamSpot[] = [
  ...towers.map((s): BeamSpot => ({ mode: 'sweep', s, x: 36, up: 15.6 })),
  { mode: 'sky', s: baseFrom + 50, x: 95, up: 2, tint: '#bcd8ff' },
  { mode: 'sky', s: gate + 40, x: 120, up: 2, tint: '#bcd8ff' },
  // The gate's floodlit towers (basegate.glb's two watch towers)
  { mode: 'sweep', s: gate - 13, x: 52, up: 25, turn: Math.PI / 2 + 0.6, tint: '#e8f0ff' },
]
export const radars: RadarSpot[] = [radar]
export const rabbits: Rabbit[] = []

function harbour(b: Builder, art: SignSet) {
  const [a, c] = quay
  // Three loading areas with open views of the bay at the portal and between the stacks.
  const middle = (a + c) / 2
  containers(b, rand, a + 260, a + 440, 33, 60)
  containers(b, rand, middle, middle + 240, 33, 60)
  containers(b, rand, c - 300, c - 60, 33, 60)
  // Ship-to-shore cranes on the quay (GLB, booms over the water) and a gantry crane over the road
  for (const s of [a + 40, a + 160, a + 330, middle - 60, middle + 60, middle + 190, c - 280, c - 160]) {
    b.prop('crane', s, 70, 0)
    beacon(b, s, b.p(s, 100.5, 33), 1.3)
    beacon(b, s, b.p(s, 64, 45.5), 1.3)
    for (const x of [80, 94]) {
      b.box('glow', s, x, 30.6, 1.2, 0.3, 1.2, '#fff2d8')
      b.card('halo', s, x, 29.5, 8, 6, '#3c3626')
    }
  }
  const over = a + 190
  b.prop('crane-b', over, 0, 0)
  for (const x of [-4, 6, 16]) b.flat('halo', over, x, 0.06, 14, 18, '#3a2a12')
  beacon(b, over, b.p(over, -14, 45.5), 1.3)
  // Container ships (GLB, 200 m long, 30 m wide): one per berth and one at anchor. Their hulls must end
  // before marks.port[1] - 70, where the ground starts rising into the base (road.ts zoneKeys, BLEND)
  for (const [s, x] of [
    [a + 80, 140],
    [a + 160, 176],
    [middle, 140],
    [c - 220, 140],
  ]) {
    b.prop('ship', s, x, Math.PI / 2, 1, SEA - 4.6)
    beacon(b, s, b.pa(s + 92, x, SEA + 38), 1.2)
    b.card('halo', s, x - 14, SEA + 14 - b.y(s), 200, 26, '#16202c', undefined, RIGHT)
  }
  for (let s = a + 40; s < c; s += 160) for (const x of [-12.8, 29]) floodlight(b, s, x, 32, '#fff1d6')
  b.card('sign', a + 60, road.left - 1.5, 4.2, 9, 2.25, '#ffffff', art.port)
  b.box('solid', a + 60.3, road.left - 1.5, 0, 0.3, 3.1, 0.3, '#5a606a')
}

/** The base gate (basegate.glb) facing the road, a short access road to it over the verge, its name board */
function baseGate(b: Builder, art: SignSet) {
  b.prop('basegate', gate, 50, LEFT)
  b.strip('solid', gate - 9, gate + 9, road.right, 0.01, 42, 0.01, '#1b1e25', 6)
  for (const ds of [-8.6, 8.6]) b.strip('paint', gate + ds - 0.08, gate + ds + 0.08, road.right, 0.03, 42, 0.03, '#747b88', 1)
  for (const x of [30, 36]) b.flat('halo', gate, x, 0.06, 12, 20, '#3a3424')
  // Name board on posts at the corner of the access road, turned toward drivers coming along the road
  const at = gate - 16
  for (const dx of [-2.6, 2.6]) b.box('solid', at + 0.3, 33 + dx, 0, 0.25, 3.4, 0.25, '#4a515c')
  b.card('sign', at, 33, 4.4, 8, 2, '#ffffff', art.baseGate, -0.35)
  b.card('halo', at - 0.2, 33, 4.4, 12, 4.5, '#232a20', undefined, -0.35)
  // Vehicles parked at the gate: an armoured carrier and a checkpoint jeep (jeep.glb), roof lights on
  b.prop('apc', gate - 30, 44, Math.PI - 0.25)
  b.prop('jeep', gate + 15, 39, LEFT + 0.35)
  b.at('blink', gate + 15).card(...b.p(gate + 15, 39, 2.6), 0.5, 0.5, b.yaw(gate), undefined, '#ff3030')
  b.at('glow', gate + 15).card(...b.p(gate + 15.2, 39, 2.6), 0.4, 0.4, b.yaw(gate), undefined, '#3070ff')
}

function base(b: Builder, art: SignSet) {
  b.prop('radar', baseFrom + 110, 118, Math.PI / 2, 1.2)
  for (const [s, x, turn] of [
    [baseFrom + 30, 52, 0.2],
    [baseFrom + 42, 58, 0.15],
  ])
    b.prop('apc', s, x, turn)
  fence(b, baseFrom, gate - 20, FENCE_X, art.warning.base)
  fence(b, gate + 20, baseTo, FENCE_X, art.warning.base)
  // Watch towers (the searchlights are in `beams`)
  for (const s of towers) {
    for (const [ds, dx] of [
      [-1.8, -1.8],
      [1.8, -1.8],
      [1.8, 1.8],
      [-1.8, 1.8],
    ])
      b.rod('solid', s, b.p(s + ds, 36 + dx, 0), b.p(s + ds * 0.6, 36 + dx * 0.6, 12), 0.15, '#4a515c', 3)
    b.box('solid', s, 36, 12, 4.2, 3, 4.2, '#2c3038')
    b.box('glow', s - 2.12, 36, 13, 3.4, 1, 0.04, '#9fd7ff')
    b.box('solid', s, 36, 15, 5, 0.4, 5, '#1d2026')
  }
  // Hangars (GLB) with their aprons lit, a few trucks lined up in front
  for (const h of hangars) {
    b.prop('hangar', h.s, h.x, LEFT)
    b.flat('halo', h.s, h.x - 44, 0.05, 30, 50, '#3a3020')
    for (const ds of [-28.3, 28.3]) b.card('halo', h.s + ds, h.x - 35, 19, 5, 5, '#5a1410', undefined, LEFT)
    for (let k = 0; k < 3; k++) b.box('solid', h.s - 12 + k * 10, h.x - 52, 0, 3, 2.6, 6.5, '#2c3326', 0.1)
  }
  // Control tower, radar mast, fuel tanks and yard lights
  const ct = baseFrom + 250
  b.box('solid', ct, 125, -0.1, 10, 30, 10, '#2d3139')
  b.box('glow', ct, 125, 30, 12, 5, 12, '#7fd4ff')
  b.box('solid', ct, 125, 35, 13, 0.8, 13, '#1d2026')
  beacon(b, ct, b.p(ct, 125, 38), 1.4)
  const rs = radar.s
  for (const [ds, dx] of [
    [-2.5, -2.5],
    [2.5, -2.5],
    [2.5, 2.5],
    [-2.5, 2.5],
  ])
    b.rod('solid', rs, b.p(rs + ds, radar.x + dx, 0), b.p(rs + ds * 0.4, radar.x + dx * 0.4, radar.up), 0.25, '#4a515c', 3)
  for (const ds of [-9, 9]) b.at('solid', ct + ds).rod(b.p(ct + 120 + ds, 170, -0.1), b.p(ct + 120 + ds, 170, 10), 8, '#3a3f47', 12)
  for (let s = baseFrom + 60; s < baseTo; s += 200) if (Math.abs(s - gate) > 30) floodlight(b, s, 62)
}

export function build(b: Builder, art: SignSet) {
  harbour(b, art)
  baseGate(b, art)
  base(b, art)
}
