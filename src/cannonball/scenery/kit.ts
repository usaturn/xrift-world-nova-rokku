// Shared parts for the scenery modules. Everything is placed in road terms (s along the centerline, x across it,
// height above the road) through the Builder. Each module draws its own random numbers (random(seed) from
// ../../build), so a change in one module does not shuffle another's layout: pass that generator in.
// Phase 8 rule: after the skeleton, modules only append to this file.
import type { XYZ } from '../../build'
import { SEA, length } from '../course'
import { Builder, dim, groundAt } from '../road'
import type { SignSet } from '../signArt'

export type Rand = () => number

export const L = length
/** `turn` for a card or prop facing the right / left of the road */
export const RIGHT = -Math.PI / 2,
  LEFT = Math.PI / 2

export const pick = <T>(r: Rand, list: readonly T[]) => list[Math.floor(r() * list.length)]
export const neon = ['#3ff6ff', '#ff2bd6', '#ffcc33', '#b46bff', '#ff4f6e', '#7dff8a', '#ff7a1a']

// ---------------------------------------------------------------------------
// Moving lights read by Beacons.tsx. Modules export arrays of these, filled when the module loads (not inside
// build()), and scenery/index.ts joins them.
// ---------------------------------------------------------------------------

/**
 * A searchlight beam. 'sweep' swings low over the ground (watch towers), 'sky' sweeps the sky (gates, bases),
 * 'spin' is a pair of opposed beams turning round (lighthouses, the airport beacon).
 */
export type BeamSpot = {
  mode: 'sky' | 'sweep' | 'spin'
  s: number
  x: number
  /** Height of the lamp above the road, or the absolute height with `absolute` */
  up: number
  absolute?: boolean
  tint?: string
  /** 'spin': colour of the opposite beam (default `tint`) */
  tint2?: string
  /** Direction the beam swings around, from the road's forward direction (rad, + = left). Default: sweep -π/2, sky 0 */
  turn?: number
}

/** A turning radar dish on a mast: the mast is the module's, the dish is drawn by Beacons */
export type RadarSpot = { s: number; x: number; up: number }

/**
 * Sequenced flashers (the approach lights' "rabbit"): a flash runs from the first point to the last `rate` times a
 * second. Points are [s, x, up] like SpurPoint
 */
export type Rabbit = { points: (readonly [s: number, x: number, up: number])[]; rate: number; size?: number; tint?: string }

// ---------------------------------------------------------------------------
// Small parts
// ---------------------------------------------------------------------------

export function beacon(b: Builder, s: number, p: XYZ, size = 1.1) {
  b.at('blink', s).card(p[0], p[1], p[2], size, size, b.yaw(s), undefined, '#ff2a1e')
}

/** Lit facade made of ~12 m window tiles on a vertical plane at lateral x */
export function facade(b: Builder, art: SignSet, r: Rand, s0: number, s1: number, x: number, up0: number, up1: number, warm = true) {
  const nx = Math.max(1, Math.round((s1 - s0) / 12)),
    ny = Math.max(1, Math.round((up1 - up0) / 12))
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const sa = s0 + ((s1 - s0) * i) / nx,
        sb = s0 + ((s1 - s0) * (i + 1)) / nx
      const ua = up0 + ((up1 - up0) * j) / ny,
        ub = up0 + ((up1 - up0) * (j + 1)) / ny
      const uv = art.facade[Math.floor(r() * 3) + (warm ? 0 : 3)]
      b.quad('sign', sa, b.p(sa, x, ua), b.p(sb, x, ua), b.p(sb, x, ub), b.p(sa, x, ub), '#b4b4b4', uv)
    }
}

/** A city block: box plus a lit facade toward the road. side -1 = left of the road. */
export function building(b: Builder, art: SignSet, r: Rand, s0: number, w: number, side: number, setback: number, depth: number, h: number, base = 0) {
  const sm = s0 + w / 2
  const inner = side * setback
  const shade = pick(r, ['#151821', '#1a1c25', '#12151c', '#1c1a22'])
  b.box('solid', sm, side * (setback + depth / 2), base, depth, h, w, shade)
  facade(b, art, r, s0 + 0.6, s0 + w - 0.6, inner - side * 0.06, base + 3.2, base + h - 1, r() < 0.75)
  // Ground floor: a few lit shop windows between dark shutters
  for (let k = s0 + 1; k + 3 < s0 + w; k += 4.5) {
    if (r() < 0.45) continue
    const x = inner - side * 0.08
    b.quad('glow', sm, b.p(k, x, base + 0.3), b.p(k + 3.4, x, base + 0.3), b.p(k + 3.4, x, base + 2.6), b.p(k, x, base + 2.6), dim(pick(r, ['#ffcf8a', '#ffe2b0', '#ffb070', '#9fe8ff', '#ff9fd8']), 0.22 + r() * 0.2))
  }
  // Neon trim on the roof line
  if (r() < 0.45) b.wall('glow', s0, s0 + w, inner - side * 0.1, base + h - 0.5, base + h - 0.25, pick(r, neon), w)
  if (h > 26 && r() < 0.6) beacon(b, sm, b.p(sm, side * (setback + depth / 2), base + h + 2.5), 0.8)
}

