import { Color } from 'three'
import { side, type XYZ } from './build'
import { type Fixture, art } from './fixtures'

// Street-tech bomber: ice yoke, turquoise sleeves and flanks, deep navy body.
const ice = '#8fc0ca',
  teal = '#12a3a6',
  navy = '#17244b',
  knit = '#101a39',
  web = '#202a3a',
  gun = '#3a4553',
  chrome = '#c6d1da',
  glow = '#5ff4ff',
  hollow = '#04070d'

const N = 24,
  M = 12,
  turn = 2 * Math.PI
const UP: XYZ = [0, 1, 0]
const scratch = new Color()
const tone = (col: string, k: number) => `#${scratch.set(col).multiplyScalar(k).getHexString()}`
const add = (a: XYZ, b: XYZ, k = 1): XYZ => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const sub = (a: XYZ, b: XYZ): XYZ => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a: XYZ, k: number) => add([0, 0, 0], a, k)
const lerp = (a: XYZ, b: XYZ, t: number) => add(a, sub(b, a), t)
const cross = (a: XYZ, b: XYZ): XYZ => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: XYZ) => scale(a, 1 / (Math.hypot(...a) || 1))

// Cross-sections from the knit hem to the funnel collar:
// y, half width, front depth, back depth, z centre, V-dip at centre front, gathered folds.
type Hoop = readonly [number, number, number, number, number, number, number]
const torso: readonly Hoop[] = [
  [1.29, 0.18, 0.128, 0.118, 0, 0, 0],
  [1.36, 0.184, 0.131, 0.121, 0, 0, 0],
  [1.372, 0.204, 0.15, 0.138, 0, 0, 0.04],
  [1.405, 0.207, 0.151, 0.139, 0, 0, 0],
  [1.46, 0.214, 0.158, 0.143, 0, 0, 0.05],
  [1.555, 0.216, 0.162, 0.142, 0.003, 0, 0.015],
  [1.64, 0.219, 0.166, 0.14, 0.005, 0.028, 0],
  [1.758, 0.221, 0.16, 0.137, 0.002, 0.068, 0],
  [1.82, 0.214, 0.15, 0.13, -0.002, 0.02, 0],
  [1.885, 0.21, 0.13, 0.116, -0.006, 0, 0],
  [1.928, 0.192, 0.104, 0.098, -0.01, 0, 0],
  [1.963, 0.14, 0.094, 0.09, -0.012, 0, 0],
  [1.985, 0.097, 0.09, 0.083, -0.013, 0, 0],
  [2.06, 0.1, 0.094, 0.086, -0.013, 0, 0],
  [2.105, 0.108, 0.101, 0.092, -0.013, 0, 0],
  [2.13, 0.114, 0.106, 0.097, -0.013, 0, 0],
]
const BELT = 3,
  YOKE = 7,
  NECK = 12,
  BAND = 14

// Superellipse section; t = 0 is centre front and t grows towards +x.
function shell(h: Hoop, t: number, grow = 0, y = h[0]): XYZ {
  const [, a, front, back, cz, dip, fold] = h
  const s = Math.sin(t),
    c = Math.cos(t)
  const g = 1 + fold * Math.sin(6 * t)
  const v = Math.max(0, 1 - Math.abs(Math.atan2(s, c)) / side)
  return [
    (a * g + grow) * Math.sign(s) * Math.abs(s) ** 0.8,
    y - dip * v ** 1.2,
    cz + ((c > 0 ? front : back) * g + grow) * Math.sign(c) * Math.abs(c) ** 0.8,
  ]
}
const hoop = (h: Hoop, grow = 0, y = h[0]) => Array.from({ length: N }, (_, j) => shell(h, (j / N) * turn, grow, y))

// Rings along the sleeve axis: Bezier parameter and radius. Around each ring,
// t = 0 faces front and t = π/2 faces away from the body.
const SLEEVE: readonly (readonly [number, number])[] = [
  [0, 0.055],
  [0.06, 0.082],
  [0.13, 0.1],
  [0.22, 0.112],
  [0.33, 0.118],
  [0.45, 0.12],
  [0.56, 0.117],
  [0.65, 0.112],
  [0.73, 0.108],
  [0.8, 0.1],
  [0.86, 0.09],
  [0.905, 0.068],
  [0.925, 0.052],
  [1, 0.047],
]
const CAP = 3,
  CUFF = SLEEVE.length - 3
