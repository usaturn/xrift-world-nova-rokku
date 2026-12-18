// The Midnight Road (marks.cityEnd to the gate branch): Kisarazu lake and the river on the right, the hills with
// farmhouses, shrines, power lines and billboards on the left. Owner from phase 8 stage 1: north.
// The lake is road.ts's 'lake' zone (water from x 74) and the river its 'river' zone (water about x 170–240).
import { random } from '../../build'
import { SEA, marks } from '../course'
import { Builder, dim, groundAt } from '../road'
import type { SignSet } from '../signArt'
import { beacon, billboard, facade, lampPost, pick, pylons, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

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
  let n = 0
  for (let s = marks.cityEnd + 250; s < end; s += 180 + rand() * 260) {
    const bend = s > 1950 && s < 2450
    const x = -40 - rand() * (bend ? 60 : 110)
    const g = groundAt(s, x, b.y(s))
    if (n++ % 4 === 2) {
      shrine(b, s, x, g)
      continue
    }
    b.boxAt('solid', s, x, g - 0.5, 9, 5, 7, '#14161c')
    b.boxAt('solid', s, x, g + 4.5, 10, 0.6, 8, '#101216')
    b.boxAt('glow', s - 3.6, x + 1, g + 1.2, 2.4, 1.1, 0.05, dim(pick(rand, ['#ffcf8a', '#ffe0b0', '#ffb070']), 0.8))
    b.card('halo', s - 3.8, x + 1, g + 1.8 - b.y(s), 7, 4, '#2a2014')
  }
}

/** A small hillside shrine: a red torii, a stone lantern lit at dusk and the hall behind */
function shrine(b: Builder, s: number, x: number, g: number) {
  const red = '#c8321e'
  for (const dx of [-2.2, 2.2]) b.boxAt('solid', s - 5, x + dx, g - 0.3, 0.45, 4.8, 0.45, red)
  b.boxAt('solid', s - 5, x, g + 4.4, 6.4, 0.45, 0.7, red)
  b.boxAt('solid', s - 5, x, g + 3.6, 5, 0.3, 0.4, red)
  b.boxAt('solid', s + 2, x, g - 0.4, 5, 3.4, 4.4, '#1a1412')
  b.boxAt('solid', s + 2, x, g + 3, 6.4, 0.5, 5.6, '#221a16')
  b.boxAt('glow', s - 0.3, x, g + 1, 1.2, 1, 0.05, '#ff9a3c')
  const p = b.pa(s - 6.5, x + 3, g + 1.2)
  b.at('glow', s).card(p[0], p[1], p[2], 0.35, 0.35, b.yaw(s), undefined, '#ffb050')
  b.card('halo', s - 5, x, g + 2 - b.y(s), 9, 6, '#3a1a0c')
}

/** Kisarazu lake on the right: lamps along the lakeside path, and Yumeshima's lights out on the water */
function lake(b: Builder, art: SignSet) {
  const from = marks.cityEnd,
    to = marks.cityEnd + 700
  for (let s = from + 30; s < to + 60; s += 48) lampPost(b, s, 64, '#ffcf8a')
  // A railing along the shore
  b.wall('solid', from, to + 60, 70, 0.3, 1.2, '#2a2f38', 8)
  b.wall('glow', from, to + 60, 69.9, 1.05, 1.15, '#ffb86a', 8)
  // Yumeshima: a low island of hotels and a lit pier
  const mid = from + 360
  b.boxAt('solid', mid, 290, SEA - 1, 60, 2.6, 240, '#0e1116')
  for (let i = 0; i < 6; i++) {
    const s = mid - 100 + i * 40 + rand() * 12,
      x = 270 + rand() * 40,
      w = 14 + rand() * 10,
      h = 10 + rand() * 22
    b.boxAt('solid', s, x + w / 2, SEA + 1.5, w, h, 16, '#151821')
    facade(b, art, rand, s - 7, s + 7, x - 0.06, SEA + 3 - b.y(s), SEA + h - b.y(s), rand() < 0.7)
    if (h > 22) beacon(b, s, b.pa(s, x + w / 2, SEA + h + 3), 1.4)
  }
  // The pier lights and their reflections on the lake
  for (let s = mid - 110; s < mid + 120; s += 14) {
    const p = b.pa(s, 258, SEA + 2.4)
    b.at('glow', s).card(p[0], p[1], p[2], 0.5, 0.5, b.yaw(s), undefined, '#ffe0a8')
    b.flat('halo', s, 246, SEA + 0.3 - b.y(s), 22, 1.4, '#3a2a14')
  }
  b.card('halo', mid, 262, SEA + 14 - b.y(mid), 260, 40, '#141a28')
}

/** The river on the right: lamps along the embankment, small boats, windows on the far bank */
function river(b: Builder, art: SignSet) {
  const from = marks.cityEnd + 700,
    to = marks.gate.s - 600
  for (let s = from; s < to; s += 60) {
    const g = groundAt(s, 150, b.y(s))
    if (g < SEA + 0.5) continue
    b.boxAt('solid', s, 150, g, 0.25, 9, 0.25, '#4a505a')
    b.boxAt('glow', s, 150, g + 9, 1, 0.35, 1, '#ffc070')
    b.card('halo', s, 150, g + 9 - b.y(s), 8, 4.5, '#5a3e1c')
    b.flat('halo', s, 152, g + 0.06 - b.y(s), 14, 18, '#2a2010')
    // The lamp's streak on the water
    b.flat('halo', s, 180, SEA + 0.3 - b.y(s), 26, 1.6, '#3a2a14')
  }
  // Small boats moored on the river
  for (let s = from + 120; s < to; s += 200 + rand() * 240) {
    const x = 190 + rand() * 40,
      len = 6 + rand() * 6
    b.boxAt('solid', s, x, SEA - 0.4, 2.4, 1.2, len, '#14171d', 0.15)
    b.boxAt('solid', s + 0.5, x, SEA + 0.8, 1.8, 1.1, 2.4, '#1d2129', 0.15)
    const p = b.pa(s - len / 2, x, SEA + 2)
    b.at('glow', s).card(p[0], p[1], p[2], 0.4, 0.4, b.yaw(s), undefined, pick(rand, ['#ffe0a8', '#ff6a3c', '#9fe8ff']))
    b.card('halo', s, x, SEA + 0.3 - b.y(s), 3, 4, '#2a2418')
  }
  // Houses and flats on the far bank
  for (let s = from + 40; s < to; s += 26 + rand() * 40) {
    const x = 300 + rand() * 100
    const g = groundAt(s, x, b.y(s))
    if (g < SEA + 0.5) continue
    const w = 10 + rand() * 14,
      h = 6 + rand() * (rand() < 0.2 ? 30 : 12)
    b.boxAt('solid', s, x + 8, g - 0.5, 16, h + 0.5, w, '#12141b')
    facade(b, art, rand, s - w / 2 + 0.5, s + w / 2 - 0.5, x - 0.06, g + 1 - b.y(s), g + h - 0.5 - b.y(s), rand() < 0.8)
  }
}

export function build(b: Builder, art: SignSet) {
  midnight(b, art)
  lake(b, art)
  river(b, art)
}
