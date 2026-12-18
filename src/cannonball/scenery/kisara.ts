// Kisara Tatara and the city link road (s < marks.cityEnd): the hideout, the street blocks and the night market,
// the elevated expressway and the AR Ferris wheel. Owner from phase 8 stage 1: north.
import { random } from '../../build'
import { course, hideout, marks, road } from '../course'
import { Builder, dim } from '../road'
import type { SignSet } from '../signArt'
import { LEFT, RIGHT, building, neon, pick, verticalSign, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(1101)

/** VIVA Haraiso's AR Ferris wheel over the Kisara rooftops (the ring turns in Beacons.tsx) */
export const wheel = { s: 470, x: -26, up: 66, radius: 30 }

export const beams: BeamSpot[] = []
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

function garage(b: Builder, art: SignSet) {
  const { back, front, left: l, right: r, height: h, terminal } = hideout
  const wall = '#26232a'
  b.wall('solid', back, front, l, 0, h, wall, 5)
  b.wall('solid', back, front, r, 0, h, wall, 5)
  b.strip('solid', back, front, l, h, r, h, '#1c1a20', 5)
  b.quad('solid', back, b.p(back, l, 0), b.p(back, r, 0), b.p(back, r, h), b.p(back, l, h), '#1e1b22')
  // Lintel over the shutter (the shutter itself moves, see Hideout.tsx), and the outside face
  b.quad('solid', front, b.p(front, l, 5.5), b.p(front, r, 5.5), b.p(front, r, h), b.p(front, l, h), '#2a262e')
  for (const x of [l - 0.5, r + 0.5]) b.box('solid', front, x, 0, 1, h + 0.4, 1, '#34303a')
  b.box('solid', front + 0.3, (l + r) / 2, h, r - l + 2, 0.5, 0.8, '#34303a')
  // Floor markings: the car's bay and the spot for the return terminal
  const g = course.garage
  for (const dx of [-1.6, 1.6]) b.strip('paint', g.s - 3, g.s + 3, g.x + dx - 0.07, 0.02, g.x + dx + 0.07, 0.02, '#c9a640', 3)
  b.flat('paint', terminal.s, terminal.x, 0.02, 2.4, 2.4, '#1e4a5a')
  b.box('glow', terminal.s, terminal.x, h - 0.5, 1.6, 0.12, 1.6, '#bfefff')
  b.flat('halo', terminal.s, terminal.x, 0.05, 6, 6, '#24424e')
  // The gang's sign over the door, read from the car
  b.card('sign', front - 0.5, (l + r) / 2, 6.25, 7.4, 1.4, '#ffffff', art.garage)
  b.card('halo', front - 0.7, (l + r) / 2, 6.25, 13, 3.6, '#5a2a0a')
  // How to drive, floating between the car and the shutter (AR)
  b.card('arSign', -15, g.x - 1.5, 2.3, 5.6, 1.97, '#ffffff', art.controls)
  // Work lights, a graffiti tag, tyres and tool chests
  for (let s = back + 5; s < front; s += 8)
    for (const x of [-6.5, 0, 4.5]) {
      b.box('glow', s, x, h - 0.4, 0.3, 0.12, 2.6, '#e9f4ff')
      b.flat('halo', s, x, 0.05, 9, 9, '#2c3440')
    }
  b.card('sign', -36, l + 0.06, 3.2, 7, 2.9, '#ffffff', art.tag, LEFT)
  for (let i = 0; i < 6; i++) b.box('solid', -46 + i * 1.1, l + 0.8, 0, 1.1, 0.6 + (i % 3) * 0.6, 1.1, '#121214')
  for (const s of [-46, -38, -22]) b.box('solid', s, r - 0.8, 0, 1.2, 1.4, 2.6, '#7a1c1c')
  b.box('glow', -30, r - 0.15, 2.5, 0.05, 0.4, 6, '#ff7a1a')
  // Start gate at s = 40: the three lamps are animated in Hideout.tsx
  const sg = 40,
    gl = road.left - 0.8,
    gr = road.median
  for (const x of [gl, gr]) b.box('solid', sg, x, 0, 0.6, 8.2, 0.6, '#1d1a22')
  b.box('solid', sg, (gl + gr) / 2, 7.4, gr - gl + 0.6, 1.2, 0.8, '#1d1a22')
  b.card('sign', sg - 0.45, (gl + gr) / 2, 9.0, 7.2, 1.6, '#ffffff', art.start)
  b.box('solid', sg + 0.3, (gl + gr) / 2, 8.1, 7.6, 1.8, 0.2, '#16141a')
}

function kisara(b: Builder, art: SignSet) {
  const from = -260,
    to = marks.cityEnd - 60
  // Blocks on both sides; taller toward the middle of the district
  for (const side of [-1, 1]) {
    const setback = side < 0 ? 16.5 : 32
    // Narrow neon shop buildings (GLB) stand in gaps kept in the street front
    const slots = (side < 0 ? [70, 330, 610, 880, 1180, 1450] : [210, 520, 1000, 1300]).map((c) => [c - 4, c + 4])
    for (const [a] of slots) b.prop('shop', a + 4, side * (setback + 3.4), side < 0 ? -Math.PI / 2 : Math.PI / 2)
    let s = from
    while (s < to) {
      let w = 10 + rand() * 16
      const slot = slots.find(([a, c]) => s < c && s + w > a)
      if (slot) {
        w = slot[0] - s
        if (w < 5) {
          s = slot[1] + 1
          continue
        }
      }
      const mid = 1 - Math.abs((s - 650) / 900)
      const h = 9 + rand() * 18 + Math.max(0, mid) * 26 * rand()
      if (!(side < 0 && s > -40 && s < 10)) building(b, art, rand, s, w, side, setback + rand() * 3, 14 + rand() * 12, h, -0.1)
      // A second, taller row behind (not on the inside of the right-hand bend, where the boxes would overlap)
      const inside = side > 0 && s > 250 && s < 700
      if (rand() < 0.6 && !inside) building(b, art, rand, s + 2, w * 0.8, side, setback + 30 + rand() * 10, 16, h + 10 + rand() * 30, -0.1)
      if (rand() < 0.55) verticalSign(b, art, rand, s + w * 0.3, side * (setback - 0.9), 7 + rand() * 5)
      if (rand() < 0.35) {
        const k = Math.floor(rand() * art.banner.length)
        b.card('sign', s + w / 2, side * (setback - 0.2), 4.6, 6.4, 1.6, '#ffffff', art.banner[k], side < 0 ? LEFT : RIGHT)
      }
      s += w + 1 + rand() * 3
      if (slot) s = slot[1] + 1
    }
  }
  // Neon sign towers on the right pavement and wooden poles along the left
  for (const s of [150, 470, 800, 1140, 1450]) b.prop('holo', s, 29.4, Math.PI / 2)
  for (const s of [40, 260, 470, 690, 940, 1210, 1460]) b.prop('pole', s, -15.2, -Math.PI / 2)
  // The foundry the district is named after, smoking behind the blocks
  b.prop('factory', 760, -300, -Math.PI / 2 + 0.3, 1.2)
  // Holographic billboards over the rooftops
  const holos: [number, number, number, number][] = [
    [120, -34, 30, 0],
    [420, 48, 34, 1],
    [760, -40, 38, 2],
    [1100, 52, 30, 4],
    [1320, -30, 26, 1],
    [1560, 46, 28, 6],
  ]
  holos.push([wheel.s - 40, -46, 34, 5])
  for (const [s, x, up, k] of holos) {
    b.card('holo', s, x, up, 20, 11.25, '#ffffff', art.holo[k])
    b.box('solid', s + 0.4, x, 0, 0.8, up - 5.6, 0.8, '#1b1e25')
  }
  // Night market stalls along the left pavement
  let stall = 0
  for (let s = 24; s < marks.cityEnd - 100; s += 9 + rand() * 7) {
    if (stall++ % 9 === 4) {
      // A proper yatai (GLB) every few stalls, still under the bulb string
      b.prop('yatai', s, -12.4, -Math.PI / 2)
      for (let i = 0; i < 5; i++) b.card('glow', s + 2 + i * 1.3, -10.1, 2.9 - Math.sin((i / 4) * Math.PI) * 0.35, 0.12, 0.12, pick(rand, neon))
      continue
    }
    const tarp = dim(pick(rand, ['#c0283c', '#2860c0', '#2fa050', '#c09028', '#8c38c0', '#28a0a0']), 0.42)
    b.box('solid', s, -12.6, 0, 2.2, 0.9, 3, pick(rand, ['#2a2124', '#232831', '#30291f']))
    b.quad('solid', s, b.p(s - 1.9, -10.3, 2.7), b.p(s + 1.9, -10.3, 2.7), b.p(s + 1.9, -14.6, 2.3), b.p(s - 1.9, -14.6, 2.3), tarp)
    for (let i = 0; i < 4; i++) b.box('solid', s - 1 + i * 0.6, -12.4, 0.9, 0.5, 0.25 + rand() * 0.3, 0.45, dim(pick(rand, neon), 0.5))
    const bulb = pick(rand, ['#ffd08a', '#ffb070', '#bfefff'])
    b.box('glow', s, -11.4, 2.2, 0.25, 0.25, 0.25, bulb)
    b.card('halo', s, -11.4, 2.1, 3.4, 2.4, dim(bulb, 0.8))
    b.flat('halo', s, -12, 0.05, 6, 6, dim(bulb, 0.35))
    // String of small bulbs to the next stall
    for (let i = 0; i < 5; i++) b.card('glow', s + 2 + i * 1.3, -10.1, 2.9 - Math.sin((i / 4) * Math.PI) * 0.35, 0.12, 0.12, pick(rand, neon))
    if (rand() < 0.2) verticalSign(b, art, rand, s + 1, -10.4, 4.4)
  }
}

function elevated(b: Builder, art: SignSet) {
  const [a, c] = marks.elevated
  const l = -12.8,
    r = 29.8,
    low = 12,
    top = 13.6
  b.strip('solid', a, c, l, low, r, low, '#121419', 8)
  b.strip('solid', a, c, l, top + 1.1, r, top + 1.1, '#15171c', 8)
  for (const x of [l, r]) {
    b.wall('solid', a, c, x, low, top + 1.1, '#262a32', 8)
    for (let s = a; s < c; s += 6) b.card('glow', s, x - Math.sign(x) * 0.05, top + 0.6, 0.22, 0.22, '#ffb347')
  }
  // Deck ends, so the deck reads as a slab from far away
  for (const s of [a, c]) b.quad('solid', s, b.p(s, l, low), b.p(s, r, low), b.p(s, r, top + 1.1), b.p(s, l, top + 1.1), '#22252c')
  let n = 0
  for (let s = a + 10; s < c; s += 36, n++) {
    for (const [x, w] of [
      [-11.6, 1.6],
      [road.median, 2],
      [28.6, 1.6],
    ] as const)
      b.box('solid', s, x, 0, w, low, w, '#2c3038')
    b.box('solid', s, (l + r) / 2, low - 1.5, r - l, 1.5, 2.2, '#24272e')
    if (n % 2 === 0) verticalSign(b, art, rand, s - 1.3, road.median, 6.5)
    if (n % 5 === 2) b.card('sign', s - 1.2, -2, low - 0.75, 7.6, 1.9, '#ffffff', art.banner[n % art.banner.length])
  }
  // Fluorescent tubes under the deck light the lanes below
  for (let s = a + 28; s < c; s += 18)
    for (const x of [-3.6, 3.6, 13.8, 21]) {
      b.box('glow', s, x, low - 0.3, 0.7, 0.1, 2.4, '#cfe9ff')
      b.flat('halo', s, x, 0.05, 11, 13, '#3a4a5c')
    }
}

export function build(b: Builder, art: SignSet) {
  garage(b, art)
  kisara(b, art)
  elevated(b, art)
}