type Frame = { centre: XYZ; along: XYZ; front: XYZ; out: XYZ; r: number; ring: XYZ[] }

function quad(f: Fixture, a: XYZ, b: XYZ, c: XYZ, d: XYZ, col: string) {
  f.surface(null, a, b, c, d, col, art.paint)
}

// A flat band laid along pts, widened by w on each side.
function ribbon(f: Fixture, pts: XYZ[], across: XYZ[], w: number, col: string) {
  const edge = (i: number, k: number) => add(pts[i], across[i], k * w)
  for (let i = 0; i + 1 < pts.length; i++) quad(f, edge(i, -1), edge(i + 1, -1), edge(i + 1, 1), edge(i, 1), col)
}

// Closes an opening seen from below or above with a dark ladder of quads.
function seal(f: Fixture, ring: XYZ[]) {
  const n = ring.length
  for (let j = 0; j + 1 < n / 2; j++) quad(f, ring[j], ring[j + 1], ring[n - 2 - j], ring[n - 1 - j], hollow)
}

function cloth(k: number, j: number) {
  const flank = Math.abs(Math.sin(((j + 0.5) / N) * turn)) > 0.75
  if (k === 0) return tone(knit, j % 2 ? 0.78 : 1)
  if (k === 1) return tone(navy, 0.5)
  if (k < YOKE) return tone(flank ? teal : navy, flank && k > 4 ? 0.8 : 1)
  if (k < NECK) return ice
  return k < BAND ? navy : teal
}

