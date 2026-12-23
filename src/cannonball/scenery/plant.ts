// Past the base: the coast and the inlet, the hydrogen plant branch (marks.plantJunction, marks.plantSpur: a link
// road that climbs off the leftmost lane and crosses over the road to the right) and the plant beyond it: spherical
// tanks, refining towers and a flare stack with its flame. Owner from phase 8 stage 1: south (marks.plantSpur too).
import { random } from '../../build'
import { SEA, marks, road } from '../course'
import { Builder, gantry, spur, spurAt, spurLength, spurRoadAt, type SpurSpot } from '../road'
import type { SignSet } from '../signArt'
import { LEFT, RIGHT, pylons, ships, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(6606)

const pj = marks.plantJunction
/** Where the link road leaves the leftmost lane: distances "before the branch" count from here (design 8.7) */
const exit = marks.plantSpur[0][0]
/** Spherical hydrogen tanks (h2-tank.glb, 19 m across): one group before the link road lands, one after */
const tanks: [s: number, x: number, scale: number][] = [
  [pj - 30, 100, 1],
  [pj + 10, 150, 1.15],
  [pj + 50, 108, 0.85],
  [pj + 80, 190, 1.2],
  [pj + 20, 205, 0.9],
  [pj + 300, 120, 1.1],
  [pj + 345, 170, 0.95],
  [pj + 390, 125, 1.2],
  [pj + 430, 205, 1],
]
/** Refining towers (h2-tower.glb) and the flare stack (h2-flare.glb, 70 m) */
const towers: [s: number, x: number][] = [
  [pj + 200, 310],
  [pj + 330, 260],
]
const flare = { s: pj + 470, x: 250 }

export const beams: BeamSpot[] = [
  // Floodlights over the tank farm
  { mode: 'sky', s: pj + 60, x: 160, up: 2, tint: '#cfe6ff' },
]
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

/** Gantry 450 m before the link road with the junction diagram, and the exit sign and crash cushion at the gore */
function branch(b: Builder, art: SignSet) {
  const g = exit - 450
  gantry(b, g)
  b.card('sign', g - 0.4, -1.4, 5.4, 9, 3.6, '#ffffff', art.junction.plant)
  for (const x of [-5.2, 2.4]) {
    b.box('glow', g - 0.8, x, 7.3, 0.6, 0.12, 0.3, '#f4f7ff')
    b.card('halo', g - 0.9, x, 6.9, 2.4, 1.2, '#30363c')
  }
  // The gore where the link road's deck leaves the road edge
  const nose = exit + 105,
    nx = road.left - 1.1
  b.box('solid', nose, nx, 0, 1.1, 1.1, 2.2, '#c9a21e')
  for (let k = 0; k < 3; k++) b.box('solid', nose - 1.12, nx, 0.15 + k * 0.32, 1.12, 0.14, 0.02, '#141414')
  b.box('glow', nose - 1.15, nx, 1.2, 0.5, 0.12, 0.02, '#ffcc33')
  b.box('solid', nose - 3.2, nx, 0, 0.12, 2.6, 0.12, '#7a808a')
  b.card('sign', nose - 3.3, nx, 3.2, 2.2, 1.1, '#ffffff', art.gore.plant)
  for (let k = 0; k < 6; k++) b.flat('paint', nose - 5 - k * 6, road.left - 0.2 - k * 0.12, 0.04, 0.45, 2.6, '#c9c9b8')
}

function plant(b: Builder, art: SignSet) {
  spur(b, marks.plantSpur, { lamp: '#dff2ff' })
  // The plant gate on the link road, where it fades into the fog
  const d = spurLength(marks.plantSpur) - 70
  const here = spurRoadAt(marks.plantSpur, d, { s: 0, x: 0, up: 0 })
  const spot: SpurSpot = { x: 0, y: 0, z: 0, yaw: 0, s: 0 }
  spurAt(marks.plantSpur, d, spot)
  b.prop('toll', here.s, here.x, spot.yaw - b.yaw(here.s), 1, spot.y)
  b.card('sign', here.s - 12, here.x - 7, 2.2, 3.6, 1.8, '#ffffff', art.warning.plant, RIGHT)
  b.card('sign', here.s - 14, here.x, here.up + 7, 9, 2.25, '#ffffff', art.plant)
  // Spherical tanks with a work light on top, refining towers with their lit platforms, pipe runs between them
  for (const [s, x, k] of tanks) {
    b.prop('h2-tank', s, x, LEFT + rand() * 0.6, k)
    b.at('glow', s).card(...b.p(s, x, 26 * k), 0.8, 0.8, b.yaw(s), undefined, '#fff4d8')
    b.card('halo', s, x, 26 * k, 7, 5, '#3a3426')
    b.flat('halo', s, x - 14, 0.05, 30, 30, '#202a30')
  }
  for (let i = 0; i + 1 < 5; i++) {
    const [s0, x0] = tanks[i],
      [s1, x1] = tanks[i + 1]
    for (const up of [2.2, 3]) b.rod('solid', s0, b.p(s0, x0, up), b.p(s1, x1, up), 0.35, '#8a8f96', 6)
  }
  for (const [s, x] of towers) {
    b.prop('h2-tower', s, x, LEFT)
    for (const up of [14, 28, 42]) b.card('halo', s, x - 7, up, 34, 5, '#3a2c14', undefined, LEFT)
    b.at('blink', s).card(...b.p(s, x - 4, 56), 1.4, 1.4, b.yaw(s), undefined, '#ff2a1e')
  }
  // The flare stack: a steady flame with a wide orange glow, a red light on its platform
  b.prop('h2-flare', flare.s, flare.x, LEFT)
  const top = 70.5
  b.card('halo', flare.s, flare.x, top + 3, 9, 14, '#ffb050')
  b.card('halo', flare.s, flare.x, top + 2, 28, 30, '#5a2a08')
  b.card('glow', flare.s, flare.x, top + 1.6, 1.4, 3.2, '#fff0c0')
  b.at('blink', flare.s).card(...b.p(flare.s, flare.x, 68.4), 1.4, 1.4, b.yaw(flare.s), undefined, '#ff2a1e')
  b.flat('halo', flare.s, flare.x, 0.06, 120, 120, '#2a1406')
  // Reprocessing plants across the inlet (the old foundry GLB) and fishing boats in the bay before the branch
  b.prop('factory', pj - 260, 270, Math.PI / 2, 1.4, SEA + 1)
  b.prop('factory', pj - 120, 260, Math.PI / 2 + 0.4, 1.4, SEA + 1)
  ships(b, rand, marks.base[1] + 60, pj - 300, 160, 320)
}

export function build(b: Builder, art: SignSet) {
  pylons(b, marks.base[1] + 160, exit - 200, -78)
  branch(b, art)
  plant(b, art)
}
