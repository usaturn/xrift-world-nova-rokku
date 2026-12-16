import { Color, Vector3 } from 'three'
import type { Fixture } from './fixtures'

// The boutique's right-hand gown: a one-shoulder pearl bodice under a fan of
// feathers, a slender belted waist and petals that spiral from the open hip on
// the collar side down to the floor.
const pearl = '#d8d0dc',
  mist = '#b9a6d4',
  lilac = '#9c84c6',
  violet = '#653a9e',
  plum = '#2e1748',
  champagne = '#d4b783',
  gold = '#b98a3c',
  flare = '#ffd76a',
  neon = '#d49dff',
  hollow = '#07050b'

type Surface = (u: number, v: number) => Vector3
type Rows = readonly (readonly number[])[]

const turn = 2 * Math.PI,
  deg = Math.PI / 180
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (t: number) => Math.min(1, Math.max(0, t))
const smooth = (a: number, b: number, t: number) => {
  const s = clamp((t - a) / (b - a))
  return s * s * (3 - 2 * s)
}
const bezier = (a: number, b: number, c: number, t: number) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c
const c0 = new Color(),
  c1 = new Color()
const tone = (from: string, to: string, t: number, k = 1) =>
  '#' + c0.set(from).lerp(c1.set(to), clamp(t)).multiplyScalar(k).getHexString()

// An ellipse round the body axis. theta 0 faces the street and +90 degrees is the collar side.
function around(theta: number, y: number, w: number, front: number, back: number) {
  const c = Math.cos(theta)
  return new Vector3(w * Math.sin(theta), y, (c > 0 ? front : back) * c)
}

// [y, half width, front, back] from the waist to the base of the neck.
const torso: Rows = [
  [1.46, 0.112, 0.08, 0.084],
  [1.55, 0.124, 0.091, 0.087],
  [1.63, 0.143, 0.11, 0.093],
  [1.71, 0.158, 0.126, 0.098],
  [1.79, 0.168, 0.112, 0.1],
  [1.87, 0.195, 0.09, 0.094],
  [1.93, 0.17, 0.072, 0.08],
  [1.985, 0.062, 0.056, 0.052],
]
// The same from the waist to a fluted trumpet hem.
const skirt: Rows = [
  [1.46, 0.112, 0.08, 0.084],
  [1.36, 0.152, 0.1, 0.106],
  [1.24, 0.178, 0.112, 0.122],
  [1.08, 0.172, 0.112, 0.118],
  [0.92, 0.16, 0.108, 0.108],
  [0.78, 0.19, 0.124, 0.122],
  [0.66, 0.25, 0.158, 0.155],
  [0.56, 0.33, 0.2, 0.185],
]

function spline(rows: Rows, t: number) {
  const i = Math.min(rows.length - 2, Math.max(0, Math.floor(t))),
    s = t - i
  const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => rows[Math.min(rows.length - 1, Math.max(0, k))])
  // Catmull-Rom through the neighbouring rows.
  return b.map((_, k) => {
    const cubic = 3 * (b[k] - c[k]) + d[k] - a[k]
    return b[k] + 0.5 * s * (c[k] - a[k] + s * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + s * cubic))
  })
}

function level(y: number) {
  let i = 0
  while (i < skirt.length - 2 && y < skirt[i + 1][0]) i++
  const a = skirt[i],
    b = skirt[i + 1]
  return a.map((x, k) => lerp(x, b[k], (a[0] - y) / (a[0] - b[0])))
}

function body(theta: number, t: number) {
  const [y, w, front, back] = spline(torso, t)
  const fore = Math.max(0, Math.cos(theta)),
    aft = Math.max(0, -Math.cos(theta))
  // The collarbone sits below the shoulder and the neck rises behind it.
  const low = -0.025 * fore - 0.01 * aft,
    neck = -0.045 * fore + 0.005 * aft
  return around(theta, y + low * smooth(5, 6, t) + (neck - low) * smooth(6, 7, t), w, front, back)
}

