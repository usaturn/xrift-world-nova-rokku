// Boso-Minami International Airport: the garrison behind its fence on the left (marks.garrison: gate, hangars,
// parked transports, a tilt-rotor, radar, watch towers), the runway and its lights off to the left, the approach
// lights crossing the road on a truss at marks.airport.approach, the goal arch at L, then the terminal: the forecourt
// canopy, the departures deck over the road and the car park entrance that closes the run-out.
// The runway geometry (runwayTurn, glide, runway, onApproach) and the airfield lights (fieldLights) are read by
// Flights.tsx, which flies the aircraft and draws those lights. Owner from phase 8 stage 1: south (marks.airport too).
import { random } from '../../build'
import { marks, road } from '../course'
import { Builder } from '../road'
import type { SignSet } from '../signArt'
import { L, LEFT, RIGHT, beacon, fence, floodlight, lineAt, type BeamSpot, type Rabbit, type RadarSpot } from './kit'

const rand = random(7707)

const { approach } = marks.airport
/** The runway's heading from the road's forward direction (rad, + = left): landings cross the road from the right */
export const runwayTurn = (marks.airport.runwayAngle * Math.PI) / 180
/** Glide path: height over the road where it crosses (m) and its slope (3°) */
export const glide = { cross: 30, slope: Math.tan((3 * Math.PI) / 180) }
/** The runway on the approach line: its threshold's distance from the crossing, its length and width (m) */
export const runway = { threshold: 290, length: 1500, width: 45 }
/** Height of the glide path `u` m past the crossing (0 on the runway) */
export const glideAt = (u: number) => Math.max(0, glide.cross - glide.slope * u)

/**
 * A point `u` m along the approach line from where it crosses the road (+ toward the runway), `off` m to its side
 * (+ toward the terminal), in road terms. The road is nearly straight round the airport, so lineAt holds
 */
export function onApproach(u: number, off = 0): [s: number, x: number] {
  const [s, x] = lineAt(approach, 0, runwayTurn, u)
  return off ? lineAt(s, x, runwayTurn - Math.PI / 2, off) : [s, x]
}

/** A steady airfield light, drawn by Flights.tsx as a glowing point: road terms, colour and size (m) */
export type FieldLight = { s: number; x: number; up: number; col: string; size: number }

const T = runway.threshold,
  HALF = runway.width / 2
/** Lights hung over the road from the truss, elsewhere on short posts */
const overRoad = (x: number) => x > road.left - 5 && x < road.right + 5
const TRUSS = 9.6

/** Runway edge, centre line, threshold, touchdown zone, PAPI, taxiway edges and the approach light bars */
export const fieldLights: FieldLight[] = (() => {
  const out: FieldLight[] = []
  const add = (u: number, off: number, col: string, size: number, up = 0.4) => {
    const [s, x] = onApproach(u, off)
    out.push({ s, x, up, col, size })
  }
  for (let o = -HALF; o <= HALF + 0.01; o += 3) add(T - 1, o, '#3dff6a', 1.8)
  for (let u = T; u <= T + runway.length; u += 60) for (const o of [-HALF, HALF]) add(u, o, '#fff2d6', 1.6)
  for (let u = T + 15; u < T + runway.length; u += 30) add(u, 0, '#eef6ff', 1.1)
  for (let u = T + 60; u <= T + 600; u += 60) for (const o of [-6.5, -5, -3.5, 3.5, 5, 6.5]) add(u, o, '#ffffff', 0.9)
  ;['#ff3030', '#ff3030', '#ffffff', '#ffffff'].forEach((col, i) => add(T + 300, -HALF - 12 - i * 9, col, 2.2, 1))
  for (let u = T - 40; u <= T + 1200; u += 60) for (const o of [168.5, 191.5]) add(u, o, '#3a6bff', 1.1)
  // Approach lights: a 5-light bar every 30 m out to 600 m, a crossbar at 300 m (the one over the road)
  for (let d = 30; d <= 600; d += 30) {
    const w = d === 300 ? 15 : 6
    for (let o = -w; o <= w + 0.01; o += 3) {
      const [s, x] = onApproach(T - d, o)
      out.push({ s, x, up: overRoad(x) ? TRUSS - 0.4 : 1.5, col: '#fff6dc', size: 1.7 })
    }
  }
  return out
})()

const [gFrom, gTo] = marks.garrison
const gGate = gFrom + 40
const towers = [gFrom + 200, gTo - 10]
const radar = { s: gTo - 70, x: -110, up: 20 }
const atc = { s: L + 220, x: -215 }