export function verticalSign(b: Builder, art: SignSet, r: Rand, s: number, x: number, up: number) {
  const k = Math.floor(r() * art.vertical.length)
  b.box('solid', s + 0.3, x, up - 2.6, 0.2, 5.2, 0.2, '#22252d')
  b.card('sign', s, x, up, 1.3, 4.6, '#ffffff', art.vertical[k])
  b.card('halo', s - 0.2, x, up, 4.2, 7.5, dim(neon[k % neon.length], 0.5))
}

/** Hillside billboard facing the driver, lit from below */
export function billboard(b: Builder, art: SignSet, s: number, x: number, k: number) {
  const g = groundAt(s, x, b.y(s)) - b.y(s)
  const up = g + 9
  for (const dx of [-5, 5]) b.box('solid', s + 0.6, x + dx, g - 0.5, 0.5, 9.5, 0.5, '#2a2e36')
  b.box('solid', s + 0.35, x, up - 0.2, 15, 8.8, 0.3, '#14161c')
  if (k % 2) b.card('holo', s, x, up + 4.2, 14, 7.9, '#ffffff', art.holo[k % art.holo.length])
  else b.card('sign', s, x, up + 4.2, 14, 3.5, '#ffffff', art.banner[k % art.banner.length])
  for (const dx of [-4, 0, 4]) b.box('glow', s - 0.8, x + dx, up - 0.4, 0.8, 0.3, 0.4, '#fff1d6')
  b.card('halo', s - 0.2, x, up + 3.4, 22, 12, '#2a2a24')
}

/** Power line towers every 340 m at lateral x, with sagging cables between them */
export function pylons(b: Builder, from: number, to: number, x: number) {
  const towers: { s: number; arms: XYZ[] }[] = []
  for (let s = from; s < to; s += 340) {
    const ground = groundAt(s, x, b.y(s)) - 0.5
    const yaw = b.yaw(s)
    const [cx, , cz] = b.p(s, x, 0)
    const at = (dx: number, dz: number, y: number): XYZ => [cx + Math.cos(yaw) * dx + Math.sin(yaw) * dz, y, cz - Math.sin(yaw) * dx + Math.cos(yaw) * dz]
    const top = ground + 46
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      b.rod('solid', s, at(dx * 4.2, dz * 4.2, ground), at(dx * 1.1, dz * 1.1, top), 0.22, '#3a4150', 3)
    const arms: XYZ[] = []
    for (const [y, w] of [
      [32, 8],
      [38, 7],
      [44, 6],
    ]) {
      b.rod('solid', s, at(-w, 0, ground + y), at(w, 0, ground + y), 0.2, '#3a4150', 3)
      arms.push(at(-w, 0, ground + y - 1.2), at(w, 0, ground + y - 1.2))
    }
    beacon(b, s, at(0, 0, top + 0.8), 1.4)
    const prev = towers[towers.length - 1]
    if (prev)
      prev.arms.forEach((a, k) => {
        const c = arms[k]
        let last = a
        for (let i = 1; i <= 6; i++) {
          const t = i / 6
          const p: XYZ = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 7 * Math.sin(Math.PI * t), a[2] + (c[2] - a[2]) * t]
          b.rod('solid', s - 170, last, p, 0.08, '#4a5466', 3)
          last = p
        }
      })
    towers.push({ s, arms })
  }
}

