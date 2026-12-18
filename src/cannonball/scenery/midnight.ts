// The Midnight Road (marks.cityEnd to the gate branch): Kisarazu lake and the river on the right, the hills with
// farmhouses, shrines, power lines and billboards on the left. Owner from phase 8 stage 1: north.
// Stage 0 placeholder: the old midnight() moved here; the lake and the river banks are still to be built.
import { random } from '../../build'
import { marks } from '../course'
import { Builder, dim, groundAt } from '../road'
import type { SignSet } from '../signArt'
import { billboard, pick, pylons, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(2202)

export const beams: BeamSpot[] = []
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

function midnight(b: Builder, art: SignSet) {
  const end = marks.gate.s - 600
  pylons(b, marks.cityEnd + 150, end, -78)
  let k = 0
  for (const s of [2100, 2700, 3350, 3900, 4550]) billboard(b, art, s, -26, k++)
  b.prop('billboard', 2150, -34, Math.PI + 0.35)
  b.prop('billboard-b', 4380, -30, Math.PI + 0.35)
  // Farmhouses and shrines up on the hill (closer in on the inside of the left-hand bend at 1950–2450)
  for (let s = marks.cityEnd + 250; s < end; s += 180 + rand() * 260) {
    const bend = s > 1950 && s < 2450
    const x = -40 - rand() * (bend ? 60 : 110)
    const g = groundAt(s, x, b.y(s))
    b.boxAt('solid', s, x, g - 0.5, 9, 5, 7, '#14161c')
    b.boxAt('glow', s - 3.6, x + 1, g + 1.2, 2.4, 1.1, 0.05, dim(pick(rand, ['#ffcf8a', '#ffe0b0', '#ffb070']), 0.8))
    b.card('halo', s - 3.8, x + 1, g + 1.8 - b.y(s), 7, 4, '#2a2014')
  }
}

export function build(b: Builder, art: SignSet) {
  midnight(b, art)
}