export const beams: BeamSpot[] = [
  // Garrison watch towers sweep the airfield side; sky beams over the garrison
  ...towers.map((s): BeamSpot => ({ mode: 'sweep', s, x: -46, up: 15.6, turn: Math.PI / 2 })),
  { mode: 'sky', s: gFrom + 200, x: -140, up: 2, tint: '#cfe0ff' },
  { mode: 'sky', s: gTo - 120, x: -150, up: 2, tint: '#cfe0ff' },
  // The airport beacon on the control tower: green and white turning opposite each other
  { mode: 'spin', s: atc.s, x: atc.x, up: 64, tint: '#7dff8a', tint2: '#ffffff' },
]
export const radars: RadarSpot[] = [radar]
/** The approach lights' "rabbit": a flash running toward the runway twice a second */
export const rabbits: Rabbit[] = [
  {
    points: Array.from({ length: 20 }, (_, i) => {
      const [s, x] = onApproach(T - 600 + i * 30)
      return [s, x, overRoad(x) ? TRUSS - 0.6 : 1.9] as const
    }),
    rate: 2,
    size: 3,
    tint: '#f4fbff',
  },
]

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
function carPark(b: Builder) {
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
  // P for parking over the entrance, the car park's roof beyond
  b.box('glow', t - 0.3, -1.2, 9.2, 2.2, 2.2, 0.1, '#2f7dff')
  b.box('glow', t - 0.35, -1.2, 9.5, 1.2, 1.6, 0.1, '#e8f2ff')
  b.strip('solid', t - 2, t + 70, -60, 16, 60, 16, '#0a0c10', 18)
}

/** The departures deck: a glazed walkway and kerb deck over the road just before the run-out ends */
function deck(b: Builder, art: SignSet) {
  const s0 = L + 400,
    s1 = L + 420,
    x0 = -80,
    x1 = 32,
    under = 8,
    top = 9.5
  b.strip('solid', s0, s1, x0, under, x1, under, '#1a1d23', 10)
  b.strip('solid', s0, s1, x0, top, x1, top, '#23272e', 10)
  for (const s of [s0, s1]) b.quad('solid', s, b.p(s, x0, under), b.p(s, x1, under), b.p(s, x1, top), b.p(s, x0, top), '#2a2e35')
  // Fluorescent tubes under the deck, pillars clear of the carriageways
  for (let x = -8; x < 26; x += 4) for (const s of [s0 + 5, s0 + 15]) b.box('glow', s, x, under - 0.12, 0.25, 0.08, 3, '#eef6ff')
  b.flat('halo', s0 + 10, 4, 0.05, 36, 26, '#2c3440')
  for (const x of [road.left - 2.4, road.median, road.right + 1.6]) for (const s of [s0 + 4, s1 - 4]) b.box('solid', s, x, 0, 1.2, under, 1.2, '#3a3f47')
  // The glazed walkway on top, its glass lit from inside, a cyan line along its roof
  const glassTop = 13.6
  for (let x = -40; x < x1; x += 4) b.card('sign', s0 - 0.05, x + 2, (top + glassTop) / 2, 4, glassTop - top, '#ffffff', art.glass[Math.floor(x / 4) % 2 ? 1 : 0])
  b.strip('solid', s0, s1, -40, glassTop, x1, glassTop, '#20242b', 10)
  b.box('glow', s0 - 0.1, (x1 - 40) / 2, glassTop, x1 + 40, 0.2, 0.1, '#3ff6ff')
  b.card('halo', s0 - 0.5, (x1 - 40) / 2, (top + glassTop) / 2, 80, 14, '#1a2a3a')
  // Hanging boards over our lanes: departures, and the airport's name above the walkway
  b.card('sign', s0 - 0.3, -1.2, 6.9, 6.4, 1.6, '#ffffff', art.terminal)
  b.card('sign', s0 - 0.3, 8.6, glassTop + 2.1, 18, 3.4, '#ffffff', art.airport)
  b.card('halo', s0 - 0.6, 8.6, glassTop + 2.1, 26, 7, '#16243a')
}