function body(f: Fixture) {
  const grid = torso.map((h) => hoop(h))
  const last = torso.length - 1
  const G = (k: number, j: number) => grid[k][(j + N) % N]
  const around = (k: number, j: number) => unit(sub(G(k, j + 1), G(k, j - 1)))
  const out = (k: number, j: number, d: number) => {
    const rise = sub(G(Math.min(k + 1, last), j), G(Math.max(k - 1, 0), j))
    return add(G(k, j), unit(cross(around(k, j), rise)), d)
  }
  // Fractional grid position, used for trims that cross a panel.
  const on = (k: number, j: number, d: number) => {
    const k0 = Math.floor(k),
      j0 = Math.floor(j)
    const low = lerp(out(k0, j0, d), out(k0, j0 + 1, d), j - j0)
    return lerp(low, lerp(out(k0 + 1, j0, d), out(k0 + 1, j0 + 1, d), j - j0), k - k0)
  }
  const hoopPipe = (k: number, w: number) => {
    const pts = Array.from({ length: N + 1 }, (_, j) => out(k, j, 0.004))
    ribbon(
      f,
      pts,
      pts.map(() => UP),
      w,
      glow,
    )
  }
  const seamPipe = (j: number, k0: number, k1: number, w: number, d: number, col: string) => {
    const ks = Array.from({ length: k1 - k0 + 1 }, (_, i) => k0 + i)
    ribbon(
      f,
      ks.map((k) => out(k, j, d)),
      ks.map((k) => around(k, j)),
      w,
      col,
    )
  }

  for (let k = 0; k < last; k++)
    for (let j = 0; j < N; j++) quad(f, G(k, j), G(k, j + 1), G(k + 1, j + 1), G(k + 1, j), cloth(k, j))
  seal(f, hoop(torso[0], -0.006, 1.3))

  // The funnel collar has a dark lining and a closed neck.
  const lip = hoop(torso[last], -0.012, 2.126),
    deep = hoop(torso[NECK], -0.014, 1.995)
  for (let j = 0; j < N; j++) {
    const b = (j + 1) % N
    quad(f, G(last, j), G(last, b), lip[b], lip[j], tone(teal, 0.75))
    quad(f, lip[j], lip[b], deep[b], deep[j], hollow)
  }
  seal(f, deep)

  // Glowing piping on the V yoke, the collar band and the front panel seams.
  hoopPipe(YOKE, 0.0045)
  hoopPipe(BAND, 0.004)
  for (const j of [3, N - 3]) seamPipe(j, BELT, YOKE, 0.0035, 0.004, glow)

  // Zip with a luminous track from the knit hem to the top of the collar, pulled up to the chin.
  seamPipe(0, 0, last, 0.013, 0.005, gun)
  seamPipe(0, 0, last, 0.0035, 0.008, glow)
  const neck = out(BAND, 0, 0.012)
  f.box(0, neck[1] - 0.006, neck[2], 0.017, 0.026, 0.01, gun)
  f.box(0, neck[1] - 0.04, neck[2] - 0.001, 0.012, 0.044, 0.004, chrome)
  f.box(0, neck[1] - 0.058, neck[2] + 0.001, 0.008, 0.008, 0.004, glow)
  const hem = out(0, 0, 0.008)
  f.box(0, hem[1] + 0.008, hem[2], 0.02, 0.014, 0.01, gun)

  // Reflective chest tab and angled hand-warmer welts.
  quad(f, on(5.55, 1.3, 0.004), on(5.55, 2.5, 0.004), on(6, 2.5, 0.004), on(6, 1.3, 0.004), ice)
  ribbon(f, [on(5.42, 1.3, 0.005), on(5.42, 2.5, 0.005)], [UP, UP], 0.0025, glow)
  for (const s of [-1, 1]) {
    const pts = [on(4.15, (N + s * 2.6) % N, 0.008), on(4.95, (N + s * 1.7) % N, 0.008)]
    const dir = unit(sub(pts[1], pts[0])),
      across = unit(cross(dir, sub(pts[0], [0, pts[0][1], 0])))
    ribbon(f, pts, [across, across], 0.008, tone(navy, 0.5))
    ribbon(
      f,
      pts.map((p) => add(p, across, 0.007)),
      [across, across],
      0.002,
      glow,
    )
  }

  // Webbing belt cinches the blouson above the knit, with a tech buckle and a hanging tail.
  const lo = hoop(torso[BELT], 0.012, 1.383),
    hi = hoop(torso[BELT], 0.012, 1.427),
    tuck = hoop(torso[BELT], 0, 1.427)
  for (let j = 0; j < N; j++) {
    const b = (j + 1) % N
    quad(f, lo[j], lo[b], hi[b], hi[j], web)
    quad(f, hi[j], hi[b], tuck[b], tuck[j], tone(web, 0.6))
  }
  const z = hi[0][2]
  f.box(0, 1.405, z + 0.007, 0.066, 0.054, 0.014, gun)
  for (const s of [-1, 1]) f.box(s * 0.03, 1.405, z + 0.009, 0.007, 0.05, 0.016, chrome)
  f.box(0, 1.405, z + 0.0145, 0.036, 0.01, 0.003, glow)
  const tail: XYZ[] = [
    [0.036, 1.396, z + 0.006],
    [0.064, 1.396, z + 0.004],
    [0.071, 1.312, z - 0.017],
    [0.045, 1.312, z - 0.014],
  ]
  quad(f, tail[0], tail[1], tail[2], tail[3], web)
  f.box(0.058, 1.308, z - 0.016, 0.028, 0.014, 0.008, chrome)
}

