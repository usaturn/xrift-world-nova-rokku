// Past the base: the coast and the inlet, the hydrogen plant branch (marks.plantJunction, marks.plantSpur: a link
// road that climbs off the leftmost lane and crosses over the road to the right) and the plant beyond it.
// Owner from phase 8 stage 1: south (marks.plantSpur too).
// Stage 0 placeholder: the link road, the plant gate booth and the reused factory GLB across the inlet.
import { random } from '../../build'
import { SEA, marks } from '../course'
import { Builder, spur, spurAt, spurLength, spurRoadAt, type SpurSpot } from '../road'
import type { SignSet } from '../signArt'
import { RIGHT, ships, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(6606)

export const beams: BeamSpot[] = []
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

function plant(b: Builder, art: SignSet) {
  const pj = marks.plantJunction
  spur(b, marks.plantSpur)
  // The plant gate on the link road, where it fades into the fog
  const d = spurLength(marks.plantSpur) - 70
  const here = spurRoadAt(marks.plantSpur, d, { s: 0, x: 0, up: 0 })
  const spot: SpurSpot = { x: 0, y: 0, z: 0, yaw: 0, s: 0 }
  spurAt(marks.plantSpur, d, spot)
  b.prop('toll', here.s, here.x, spot.yaw - b.yaw(here.s), 1, spot.y)
  b.card('sign', here.s - 12, here.x - 7, 2.2, 3.6, 1.8, '#ffffff', art.warning.plant, RIGHT)
  b.card('sign', here.s - 14, here.x, here.up + 7, 9, 2.25, '#ffffff', art.plant)
  // Reprocessing plants across the inlet (the old foundry GLB, until the hydrogen plant's own arrive)
  b.prop('factory', pj - 260, 270, Math.PI / 2, 1.4, SEA + 1)
  b.prop('factory', pj - 120, 260, Math.PI / 2 + 0.4, 1.4, SEA + 1)
  // Fishing boats in the bay between the base and the branch
  ships(b, rand, marks.base[1] + 60, pj - 300, 160, 320)
}

export function build(b: Builder, art: SignSet) {
  plant(b, art)
}