/** The terminal buildings (terminal.glb), the control tower, parked airliners with baggage tugs, the forecourt */
function terminal(b: Builder, art: SignSet) {
  b.prop('terminal', L + 330, -110, RIGHT)
  b.prop('terminal', L + 120, -290, RIGHT + 0.2, 0.8)
  b.card('sign', L + 330, -80, 32, 26, 4.9, '#ffffff', art.airport, LEFT - 0.5)
  b.card('halo', L + 330, -82, 32, 40, 10, '#16263c', undefined, LEFT - 0.5)
  // Forecourt: a canopy over the kerb with lit strips underneath, on pillars
  const c0 = L + 250,
    c1 = L + 395
  b.strip('solid', c0, c1, -15, 6.5, -36, 6.5, '#262a31', 15)
  for (let s = c0 + 6; s < c1; s += 12) {
    b.box('glow', s, -18, 6.38, 0.3, 0.1, 8, '#fff2dc')
    b.box('glow', s, -30, 6.38, 0.3, 0.1, 8, '#fff2dc')
    b.flat('halo', s, -24, 0.05, 20, 14, '#3a3426')
  }
  for (let s = c0 + 10; s < c1; s += 24) for (const x of [-16, -35]) b.box('solid', s, x, 0, 0.6, 6.5, 0.6, '#4a515c')
  b.wall('glow', c0, c1, -14.95, 6.0, 6.25, '#3ff6ff', 15)
  // The control tower with its red light (the airport beacon turns in `beams`)
  b.prop('atc', atc.s, atc.x, RIGHT)
  beacon(b, atc.s, b.p(atc.s, atc.x, 62.8), 1.6)
  b.card('halo', atc.s, atc.x, 48, 24, 8, '#12343c', undefined, LEFT)
  // Airliners at remote stands, noses toward the second terminal, tugs beside them
  for (const [s, x, id, turn] of [
    [L - 40, -200, 'jet', LEFT],
    [L + 120, -205, 'jet-b', LEFT - 0.15],
  ] as const) {
    b.prop(id, s, x, turn)
    b.flat('halo', s, x, 0.05, 70, 60, '#262c34')
    b.at('glow', s).card(...b.p(s - 19.7, x, 6), 0.5, 0.5, b.yaw(s), undefined, '#ff2a1e')
    b.at('glow', s).card(...b.p(s + 19.7, x, 6), 0.5, 0.5, b.yaw(s), undefined, '#30ff70')
  }
  for (const [s, x, turn] of [
    [L - 12, -182, 0.4],
    [L + 92, -184, -0.3],
    [L + 150, -186, 1.2],
  ])
    b.prop('tug', s, x, turn)
  // Apron floodlights round the stands
  for (const [s, x] of [
    [L - 80, -160],
    [L + 60, -165],
    [L + 180, -170],
  ])
    floodlight(b, s, x, 30, '#eef4ff')
}

/** The runway and taxiway surfaces with their markings, and the truss that carries the approach lights over the road */
function airfield(b: Builder) {
  const at = (u: number, off: number, up: number) => {
    const [s, x] = onApproach(u, off)
    return b.p(s, x, up)
  }
  const patch = (kind: 'solid' | 'paint', u0: number, u1: number, o0: number, o1: number, up: number, col: string) => {
    const [s] = onApproach((u0 + u1) / 2, (o0 + o1) / 2)
    b.quad(kind, s, at(u0, o0, up), at(u0, o1, up), at(u1, o1, up), at(u1, o0, up), col)
  }
  for (let u = T - 20; u < T + runway.length; u += 150) patch('solid', u, Math.min(u + 150, T + runway.length), -HALF - 2, HALF + 2, 0.02, '#15171c')
  for (let u = T - 50; u < T + 1220; u += 150) patch('solid', u, u + 150, 168, 192, 0.02, '#14161a')
  // Threshold stripes, centre line dashes, touchdown zone blocks
  for (let o = -HALF + 3; o < HALF - 2; o += 3.6) if (Math.abs(o) > 2.5) patch('paint', T + 6, T + 40, o, o + 1.8, 0.05, '#aab0b8')
  for (let u = T + 60; u < T + runway.length - 60; u += 60) patch('paint', u, u + 30, -0.45, 0.45, 0.05, '#8a9098')
  for (const o of [-9, 7]) patch('paint', T + 150, T + 210, o, o + 2, 0.05, '#8a9098')
  // The truss over the road on the approach line: two box girders on four posts, cross members at each bar
  const ua = -38,
    ub = 18
  for (const off of [-7, 7]) {
    for (const up of [TRUSS, TRUSS + 1.2]) b.rod('solid', approach, at(ua, off, up), at(ub, off, up), 0.12, '#4a515c', 4)
    for (let u = ua; u < ub; u += 4) b.rod('solid', approach, at(u, off, TRUSS), at(u + 4, off, TRUSS + 1.2), 0.06, '#4a515c', 3)
    for (const u of [ua, ub]) b.rod('solid', approach, at(u, off, -0.1), at(u, off, TRUSS + 1.2), 0.3, '#3a3f47', 6)
  }
  b.rod('solid', approach, at(-10, -15.5, TRUSS), at(-10, 15.5, TRUSS), 0.12, '#4a515c', 4)
  b.rod('solid', approach, at(-40, -7, TRUSS), at(-40, 7, TRUSS), 0.12, '#4a515c', 4)
  // Short posts and cross bars for the approach light bars off the road
  for (let d = 30; d <= 600; d += 30) {
    const u = T - d,
      w = d === 300 ? 15 : 6
    const [, x] = onApproach(u)
    if (overRoad(x) || d > 450) continue
    b.rod('solid', approach, at(u, -w, 1.5), at(u, w, 1.5), 0.05, '#59606c', 3)
    b.rod('solid', approach, at(u, 0, -0.1), at(u, 0, 1.5), 0.08, '#59606c', 3)
  }
}