// One shoulder: from the collar the neckline falls to under the bare arm, deeper at the back.
function neckline(theta: number) {
  const d = (((theta / deg) % 360) + 360) % 360
  if (d >= 35 && d <= 145) return 7
  const back = d > 145 && d <= 270
  const s = back ? (d - 145) / 125 : ((395 - d) % 360) / 125
  return 7 - 3.1 * (1 - (1 - s) ** (back ? 2.2 : 1.5))
}

// A petal is `root` of its full width at the base, widest past the middle and pointed.
function outline(v: number, root: number) {
  const s = Math.max(0, Math.sin(Math.PI * clamp(v) ** 1.25)) ** 0.85
  return s + (1 - s) * root * (1 - clamp(v)) ** 2
}

interface Petal {
  theta: number // centre line at the base
  top: number // base height, tucked under the belt
  tip: number // height of the point
  r: readonly [number, number, number] // distance from the axis at the base, the swell and the tip
  span: number // half-angle at the widest
  twist: number // angle gained by the tip
  cup: number // how far the centre stands proud of the edges
}
// Skirt petals wrap round the body; their edges tuck in towards the skirt beneath.
function bloom(p: Petal): Surface {
  return (u, v) => {
    const y = lerp(p.top, p.tip, v),
      x = 2 * u - 1
    const [, w, front, back] = level(y)
    const r = bezier(...p.r, v) * (1 + p.cup * smooth(0, 0.4, v) * (1 - x * x))
    return around(p.theta + p.twist * v * v + x * p.span * outline(v, 0.55), y, r, (r * front) / w, (r * back) / w)
  }
}

interface Vane {
  base: Vector3
  bend: Vector3
  tip: Vector3
  out: Vector3 // the side that faces the street
  width: number
}
// A free-standing feather on a curved spine, cupped towards `out`.
function vane(p: Vane): Surface {
  return (u, v) => {
    const x = 2 * u - 1,
      w = p.width * outline(v, 0.3)
    const tan = p.bend
      .clone()
      .sub(p.base)
      .multiplyScalar(1 - v)
      .add(p.tip.clone().sub(p.bend).multiplyScalar(v))
    const side = p.out.clone().cross(tan).normalize()
    const lift = tan.cross(side).normalize()
    return new Vector3(
      bezier(p.base.x, p.bend.x, p.tip.x, v),
      bezier(p.base.y, p.bend.y, p.tip.y, v),
      bezier(p.base.z, p.bend.z, p.tip.z, v),
    )
      .addScaledVector(side, w * x)
      .addScaledVector(lift, 0.3 * w * (1 - x * x))
  }
}

function emit(f: Fixture, a: Vector3, b: Vector3, c: Vector3, d: Vector3, col: string) {
  // At the tip of a petal the top edge collapses to one point. Reuse
  // the vertex so Batch.quad emits a single triangle.
  const tip = f.p(c.x, c.y, c.z)
  const end = c.distanceToSquared(d) < 1e-12 || a === d ? tip : f.p(d.x, d.y, d.z)
  f.batch.quad(f.p(a.x, a.y, a.z), f.p(b.x, b.y, b.z), tip, end, c0.set(col))
}

// Tessellate u, v in [0, 1] and colour each cell at its centre.
function sheet(f: Fixture, at: Surface, nu: number, nv: number, col: (u: number, v: number) => string) {
  const g: Vector3[] = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(at(i / nu, j / nv))
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const k = j * (nu + 1) + i
      emit(f, g[k], g[k + 1], g[k + nu + 2], g[k + nu + 1], col((i + 0.5) / nu, (j + 0.5) / nv))
    }
}

// The surface normal, turned towards `out` (by default away from the body axis).
function normal(at: Surface, u: number, v: number, out?: Vector3) {
  const e = 1e-3,
    p = at(u, v)
  const n = at(u + e, v)
    .sub(at(u - e, v))
    .cross(at(u, v + e).sub(at(u, v - e)))
    .normalize()
  return n.dot(out ?? new Vector3(p.x, 0, p.z)) < 0 ? n.negate() : n
}

