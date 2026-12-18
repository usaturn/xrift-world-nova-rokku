// Out of the undersea tunnel: Tateyama harbour on the right (marks.port: quay cranes, a gantry crane over the road,
// containers, ships), then the Tateyama base behind its fence (marks.base: watch towers, hangars, control tower,
// radar, tanks, the gate at marks.baseGate). Owner from phase 8 stage 1: south.
// Stage 0 placeholder: the old port() and base() moved onto the new marks.
import { random } from '../../build'
import { SEA, marks, road } from '../course'
import { Builder } from '../road'
import type { SignSet } from '../signArt'
import { RIGHT, beacon, containers, fence, floodlight, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(5505)

const [baseFrom, baseTo] = marks.base
/** Watch towers on the base fence (x 36): their searchlights sweep the grounds */
const towers = [baseFrom + 60, baseFrom + 360, baseFrom + 660, baseFrom + 960]
const radar = { s: baseFrom + 500, x: 140, up: 24 }

export const beams: BeamSpot[] = [
  ...towers.map((s): BeamSpot => ({ mode: 'sweep', s, x: 36, up: 15.6 })),
  { mode: 'sky', s: baseFrom + 50, x: 95, up: 2, tint: '#bcd8ff' },
  { mode: 'sky', s: baseFrom + 550, x: 120, up: 2, tint: '#bcd8ff' },
]
export const radars: RadarSpot[] = [radar]
export const rabbits: Rabbit[] = []

function harbour(b: Builder, art: SignSet) {
  const [a, c] = marks.port
  containers(b, rand, a + 80, c - 20, 33, 60)
  // Ship-to-shore cranes on the quay (GLB, booms over the water) and a gantry crane over the road
  for (let s = a + 60; s < c; s += 100) {
    b.prop('crane', s, 70, 0)
    beacon(b, s, b.p(s, 100.5, 33), 1.3)
    beacon(b, s, b.p(s, 64, 45.5), 1.3)
    for (const x of [80, 94]) {
      b.box('glow', s, x, 30.6, 1.2, 0.3, 1.2, '#fff2d8')
      b.card('halo', s, x, 29.5, 8, 6, '#3c3626')
    }
  }
  const over = a + 240
  b.prop('crane-b', over, 0, 0)
  for (const x of [-4, 6, 16]) b.flat('halo', over, x, 0.06, 14, 18, '#3a2a12')
  beacon(b, over, b.p(over, -14, 45.5), 1.3)
  // Container ships alongside (GLB, 200 m)
  for (const s of [a + 140, a + 360]) {
    b.prop('ship', s, 140, Math.PI / 2, 1, SEA - 4.6)
    beacon(b, s, b.pa(s + 92, 140, SEA + 38), 1.2)
    b.card('halo', s, 126, SEA + 14 - b.y(s), 200, 26, '#16202c', undefined, RIGHT)
  }
  for (let s = a + 120; s < c; s += 160) for (const x of [-12.8, 29]) floodlight(b, s, x, 32, '#fff1d6')
  b.card('sign', a + 180, road.left - 1.5, 4.2, 9, 2.25, '#ffffff', art.port)
  b.box('solid', a + 180.3, road.left - 1.5, 0, 0.3, 3.1, 0.3, '#5a606a')
}

function base(b: Builder, art: SignSet) {
  b.prop('radar', baseFrom + 110, 118, Math.PI / 2, 1.2)
  for (const [s, x, turn] of [
    [baseFrom + 30, 52, 0.2],
    [baseFrom + 42, 58, 0.15],
    [marks.baseGate - 60, 50, Math.PI - 0.2],
  ])
    b.prop('apc', s, x, turn)
  fence(b, baseFrom, baseTo, 31.6, art.warning.base)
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
  // Hangars, control tower, radar mast, fuel tanks and yard lights
  for (let s = baseFrom + 120; s < baseTo - 60; s += 230) {
    const x = 110 + rand() * 40
    b.box('solid', s, x, -0.1, 50, 16, 40, '#262a30')
    b.quad('solid', s, b.p(s - 20, x - 25, 15.9), b.p(s + 20, x - 25, 15.9), b.p(s + 20, x, 22), b.p(s - 20, x, 22), '#2f343c')
    b.quad('solid', s, b.p(s - 20, x + 25, 15.9), b.p(s + 20, x + 25, 15.9), b.p(s + 20, x, 22), b.p(s - 20, x, 22), '#2a2e35')
    b.quad('glow', s, b.p(s - 14, x - 25.06, 0), b.p(s + 14, x - 25.06, 0), b.p(s + 14, x - 25.06, 3.2), b.p(s - 14, x - 25.06, 3.2), '#8a6a3a')
    b.flat('halo', s, x - 34, 0.05, 30, 40, '#3a2a12')
    for (let k = 0; k < 3; k++) b.box('solid', s - 10 + k * 9, x - 40, 0, 3, 2.6, 6.5, '#2c3326')
  }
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
  for (let s = baseFrom + 60; s < baseTo; s += 200) floodlight(b, s, 62)
}

export function build(b: Builder, art: SignSet) {
  harbour(b, art)
  base(b, art)
}
