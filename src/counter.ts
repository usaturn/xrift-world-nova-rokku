import { Color } from 'three'
import { type City, side, type XYZ } from './build'
import atlas from './dining.json'

export type Print = keyof typeof atlas.rects
export const ink = '#191420',
  brass = '#d18a46',
  pearl = '#fff2d2',
  steel = '#94a1a6',
  lacquer = '#871f16'
const tint = new Color()

// The second UV span identifies paint, food and printed matter in the same draw as the furniture.
function uv(key: Print, u: number, v: number): [number, number] {
  const [x, y, w, h] = atlas.rects[key]
  return [2 + (x + 1 + u * (w - 2)) / atlas.width, 1 - (y + 1 + (1 - v) * (h - 2)) / atlas.height]
}

// u increases to the customer's right. Depth is distance from the centre of the street.
export class Counter {
  city: City
  sign: number
  z: number
  yaw: number
  constructor(city: City, sign: number, z: number) {
    this.city = city
    this.sign = sign
    this.z = z
    this.yaw = -side * sign
  }
  p(u: number, y: number, d: number): XYZ {
    return [this.sign * d, y, this.z + u * this.sign]
  }
  box(u: number, y: number, d: number, w: number, h: number, depth: number, color: string) {
    this.city.dining.box(...this.p(u, y, d), w, h, depth, color, this.yaw)
  }
  bar(a: XYZ, b: XYZ, r: number, color: string, n = 8, endRadius = r, caps = true) {
    this.city.dining.rod(this.p(...a), this.p(...b), r, color, n, endRadius, caps)
  }
  turn(u: number, y: number, d: number, r: number, h: number, color: string, top = r, n = 12, caps = true) {
    this.bar([u, y, d], [u, y + h, d], r, color, n, top, caps)
  }
  face(
    key: Print,
    u: number,
    y: number,
    d: number,
    w: number,
    h: number,
    col = '#ffffff',
    left = 0,
    right = 1,
    yaw = this.yaw,
  ) {
    const b = this.city.dining
    b.card(...this.p(u, y, d), w, h, yaw, undefined, col)
    b.region(...uv(key, left, 0), ...uv(key, right, 1))
  }
  top(key: Print, u: number, y: number, d: number, w: number, depth: number, col = '#ffffff') {
    const p = (x: number, z: number) => this.p(u + (w * x) / 2, y, d + (depth * z) / 2)
    const b = this.city.dining
    b.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), tint.set(col))
    b.region(...uv(key, 0, 0), ...uv(key, 1, 1))
  }
  // A radial UV fan covers an actual round serving. A slight crown rounds the cakes.
  serve(key: Print, u: number, y: number, d: number, r: number, rise = 0, n = 16, tilt = 0) {
    const centre = this.p(u, y + rise * Math.cos(tilt), d - rise * Math.sin(tilt))
    const pt = (i: number) => {
      const a = (i * Math.PI * 2) / n,
        x = Math.cos(a),
        z = Math.sin(a)
      return {
        v: this.p(u + r * x, y + r * z * Math.sin(tilt), d + r * z * Math.cos(tilt)),
        t: uv(key, 0.5 + 0.5 * x, 0.5 + 0.5 * z),
      }
    }
    const mid = uv(key, 0.5, 0.5)
    let prev = pt(0)
    for (let j = 1; j <= n; j++) {
      const next = pt(j)
      this.city.dining.quad(prev.v, next.v, centre, centre, tint.set('#fff7ed'), [...prev.t, ...next.t, ...mid, ...mid])
      prev = next
    }
  }
  wrap(key: Print, u: number, y: number, d: number, r: number, height: number, col = '#ffffff', arc = Math.PI) {
    const segments = 14
    const point = (i: number, h: number) => {
      const a = (i / segments - 0.5) * arc
      return this.p(u + Math.sin(a) * r, y + h * height, d - Math.cos(a) * r)
    }
    for (let i = 0; i < segments; i++) {
      const a = i / segments,
        b = (i + 1) / segments
      this.city.dining.quad(
        point(i, 0),
        point(i + 1, 0),
        point(i + 1, 1),
        point(i, 1),
        tint.set(col).multiplyScalar(0.72 + 0.27 * Math.cos((a - 0.5) * arc)),
        [...uv(key, a, 0), ...uv(key, b, 0), ...uv(key, b, 1), ...uv(key, a, 1)],
      )
    }
  }
  shade(u: number, y: number, d: number, w: number, depth: number) {
    const at = (x: number, z: number) => this.p(u + (x * w) / 2, y, d + (z * depth) / 2)
    this.city.contact.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), tint.set('#ffffff'))
  }
  glow(u: number, y: number, d: number, w: number, h: number, col: string) {
    this.city.lamp(...this.p(u, y, d), w, h, col, this.yaw)
  }
  steam(u: number, y: number, d: number, size: number) {
    this.city.air.card(...this.p(u, y + size * 0.42, d), size * 0.63, size, this.yaw, undefined, '#dccdb9')
  }
  plaque(id: Print, u: number, y: number, d: number, w: number, h: number) {
    this.box(u, y, d, w + 0.05, h + 0.05, 0.05, ink)
    this.box(u, y, d - 0.025, w + 0.023, h + 0.023, 0.02, brass)
    this.face(id, u, y, d - 0.038, w, h)
  }
  noren(key: Print, count: number, u: number, y: number, d: number, w: number, h: number) {
    const step = w / count
    this.bar([u - w / 2 - 0.06, y + h / 2, d], [u + w / 2 + 0.06, y + h / 2, d], 0.022, brass)
    for (let i = 0; i < count; i++) {
      const x = u - w / 2 + step * (i + 0.5),
        height = h + 0.019 * Math.sin(i * 3.73)
      // Small folds create parallax and cast alternating light and shadow across each flap.
      const point = (j: number, t: number) =>
        this.p(
          x + (j / 6 - 0.5) * (step - 0.014),
          y + h / 2 - t * height,
          d + Math.sin(2.83 * j + i) * (0.009 + t * 0.022),
        )
      for (let j = 0; j < 6; j++) {
        const a = (i + j / 6) / count,
          b = (i + (j + 1) / 6) / count
        this.city.dining.quad(
          point(j, 1),
          point(j + 1, 1),
          point(j + 1, 0),
          point(j, 0),
          tint.set('#fff3df').multiplyScalar(0.88 + 0.12 * Math.cos(j * 1.71 + i)),
          [...uv(key, a, 0), ...uv(key, b, 0), ...uv(key, b, 1), ...uv(key, a, 1)],
        )
      }
    }
  }
  pendant(u: number, d: number, drop: number, col: string) {
    this.turn(u, drop + 0.18, d, 0.012, 2.76 - drop - 0.18, ink, 0.012, 6)
    this.turn(u, drop + 0.16, d, 0.058, 0.086, brass, 0.043)
    this.turn(u, drop + 0.024, d, 0.186, 0.15, col, 0.064, 16, false)
    this.turn(u, drop + 0.009, d, 0.188, 0.016, brass, 0.187, 16)
    this.turn(u, drop - 0.035, d, 0.071, 0.046, '#fff3bc', 0.144)
    this.glow(u, drop - 0.03, d - 0.16, 0.84, 0.65, '#ff9832')
  }
}