/** The garrison: fence with its gate, hangars, parked transports and a tilt-rotor, radar, watch towers */
function garrison(b: Builder, art: SignSet) {
  const from = gFrom - 200
  fence(b, from, gGate - 20, -36, art.warning.garrison)
  fence(b, gGate + 20, L + 40, -36, art.warning.garrison)
  b.prop('basegate', gGate, -50, RIGHT)
  b.strip('solid', gGate - 9, gGate + 9, road.left, 0.01, -42, 0.01, '#1b1e25', 6)
  b.prop('jeep', gGate + 15, -40, RIGHT - 0.35)
  b.at('blink', gGate + 15).card(...b.p(gGate + 15, -40, 2.6), 0.5, 0.5, b.yaw(gGate), undefined, '#ff3030')
  b.at('glow', gGate + 15).card(...b.p(gGate + 15.2, -40, 2.6), 0.4, 0.4, b.yaw(gGate), undefined, '#3070ff')
  b.prop('apc', gGate - 28, -44, -0.2)
  for (const [s, x] of [
    [gFrom + 160, -165],
    [gFrom + 340, -180],
  ]) {
    b.prop('hangar', s, x, RIGHT)
    b.flat('halo', s, x + 44, 0.05, 30, 50, '#3a3020')
    for (const ds of [-28.3, 28.3]) b.card('halo', s + ds, x + 35, 19, 5, 5, '#5a1410', undefined, LEFT)
  }
  b.prop('cargo', gFrom + 250, -255, RIGHT + 0.3)
  b.prop('cargo', gTo - 40, -240, RIGHT - 0.2)
  for (const [s, x] of [
    [gFrom + 250, -255],
    [gTo - 40, -240],
  ])
    b.flat('halo', s, x, 0.05, 60, 60, '#20262e')
  // The tilt-rotor on its pad, edge lights round it
  const pad = { s: gFrom + 90, x: -105 }
  b.prop('vtol', pad.s, pad.x, RIGHT + 0.5)
  b.flat('paint', pad.s, pad.x, 0.03, 30, 30, '#22262b')
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    b.at('glow', pad.s).card(...b.p(pad.s + Math.sin(a) * 15, pad.x + Math.cos(a) * 15, 0.3), 0.35, 0.35, b.yaw(pad.s), undefined, '#ffcc33')
  }
  // Radar mast (the dish turns in Beacons) and the watch towers by the fence
  for (const [ds, dx] of [
    [-2.5, -2.5],
    [2.5, -2.5],
    [2.5, 2.5],
    [-2.5, 2.5],
  ])
    b.rod('solid', radar.s, b.p(radar.s + ds, radar.x + dx, 0), b.p(radar.s + ds * 0.4, radar.x + dx * 0.4, radar.up), 0.25, '#4a515c', 3)
  for (const s of towers) {
    for (const [ds, dx] of [
      [-1.8, -1.8],
      [1.8, -1.8],
      [1.8, 1.8],
      [-1.8, 1.8],
    ])
      b.rod('solid', s, b.p(s + ds, -46 + dx, 0), b.p(s + ds * 0.6, -46 + dx * 0.6, 12), 0.15, '#4a515c', 3)
    b.box('solid', s, -46, 12, 4.2, 3, 4.2, '#2c3038')
    b.box('glow', s - 2.12, -46, 13, 3.4, 1, 0.04, '#9fd7ff')
    b.box('solid', s, -46, 15, 5, 0.4, 5, '#1d2026')
  }
}

function grounds(b: Builder) {
  // Palms in front of the terminal
  const palms = ['palm', 'palm-curved', 'palm-young'] as const
  for (let i = 0; i < 6; i++) b.prop(palms[i % 3], L + 20 + i * 44, -24 - (i % 2) * 3, rand() * 6.28, 0.95)
  // Apron floodlights along the fence
  for (let s = gFrom - 120; s < L + 240; s += 160) if (Math.abs(s - gGate) > 30) floodlight(b, s, -42, 32, '#eef4ff')
}

export function build(b: Builder, art: SignSet) {
  goal(b, art)
  carPark(b)
  deck(b, art)
  terminal(b, art)
  airfield(b)
  garrison(b, art)
  grounds(b)
}
