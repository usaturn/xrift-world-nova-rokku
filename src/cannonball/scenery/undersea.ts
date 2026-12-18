// The Tateyama undersea tunnel (marks.undersea, the fortress event): portal buildings, the embankment lid over the
// shallow ends, the twin tubes under the harbour inlet (blue-white LEDs, emergency exits, fire cabinets, jet fans,
// water-depth boards), the ventilation towers and the outer breakwater's lighthouse. underseaCut tells CourseSky
// where to cut the sea surface so it never shows inside the tubes. Owner from phase 8 stage 1: south.
import { random } from '../../build'
import { SEA, marks, sample } from '../course'
import { Builder } from '../road'
import { DEPTHS, type SignSet } from '../signArt'
import { LEFT, ships, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

/** This module's own random numbers (see kit.ts) */
const rand = random(4404)

/** Lateral span of the tubes (our tube's left wall to the far tube's right wall) and their ceiling above the road */
const TUBE: [number, number] = [-10.4, 27.2]
const TOP = 7.2
/** portal.glb stands on the tubes' centre line: its opening spans x ±20.25 and 9 m up, its faces are 6 m either side */
const PORTAL = { x: (TUBE[0] + TUBE[1]) / 2, half: 6 }
/** The embankment lid over the ends where the tube's roof is above the sea, a little wider than the tubes */
const LID: [number, number] = [-16, 33]

/**
 * The tunnel's footprint on the sea surface (course-local xz): centre, unit direction from the east portal to the
 * west portal, and half its length and width (m). CourseSky discards the sea inside this rectangle
 */
export const underseaCut = (() => {
  const mid = (TUBE[0] + TUBE[1]) / 2
  const f = { x: 0, y: 0, z: 0, yaw: 0 }
  const at = (s: number): [number, number] => {
    sample(s, f)
    return [f.x + Math.cos(f.yaw) * mid, f.z - Math.sin(f.yaw) * mid]
  }
  const a = at(marks.undersea[0]),
    c = at(marks.undersea[1])
  const len = Math.hypot(c[0] - a[0], c[1] - a[1])
  return {
    centre: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] as [number, number],
    axis: [(c[0] - a[0]) / len, (c[1] - a[1]) / len] as [number, number],
    half: [len / 2 + 2, 23] as [number, number],
  }
})()

/** A second, smaller ventilation tower across the tunnel from marks.ventTower */
const vent2 = { s: marks.ventTower.s + 320, x: -marks.ventTower.x, scale: 0.7 }

export const beams: BeamSpot[] = [
  // The breakwater lighthouse: two opposed beams turning slowly
  { mode: 'spin', s: marks.lighthouse.s, x: marks.lighthouse.x, up: SEA + 23, absolute: true, tint: '#fff2c8' },
]
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