// A glowing cord along a path in a surface's (u, v) space, standing just proud of it.
function piping(
  f: Fixture,
  at: Surface,
  path: (s: number) => readonly [number, number],
  n: number,
  w: number,
  col: string,
  out?: Vector3,
) {
  const e = 1e-3,
    cords: Vector3[][] = []
  for (let i = 0; i <= n; i++) {
    const s = i / n,
      [u, v] = path(s)
    const lift = normal(at, u, v, out)
    const along = at(...path(Math.min(1, s + e))).sub(at(...path(Math.max(0, s - e))))
    const side = along
      .cross(lift)
      .normalize()
      .multiplyScalar(w / 2)
    const p = at(u, v).addScaledVector(lift, 0.003)
    cords.push([p.clone().sub(side), p.add(side)])
  }
  for (let i = 0; i < n; i++) emit(f, cords[i][0], cords[i + 1][0], cords[i + 1][1], cords[i][1], col)
}

export function dress(f: Fixture) {
  // Bodice, with a dark hollow inside the open neckline.
  const bodice: Surface = (u, v) => {
    const theta = (u - 0.5) * turn
    return body(theta, neckline(theta) * v)
  }
  sheet(f, bodice, 24, 7, (_, v) => tone(pearl, lilac, 0.2 * (1 - v) ** 2))
  const core = new Vector3(-0.015, 1.73, -0.01)
  for (let i = 0; i < 24; i++) emit(f, core, bodice(i / 24, 1), bodice((i + 1) / 24, 1), core, hollow)
  piping(f, bodice, (s) => [s, 1], 24, 0.008, flare)
  // Gold veins fan out from the brooch and join the neckline.
  const brooch = -22 * deg
  for (const end of [40, 14, -8]) {
    const vein = (s: number) => {
      const theta = lerp(brooch, end * deg, s)
      return [0.5 + theta / turn, lerp(0.25, neckline(end * deg), s ** 0.9) / neckline(theta)] as const
    }
    piping(f, bodice, vein, 10, 0.005, flare)
  }

  // A narrow violet belt and a gold flower with a violet gem.
  const [, w, front, back] = torso[0]
  const belt: Surface = (u, v) => around((u - 0.5) * turn, lerp(1.443, 1.497, v), w * 1.13, front * 1.13, back * 1.13)
  sheet(f, belt, 24, 1, () => violet)
  piping(f, belt, (s) => [s, 1], 24, 0.006, flare)
  const heart = belt(0.5 + brooch / turn, 0.5),
    facing = normal(belt, 0.5 + brooch / turn, 0.5)
  const across = new Vector3(0, 1, 0).cross(facing).normalize(),
    up = facing.clone().cross(across)
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * turn + 0.3
    const dir = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a))
    const base = heart.clone().addScaledVector(facing, 0.004)
    const petal = vane({
      base,
      bend: base.clone().addScaledVector(dir, 0.02).addScaledVector(facing, 0.012),
      tip: base.clone().addScaledVector(dir, 0.042).addScaledVector(facing, 0.004),
      out: facing,
      width: 0.015,
    })
    sheet(f, petal, 2, 3, (_, v) => tone(gold, champagne, v))
  }
  f.rod(
    heart.clone().addScaledVector(facing, 0.006).toArray(),
    heart.clone().addScaledVector(facing, 0.02).toArray(),
    0.01,
    neon,
    6,
    0.007,
    true,
  )

  // Violet trumpet underskirt, ombré to lilac at a glowing hem that trails a little at the back.
  const under: Surface = (u, v) => {
    const theta = (u - 0.5) * turn,
      t = v * (skirt.length - 1)
    const i = Math.min(skirt.length - 2, Math.floor(t))
    const y = lerp(skirt[i][0], skirt[i + 1][0], t - i)
    const [, w, front, back] = level(y)
    const flute = 1 + 0.07 * smooth(5, 7, t) * Math.sin(6 * theta)
    const train = (0.025 * smooth(6, 7, t) * (1 - Math.cos(theta))) / 2
    return around(theta, y - train, w * flute, front * flute, back * flute)
  }
  sheet(f, under, 24, 7, (_, v) => (v < 0.6 ? tone(plum, violet, 0.3 + v * 1.2) : tone(violet, lilac, (v - 0.6) * 1.6)))
  piping(f, under, (s) => [s, 1], 24, 0.008, neon)

  // Petals spiral round the back from the bare-arm side, shortening to leave
  // the collar-side hip open. Each sits a little outside the one before.
  const reach = (tip: number) => 0.128 + 0.346 * (1.46 - tip)
  const outer = [0.56, 0.555, 0.55, 0.56, 0.66, 0.86, 1.08]
  const inner = [0.55, 0.55, 0.545, 0.58, 0.72, 0.93]
  inner.forEach((tip, k) => {
    const s = 0.92 * (1 + 0.012 * k)
    const petal = bloom({
      theta: (-46 - 52 * k) * deg,
      top: 1.455,
      tip,
      r: [0.12 * s, 0.85 * reach(tip) * s, reach(tip) * s],
      span: 24 * deg,
      twist: -12 * deg,
      cup: 0.08,
    })
    sheet(f, petal, 2, 6, (_, v) => tone(lilac, plum, 0.2 + v))
  })
  outer.forEach((tip, k) => {
    const s = 1 + 0.012 * k
    const petal = bloom({
      theta: (-20 - 52 * k) * deg,
      top: 1.455,
      tip,
      r: [0.12 * s, 0.85 * reach(tip) * s, reach(tip) * s],
      span: 30 * deg,
      twist: -12 * deg,
      cup: 0.1,
    })
    // Darker where the petal tucks under the belt and towards its edges.
    const shade = (u: number, v: number) => 1 - 0.08 * (2 * u - 1) ** 2 - 0.12 * (1 - smooth(0, 0.3, v))
    sheet(f, petal, 4, 6, (u, v) => tone(pearl, mist, v * 0.85, shade(u, v)))
    piping(f, petal, (t) => [0.5, 0.04 + 0.9 * t], 6, 0.0045, neon)
  })
  // A short flared peplum over the bare-arm hip and the back, edged in gold.
  const peplum = [-40, -95, -150, 155, 100]
  peplum.forEach((theta, k) => {
    const s = 1 + 0.015 * k
    const petal = bloom({
      theta: theta * deg,
      top: 1.46,
      tip: 1.17 + 0.015 * k,
      r: [0.124 * s, 0.21 * s, 0.27 * s],
      span: 30 * deg,
      twist: -10 * deg,
      cup: 0.14,
    })
    sheet(f, petal, 4, 4, (u, v) => tone(pearl, champagne, v * 0.6, 1 - 0.08 * (2 * u - 1) ** 2))
    for (const u of [0, 1]) piping(f, petal, (t) => [u, 0.95 * t], 4, 0.005, flare)
  })

  // Feathers fan from the collar shoulder: pearl in front, violet behind, the tallest reaching 2.13 m.
  const toward = new Vector3(0.2, 0.3, 1).normalize()
  const lengths = [0.135, 0.155, 0.2, 0.23, 0.25, 0.25, 0.23, 0.2, 0.17]
  lengths.forEach((length, k) => {
    const s = k / 8,
      fore = k % 2 === 0
    const a = lerp(10, 115, s) * deg
    const dir = new Vector3(Math.sin(a), Math.cos(a), -0.25).normalize()
    const base = body(lerp(100, 88, s) * deg, lerp(6.95, 5.3, s)).add(new Vector3(0, 0.004, fore ? 0 : -0.012))
    const feather = vane({
      base,
      bend: base
        .clone()
        .addScaledVector(dir, length * 0.5)
        .add(new Vector3(-Math.cos(a), Math.sin(a), 0).multiplyScalar(length * 0.1)),
      tip: base.clone().addScaledVector(dir, length),
      out: toward,
      width: fore ? 0.04 : 0.03,
    })
    sheet(f, feather, 2, 6, (_, v) => (fore ? tone(pearl, mist, v) : tone(violet, plum, v)))
    if (fore) piping(f, feather, (t) => [0.5, 0.05 + 0.85 * t], 6, 0.004, flare, toward)
  })
}
