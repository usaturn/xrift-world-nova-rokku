// Boso-Minami International Airport: the garrison fence on the left (marks.garrison), the runway, approach lights
// and landing aircraft (marks.airport), the goal arch at L, then the terminal: the departures deck over the road
// and the car park entrance that closes the run-out. Flight paths for Flights.tsx live here too.
// Owner from phase 8 stage 1: south (marks.airport too).
// Stage 0 placeholder: the old goal arch and the run-out's closed tube, a fence and floodlights.
import { random } from '../../build'
import { marks, road } from '../course'
import { Builder } from '../road'
import type { SignSet } from '../signArt'
import { L, fence, floodlight, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(7707)

export const beams: BeamSpot[] = []
export const radars: RadarSpot[] = []
export const rabbits: Rabbit[] = []

function goal(b: Builder, art: SignSet) {
  const s = L,
    l = road.left - 1.4,
    r = road.median + 0.2
  // The goal arch: two posts and a beam; the "XYZ" banner hanging under it is AR
  for (const x of [l, r]) {
    b.box('solid', s, x, 0, 1.8, 13, 1.8, '#151219')
    for (const dx of [-0.92, 0.92]) b.box('glow', s - 0.5, x + dx, 0.3, 0.1, 12.4, 0.1, '#ffcc33')
    b.card('halo', s - 1, x, 6, 6, 15, '#4a3810')
  }
  b.box('solid', s, (l + r) / 2, 10.6, r - l + 1.8, 2.4, 1.8, '#151219')
  b.card('arSign', s - 0.95, (l + r) / 2, 7.6, 18, 4.5, '#ffffff', art.goal)
  for (const [x0, x1, u0, u1] of [
    [l + 1.2, r - 1.2, 10.2, 10.35],
    [l + 1.2, r - 1.2, 5.0, 5.15],
  ] as const)
    b.quad('ar', s - 0.95, b.p(s - 0.95, x0, u0), b.p(s - 0.95, x1, u0), b.p(s - 0.95, x1, u1), b.p(s - 0.95, x0, u1), '#ffcc33')
  b.card('halo', s - 1.2, (l + r) / 2, 8.3, 32, 12, '#3a2a08')
  for (let k = 0; k < 24; k++) b.card('blink', s - 0.95, l + (k * (r - l)) / 23, 12.1, 0.35, 0.35, k % 2 ? '#ffcc33' : '#3ff6ff')
  for (let k = 0; k < 14; k++)
    for (let j = 0; j < 3; j++) b.flat('paint', s - 1.2 + j * 1.2, -7.8 + k * 1.2, 0.025, 1.2, 1.2, (k + j) % 2 ? '#f0f0f0' : '#121212')
}

/** The end of the run-out: a car park entrance under the terminal, a short tube closed by a black end */
function carPark(b: Builder, art: SignSet) {
  const t = marks.airport.terminal + 10,
    top = 7.4
  const face = '#3e434c'
  const quad = (x0: number, x1: number, u0: number, u1: number, col = face) => b.quad('solid', t, b.p(t, x0, u0), b.p(t, x1, u0), b.p(t, x1, u1), b.p(t, x0, u1), col)
  quad(-40, -10.4, 0, 16)
  quad(27.2, 60, 0, 16)
  quad(7.9, 9.5, 0.9, top)
  quad(-10.4, 27.2, top, 16)
  for (const [l0, r0] of [
    [-10.4, 7.9],
    [9.5, 27.2],
  ]) {
    b.wall('solid', t, t + 60, l0, 0, top, '#2a2e35', 10)
    b.wall('solid', t, t + 60, r0, 0, top, '#2a2e35', 10)
    b.strip('solid', t, t + 60, l0, top, r0, top, '#17191e', 10)
    b.quad('solid', t + 60, b.p(t + 60, l0, 0), b.p(t + 60, r0, 0), b.p(t + 60, r0, top), b.p(t + 60, l0, top), '#05060a')
    for (let k = t + 3; k < t + 58; k += 4) for (const x of [l0 + 0.1, r0 - 0.1]) b.box('glow', k, x, 5.5, 0.12, 0.18, 1.6, '#eef4ff')
  }
  b.card('sign', t - 0.2, -1.2, 10.2, 9.6, 2.4, '#ffffff', art.terminal)
  b.strip('solid', t - 2, t + 70, -60, 16, 60, 16, '#0a0c10', 18)
}

function grounds(b: Builder) {
  // The garrison and airfield fence on the left
  const from = marks.garrison[0] - 200
  fence(b, from, L + 40, -36)
  // Palms in front of the terminal
  const palms = ['palm', 'palm-curved', 'palm-young'] as const
  for (let i = 0; i < 6; i++) b.prop(palms[i % 3], L + 20 + i * 44, -24 - (i % 2) * 3, rand() * 6.28, 0.95)
  // Apron floodlights
  for (let s = from + 80; s < L + 400; s += 160) floodlight(b, s, -42, 32, '#eef4ff')
}

export function build(b: Builder, art: SignSet) {
  goal(b, art)
  carPark(b, art)
  grounds(b)
}