function tubes(b: Builder, art: SignSet) {
  const [a, c] = marks.undersea
  const pairs = [
    [TUBE[0], 7.9],
    [9.5, TUBE[1]],
  ] as const
  for (const [l, r] of pairs) {
    b.wall('solid', a, c, l, 0, TOP, '#3c414a', 8)
    b.wall('solid', a, c, r, r < 9 ? 0.9 : 0, TOP, '#3c414a', 8)
    b.strip('solid', a, c, l, TOP, r, TOP, '#202329', 8)
  }
  // White tiled dado on our tube, a cable tray and a blue-white LED line along the crown
  b.wall('solid', a, c, TUBE[0] + 0.02, 0.9, 3.4, '#9aa6b2', 8)
  b.wall('solid', a, c, 7.88, 0.9, 3.4, '#9aa6b2', 8)
  b.wall('solid', a, c, TUBE[0] + 0.03, 3.4, 3.55, '#5b6672', 8)
  b.wall('solid', a, c, 7.87, 3.4, 3.55, '#5b6672', 8)
  b.strip('glow', a, c, -1.35, TOP - 0.02, -1.05, TOP - 0.02, '#bfe4ff', 8)
  // LED lamps on both walls of our tube, and dimmer ones in the other
  for (let s = a + 2; s < c; s += 4) {
    for (const x of [TUBE[0] + 0.1, 7.8]) {
      b.box('glow', s, x, 5.5, 0.15, 0.2, 2.6, '#dff2ff')
      b.card('halo', s, x, 5.5, 2.6, 1.6, '#1c3a52', undefined, x < 0 ? LEFT : -LEFT)
    }
    if (Math.round((s - a) / 4) % 3 === 0) b.flat('halo', s, -1.2, 0.05, 20, 14, '#14283a')
    if (Math.round((s - a) / 4) % 2 === 0) b.box('glow', s, TUBE[1] - 0.1, 5.5, 0.15, 0.2, 1.7, '#9fc4e0')
  }
  // Emergency exits (green) with their board every 200 m, fire cabinets (red), jet fans in pairs every 100 m
  for (let s = a + 50, k = 1; s < c; s += 50, k++) {
    b.box('glow', s, TUBE[0] + 0.1, 0.3, 0.1, 2.2, 1.1, '#32ff7a')
    b.box('solid', s, TUBE[0] + 0.05, 0.3, 0.12, 2.3, 1.3, '#1b3a26')
    b.box('glow', s + 25, TUBE[0] + 0.1, 1.2, 0.1, 0.6, 0.5, '#ff3030')
    b.card('halo', s + 25, TUBE[0] + 0.2, 1.5, 1.6, 1.4, '#3a0c0c', undefined, -LEFT)
    if (k % 4 === 0) {
      b.box('solid', s, TUBE[0] + 1.4, 4.75, 0.08, 1.3, 0.08, '#59606c')
      b.card('sign', s, TUBE[0] + 1.4, 4.3, 2.4, 0.9, '#ffffff', art.emergency)
      b.card('halo', s - 0.1, TUBE[0] + 1.4, 4.3, 3.6, 2, '#0c3a1c')
    }
    if (k % 2 === 0) for (const x of [-4.5, 1.5]) jetFan(b, s + 20, x)
  }
  // Water depth over the road every 50 m, on boards that stand out from the left wall (nearest of DEPTHS)
  for (let s = a + 35; s < c; s += 50) {
    const depth = SEA - b.y(s)
    if (depth < 2) continue
    let k = 0
    for (let i = 1; i < DEPTHS.length; i++) if (Math.abs(DEPTHS[i] - depth) < Math.abs(DEPTHS[k] - depth)) k = i
    b.box('solid', s, TUBE[0] + 1.55, 4.15, 0.08, 1.1, 0.08, '#59606c')
    b.card('sign', s, TUBE[0] + 1.55, 3.4, 2.8, 1.4, '#ffffff', art.depth[k])
    b.card('halo', s - 0.1, TUBE[0] + 1.55, 3.4, 4.2, 2.6, '#0c2440')
  }
  // Portals: a face up to 13 m round the tubes with the opening's lit edge, and portal.glb framing them
  const face = '#474c56'
  for (const s of [a, c]) {
    const quad = (x0: number, x1: number, u0: number, u1: number) => b.quad('solid', s, b.p(s, x0, u0), b.p(s, x1, u0), b.p(s, x1, u1), b.p(s, x0, u1), face)
    quad(-40, TUBE[0], 0, 13)
    quad(TUBE[1], 60, 0, 13)
    quad(7.9, 9.5, 0.9, TOP)
    quad(TUBE[0], TUBE[1], TOP, 13)
    b.box('glow', s - 0.1, (TUBE[0] + 7.9) / 2, TOP + 0.1, 18.3, 0.12, 0.1, '#bfe4ff')
    b.prop('portal', s, PORTAL.x, s === a ? Math.PI : 0, 1, b.y(s))
  }
  // The name board on the east portal's lintel, lit from below
  const front = a - PORTAL.half - 0.35
  b.card('sign', front, PORTAL.x, 10.9, 15, 3.3, '#ffffff', art.undersea)
  b.card('halo', front - 0.2, PORTAL.x, 10.6, 24, 7, '#16324f')
  for (const dx of [-5, 0, 5]) b.box('glow', front - 0.3, PORTAL.x + dx, 9.05, 0.8, 0.18, 0.3, '#eaf6ff')
  // "No signal ahead" on the left before the east portal
  const warn = a - 300
  b.box('solid', warn + 0.3, -12.4, 0, 0.3, 3.4, 0.3, '#5a606a')
  b.card('sign', warn, -12.4, 4.2, 6.4, 1.6, '#ffffff', art.noSignal)
  b.card('halo', warn - 0.2, -12.4, 4.2, 9, 3.6, '#3a2a06')
}