/** Fishing boats and moored ships on the water between `from` and `to`, at x in [x0, x1], skipping `skip` stretches */
export function ships(b: Builder, r: Rand, from: number, to: number, x0 = 200, x1 = 460, skip: (readonly [number, number])[] = []) {
  for (let s = from; s < to; s += 280 + r() * 260) {
    if (skip.some(([a, c]) => s >= a && s <= c)) continue
    const x = x0 + r() * (x1 - x0)
    const len = 30 + r() * 60
    b.boxAt('solid', s, x, SEA - 1.2, 9, 4.5, len, '#0d1016')
    if (r() < 0.45) {
      // Squid boat: a row of bright lamps over the deck
      for (let i = 0; i < 9; i++) {
        const p = b.pa(s - len / 2 + 4 + (i * (len - 8)) / 8, x, SEA + 7)
        b.at('glow', s).card(p[0], p[1], p[2], 0.9, 0.9, b.yaw(s), undefined, '#f4ffe8')
        b.at('halo', s).card(p[0], p[1], p[2], 9, 9, b.yaw(s), undefined, '#24301c')
      }
    } else {
      b.boxAt('solid', s - len * 0.3, x, SEA + 3.3, 7, 6, 9, '#1a1e26')
      b.boxAt('glow', s - len * 0.3 - 4.6, x, SEA + 6, 6, 0.5, 0.05, '#ffe2a8')
      const mast = b.pa(s, x, SEA + 16)
      b.at('glow', s).card(mast[0], mast[1], mast[2], 0.7, 0.7, b.yaw(s), undefined, '#ffffff')
      for (const [dx, col] of [
        [-4.6, '#ff3030'],
        [4.6, '#30ff70'],
      ] as const) {
        const p = b.pa(s, x + dx, SEA + 5)
        b.at('glow', s).card(p[0], p[1], p[2], 0.6, 0.6, b.yaw(s), undefined, col)
      }
      b.card('halo', s, x, SEA + 6 - b.y(s), 30, 10, '#1c2230')
    }
  }
}

const containerColors = ['#8c2b22', '#2b5c8c', '#2e7a46', '#c07a24', '#6a6f78', '#8a8f2a', '#5a2a7a', '#9a9a92', '#1f3f6a', '#a0461e']
/** Stacks of shipping containers between lateral x0 and x1, with aisles */
export function containers(b: Builder, r: Rand, from: number, to: number, x0: number, x1: number) {
  for (let s = from; s < to; s += 14) {
    if ((Math.floor((s - from) / 14) + 1) % 7 === 0) continue
    for (let x = x0; x < x1; x += 2.9) {
      if (Math.floor((x - x0) / 2.9) % 6 === 5) continue
      const n = Math.floor(r() * 5.2)
      if (!n) continue
      b.box('solid', s + 6.5, x, -0.1, 2.5, n * 2.6, 12.2, dim(pick(r, containerColors), 0.42))
    }
  }
}

/** Chain-link fence with barbed wire at lateral x; `sign` (a warning tile) every 110 m facing the road */
export function fence(b: Builder, from: number, to: number, x: number, sign?: number[]) {
  const lean = -Math.sign(x) * 0.6
  for (let s = from; s < to; s += 5) {
    b.rod('solid', s, b.p(s, x, -0.1), b.p(s, x, 3), 0.06, '#59606b', 3)
    b.rod('solid', s, b.p(s, x, 3), b.p(s, x + lean, 3.6), 0.04, '#59606b', 3)
  }
  for (let s = from; s < to; s += 20)
    for (const up of [0.9, 1.9, 2.9, 3.5]) {
      const fx = up > 3 ? x + lean * 0.75 : x
      b.rod('solid', s, b.p(s, fx, up), b.p(Math.min(s + 20, to), fx, up), 0.025, '#6b737f', 3)
    }
  if (sign) for (let s = from + 40; s < to; s += 110) b.card('sign', s, x - Math.sign(x) * 0.1, 1.7, 1.8, 0.9, '#ffffff', sign, x > 0 ? RIGHT : LEFT)
}

/** High-mast floodlight: a pole `h` tall at (s, x) with a lamp head and a pool of light */
export function floodlight(b: Builder, s: number, x: number, h = 26, col = '#ffb050') {
  b.box('solid', s, x, 0, 0.6, h, 0.6, '#4a4f59')
  b.box('glow', s, x, h - 0.4, 4, 0.8, 1.4, col)
  b.card('halo', s, x, h - 0.2, 12, 7, dim(col, 0.3))
  b.flat('halo', s, x, 0.06, 60, 60, dim(col, 0.18))
}

/** Single-arm street lamp on the verge at x, the arm reaching over the road */
export function lampPost(b: Builder, s: number, x: number, col = '#ffd9a0') {
  const reach = -Math.sign(x) * 2.6
  b.rod('solid', s, b.p(s, x, 0), b.p(s, x, 9), 0.12, '#59606c', 5)
  b.rod('solid', s, b.p(s, x, 9), b.p(s, x + reach, 9), 0.07, '#59606c', 4)
  b.box('glow', s, x + reach, 8.8, 1.1, 0.16, 0.42, col)
  b.card('halo', s, x + reach, 8.8, 3.6, 1.6, col)
  b.flat('halo', s, x + reach * 1.6, 0.04, 14, 16, dim(col, 0.34))
}

/**
 * A point on a straight line that leaves the road at (s0, x0) at `angle` from the road's forward direction
 * (rad, + = left), `d` metres along it, in road terms. For runways and approach lights. Accurate while the road
 * is nearly straight around s0
 */
export function lineAt(s0: number, x0: number, angle: number, d: number): [s: number, x: number] {
  return [s0 + Math.cos(angle) * d, x0 - Math.sin(angle) * d]
}
