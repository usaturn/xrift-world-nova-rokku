// The Tateyama undersea tunnel (marks.undersea, the fortress event): portals, the twin tubes under the harbour
// inlet, the ventilation tower and the outer breakwater's lighthouse. underseaCut tells CourseSky where to cut
// the sea surface so it never shows inside the tubes. Owner from phase 8 stage 1: south.
// Stage 0 placeholder: the old Shiosai tunnel's tube, moved onto marks.undersea (it follows the road's dip).
import { random } from '../../build'
import { SEA, marks, sample } from '../course'
import { Builder } from '../road'
import type { SignSet } from '../signArt'
import { LEFT, RIGHT, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

/** This module's own random numbers (see kit.ts) */
const rand = random(4404)
void rand

/** Lateral span of the tube that the sea surface must not enter (our tube's left wall to the far tube's right wall) */
const TUBE: [number, number] = [-10.4, 27.2]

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

export const beams: BeamSpot[] = [
  // The breakwater lighthouse: two opposed beams turning slowly
  { mode: 'spin', s: marks.lighthouse.s, x: marks.lighthouse.x, up: SEA + 23, absolute: true, tint: '#fff2c8' },
]
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

function tubes(b: Builder, art: SignSet) {
  const [a, c] = marks.undersea
  const top = 7.2
  const pairs = [
    [TUBE[0], 7.9],
    [9.5, TUBE[1]],
  ] as const
  for (const [l, r] of pairs) {
    b.wall('solid', a, c, l, 0, top, '#3c414a', 8)
    b.wall('solid', a, c, r, r < 9 ? 0.9 : 0, top, '#3c414a', 8)
    b.strip('solid', a, c, l, top, r, top, '#202329', 8)
  }
  // White tiled dado on our tube
  b.wall('solid', a, c, TUBE[0] + 0.02, 0.9, 3.4, '#9aa6b2', 8)
  b.wall('solid', a, c, 7.88, 0.9, 3.4, '#9aa6b2', 8)
  // LED lamps on both walls of our tube, and dimmer ones in the other
  for (let s = a + 2; s < c; s += 4) {
    for (const x of [TUBE[0] + 0.1, 7.8]) {
      b.box('glow', s, x, 5.5, 0.15, 0.2, 2.6, '#dff2ff')
      b.card('halo', s, x, 5.5, 2.6, 1.6, '#1c3a52', undefined, x < 0 ? LEFT : RIGHT)
    }
    if (Math.round((s - a) / 4) % 3 === 0) b.flat('halo', s, -1.2, 0.05, 20, 14, '#14283a')
    if (Math.round((s - a) / 4) % 2 === 0) b.box('glow', s, TUBE[1] - 0.1, 5.5, 0.15, 0.2, 1.7, '#9fc4e0')
  }
  // Emergency exits (green) and fire cabinets (red), jet fans every 100 m
  for (let s = a + 50; s < c; s += 50) {
    b.box('glow', s, TUBE[0] + 0.1, 1.4, 0.1, 0.5, 1.1, '#32ff7a')
    b.box('glow', s + 25, TUBE[0] + 0.1, 1.2, 0.1, 0.6, 0.5, '#ff3030')
    if (Math.round((s - a) / 50) % 2 === 0) for (const x of [-4.5, 1.5]) b.box('solid', s + 20, x, top - 1.6, 1.6, 1.4, 3.4, '#2b2f36')
  }
  // Portals: faces up to 13 m with the opening's lit edge; the name board over the east one
  const face = '#474c56'
  for (const s of [a, c]) {
    const quad = (x0: number, x1: number, u0: number, u1: number) => b.quad('solid', s, b.p(s, x0, u0), b.p(s, x1, u0), b.p(s, x1, u1), b.p(s, x0, u1), face)
    quad(-40, TUBE[0], 0, 13)
    quad(TUBE[1], 60, 0, 13)
    quad(7.9, 9.5, 0.9, top)
    quad(TUBE[0], TUBE[1], top, 13)
    b.box('glow', s - 0.1, (TUBE[0] + 7.9) / 2, top + 0.1, 18.3, 0.12, 0.1, '#bfe4ff')
  }
  b.card('sign', a - 0.2, -1.2, 9.6, 9.6, 2.1, '#ffffff', art.undersea)
  // "No signal ahead" on the left before the east portal
  const warn = a - 300
  b.box('solid', warn + 0.3, -12.4, 0, 0.3, 3.4, 0.3, '#5a606a')
  b.card('sign', warn, -12.4, 4.2, 6.4, 1.6, '#ffffff', art.noSignal)
}

function harbourMouth(b: Builder) {
  // The lighthouse on the outer breakwater (the beams are in `beams`)
  const { s, x } = marks.lighthouse
  b.prop('lighthouse', s, x, -Math.PI / 2, 1.1, SEA)
  b.card('halo', s, x, SEA + 21 - b.y(s), 16, 16, '#4a3a18', undefined, LEFT)
  // Until the ventilation tower's GLB arrives: a plain cylinder with an aviation light
  const v = marks.ventTower
  b.at('solid', v.s).rod(b.pa(v.s, v.x, SEA - 1), b.pa(v.s, v.x, SEA + 40), 9, '#2c3138', 12)
  b.at('blink', v.s).card(...b.pa(v.s, v.x, SEA + 41.5), 1.6, 1.6, b.yaw(v.s), undefined, '#ff2a1e')
}

export function build(b: Builder, art: SignSet) {
  tubes(b, art)
  harbourMouth(b)
}