/** A jet fan hung from the crown: a 4 m drum, 1.2 m across, on two hangers */
function jetFan(b: Builder, s: number, x: number) {
  const up = 6.2
  b.rod('solid', s, b.p(s - 2, x, up), b.p(s + 2, x, up), 0.6, '#2f343c', 10)
  for (const ds of [-2.02, 2.02]) b.card('solid', s + ds, x, up, 1.05, 1.05, '#0d0f13')
  for (const ds of [-1.2, 1.2]) b.box('solid', s + ds, x, up + 0.5, 0.12, TOP - up - 0.5, 0.12, '#4a515c')
  b.box('glow', s - 2.05, x, up - 0.62, 0.5, 0.05, 0.05, '#ff9a3a')
}

/**
 * Over the ends of the tubes, where their roof is still above the sea, an embankment covers them (flat top, sides
 * down into the water) with marker lamps along its edges. Where the roof is under water the sea is cut out above the
 * tubes (CourseSky), so a dark water plane just under the surface hides them from outside.
 */
function lid(b: Builder) {
  const [a, c] = marks.undersea
  const step = 8
  const top = (s: number) => Math.max(b.y(s) + TOP + 0.4, SEA + 0.4)
  for (let s = a; s < c - 0.01; s += step) {
    const e = Math.min(s + step, c)
    const covered = b.y(s) + TOP > SEA || b.y(e) + TOP > SEA
    if (covered) {
      const ts = top(s),
        te = top(e)
      b.quad('solid', s, b.pa(s, LID[0], ts), b.pa(s, LID[1], ts), b.pa(e, LID[1], te), b.pa(e, LID[0], te), '#0d1015')
      for (const x of LID) b.quad('solid', s, b.pa(s, x, ts), b.pa(e, x, te), b.pa(e, x, SEA - 1), b.pa(s, x, SEA - 1), '#14181e')
      if (Math.round((s - a) / step) % 5 === 0) for (const x of LID) b.at('glow', s).card(...b.pa(s, x, ts + 0.5), 0.5, 0.5, b.yaw(s), undefined, x < 0 ? '#ff5a3a' : '#5aff7a')
    } else {
      b.quad('solid', s, b.pa(s, LID[0], SEA - 0.25), b.pa(s, LID[1], SEA - 0.25), b.pa(e, LID[1], SEA - 0.25), b.pa(e, LID[0], SEA - 0.25), '#050a17')
    }
  }
}

function harbourMouth(b: Builder) {
  const [a, c] = marks.undersea
  // The lighthouse at the end of the outer breakwater (the beams are in `beams`), its entrance light flashing red
  const { s, x } = marks.lighthouse
  b.prop('lighthouse', s, x, -Math.PI / 2, 1.1, SEA)
  b.card('halo', s, x, SEA + 21 - b.y(s), 16, 16, '#4a3a18', undefined, LEFT)
  b.boxAt('solid', s + 140, x, SEA - 1, 7, 3.2, 260, '#272b31')
  for (let k = s + 30; k < s + 270; k += 30) b.at('glow', k).card(...b.pa(k, x + 3.6, SEA + 2.6), 0.35, 0.35, b.yaw(k), undefined, '#ffd9a0')
  b.at('blink', s + 268).card(...b.pa(s + 268, x, SEA + 6), 1.4, 1.4, b.yaw(s), undefined, '#ff2a1e')
  b.boxAt('solid', s + 268, x, SEA + 2.2, 1.2, 3.6, 1.2, '#c8ccd2')
  // Ventilation towers over the bay (portal.glb's cousin: vent.glb), their red aviation lights on the top corners
  for (const v of [{ ...marks.ventTower, scale: 1 }, vent2]) {
    b.prop('vent', v.s, v.x, v.x > 0 ? LEFT : -LEFT, v.scale, SEA - 1)
    const h = SEA - 1 + 43.3 * v.scale,
      r = 5.1 * v.scale
    for (const [ds, dx] of [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ])
      b.at('blink', v.s).card(...b.pa(v.s + ds, v.x + dx, h), 1.5, 1.5, b.yaw(v.s), undefined, '#ff2a1e')
    b.card('halo', v.s, v.x, h - b.y(v.s), 22 * v.scale, 14 * v.scale, '#3a1210', undefined, v.x > 0 ? LEFT : -LEFT)
  }
  // Boats waiting in the bay on the harbour side, away from the tunnel's line
  ships(b, rand, a - 250, c - 60, 110, 300)
}

export function build(b: Builder, art: SignSet) {
  tubes(b, art)
  lid(b)
  harbourMouth(b)
}