function sleeve(f: Fixture, s: number) {
  const path: XYZ[] = [
    [0.17 * s, 1.87, -0.006],
    [0.27 * s, 1.81, -0.004],
    [0.34 * s, 1.56, 0.014],
    [0.42 * s, 1.255, 0.075],
  ]
  const at = (u: number) => {
    const v = 1 - u,
      w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]
    return path.reduce<XYZ>((p, q, i) => add(p, q, w[i]), [0, 0, 0])
  }
  const tangent = (u: number) => {
    const w = [(1 - u) ** 2, 2 * u * (1 - u), u * u]
    return unit(w.reduce<XYZ>((p, k, i) => add(p, sub(path[i + 1], path[i]), k), [0, 0, 0]))
  }
  const frames = SLEEVE.map(([u, r], i): Frame => {
    const centre = at(u),
      along = tangent(u)
    const front = unit(add([0, 0, 1], along, -along[2]))
    const out = scale(cross(front, along), s)
    // Horizontal bunching above the cuff and soft diagonal creases down the forearm.
    const bunch = i > 6 && i < CUFF ? (i % 2 ? 1.035 : 0.975) : 1
    const crease = 0.07 * Math.max(0, Math.sin((Math.PI * (u - 0.25)) / 0.65))
    const ring = Array.from({ length: M }, (_, j) => {
      const t = (j / M) * turn,
        g = r * bunch * (1 + crease * Math.cos(3 * t + 8 * u))
      return add(add(centre, front, 0.94 * g * Math.cos(t)), out, g * Math.sin(t))
    })
    return { centre, along, front, out, r, ring }
  })
  for (let i = 0; i + 1 < frames.length; i++)
    for (let j = 0; j < M; j++) {
      const b = (j + 1) % M,
        lower = frames[i + 1].ring
      const under = j > 6 && j < 11
      let col = under ? navy : teal
      if (i < CAP) col = ice
      else if (i >= CUFF) col = tone(knit, j % 2 ? 0.78 : 1)
      else if (i === CUFF - 1) col = tone(col, 0.7)
      if (j === 8 || j === 9) col = tone(col, 0.82)
      quad(f, frames[i].ring[j], frames[i].ring[b], lower[b], lower[j], col)
    }
  seal(f, frames[frames.length - 1].ring)

  // Luminous seam where the ice yoke meets the turquoise sleeve.
  const seam = frames[CAP]
  const pts = Array.from({ length: M + 1 }, (_, j) => {
    const p = seam.ring[j % M]
    return add(p, unit(sub(p, seam.centre)), 0.004)
  })
  ribbon(
    f,
    pts,
    pts.map(() => seam.along),
    0.0045,
    glow,
  )

  if (s > 0) pocket(f, frames[5])
}

// Utility pocket on the outer front of the upper arm.
function pocket(f: Fixture, frame: Frame) {
  const phi = 0.7
  const R = unit(add(scale(frame.front, Math.cos(phi)), frame.out, Math.sin(phi)))
  const Q = unit(add(scale(frame.front, -Math.sin(phi)), frame.out, Math.cos(phi)))
  const o = add(frame.centre, R, frame.r)
  const at = (u: number, v: number, d: number) => add(add(add(o, Q, u), frame.along, v), R, d)
  const w = 0.037,
    h = 0.056
  const face = [at(-w, -h, 0.014), at(w, -h, 0.014), at(w, h, 0.014), at(-w, h, 0.014)]
  const base = [at(-w, -h, -0.012), at(w, -h, -0.012), at(w, h, -0.012), at(-w, h, -0.012)]
  quad(f, face[0], face[1], face[2], face[3], navy)
  for (let i = 0; i < 4; i++) quad(f, base[i], base[(i + 1) % 4], face[(i + 1) % 4], face[i], tone(navy, 0.7))
  // The flap overhangs the pocket mouth; its lower edge shows its thickness.
  const flap = -h + 0.034,
    x = w + 0.004
  quad(f, at(-x, -h - 0.004, 0.02), at(x, -h - 0.004, 0.02), at(x, flap, 0.02), at(-x, flap, 0.02), tone(navy, 0.85))
  quad(f, at(-x, flap, 0.014), at(x, flap, 0.014), at(x, flap, 0.02), at(-x, flap, 0.02), tone(navy, 0.5))
  ribbon(f, [at(-w, flap - 0.004, 0.021), at(w, flap - 0.004, 0.021)], [frame.along, frame.along], 0.0018, glow)
  quad(f, at(-0.02, 0.014, 0.0145), at(0.02, 0.014, 0.0145), at(0.02, 0.032, 0.0145), at(-0.02, 0.032, 0.0145), ice)
}

export function jacket(f: Fixture) {
  body(f)
  for (const s of [-1, 1]) sleeve(f, s)
}
