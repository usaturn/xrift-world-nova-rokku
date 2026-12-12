import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'
import atlas from './signs.json'

export type Tile = keyof typeof atlas.rects
export type XYZ = [number, number, number]
export const side = Math.PI / 2
const white = new Color()
const base = new Color()

// Combine static surfaces by material. Sign and glow cards share a UV convention.
export class Batch {
  private pos: number[] = []
  private rgb: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, color: Color, tile?: Tile) {
    const i = this.pos.length / 3
    this.pos.push(...a, ...b, ...c, ...d)
    for (let k = 0; k < 4; k++) this.rgb.push(color.r, color.g, color.b)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    if (tile) {
      const [x, y, w, h] = atlas.rects[tile]
      const l = (x + 1) / atlas.width,
        r = (x + w - 1) / atlas.width,
        t = 1 - (y + 1) / atlas.height,
        v = 1 - (y + h - 1) / atlas.height
      this.uv.push(l, v, r, v, r, t, l, t)
    } else this.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
  }
  card(x: number, y: number, z: number, w: number, h: number, yaw = 0, key?: Tile, col = '#ffffff') {
    const a = (Math.cos(yaw) * w) / 2,
      b = (-Math.sin(yaw) * w) / 2
    this.quad(
      [x - a, y - h / 2, z - b],
      [x + a, y - h / 2, z + b],
      [x + a, y + h / 2, z + b],
      [x - a, y + h / 2, z - b],
      base.set(col),
      key,
    )
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, yaw = 0) {
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw)
    const p = (i: number, j: number, k: number): XYZ => [
      x + (i * w * cs + k * d * sn) / 2,
      y + (j * h) / 2,
      z + (k * d * cs - i * w * sn) / 2,
    ]
    const a = p(-1, -1, 1),
      b = p(1, -1, 1),
      c = p(1, 1, 1),
      e = p(-1, 1, 1)
    const f = p(-1, -1, -1),
      g = p(1, -1, -1),
      j = p(1, 1, -1),
      k = p(-1, 1, -1)
    const shade = (s: number) => base.set(color).multiplyScalar(s)
    this.quad(a, b, c, e, shade(1))
    this.quad(g, f, k, j, shade(0.78))
    this.quad(f, a, e, k, shade(0.84))
    this.quad(b, g, j, c, shade(0.62))
    this.quad(e, c, j, k, shade(1.24))
    this.quad(b, a, f, g, shade(0.36))
  }
  rod(a: XYZ, b: XYZ, r: number, col: string, n = 6, r2 = r) {
    const A = new Vector3(...a),
      B = new Vector3(...b)
    const dir = B.clone().sub(A).normalize()
    const u = new Vector3(...(Math.abs(dir.y) > 0.95 ? [0, 0, 1] : [0, 1, 0])).cross(dir).normalize()
    const v = dir.clone().cross(u)
    const edge = (i: number, p: Vector3, radius: number): XYZ =>
      p
        .clone()
        .addScaledVector(u, Math.cos(i) * radius)
        .addScaledVector(v, Math.sin(i) * radius)
        .toArray()
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n,
        q = ((i + 1) * 2 * Math.PI) / n
      const l = edge(t, A, r),
        m = edge(q, A, r),
        h = edge(q, B, r2),
        k = edge(t, B, r2)
      this.quad(l, m, h, k, base.set(col).multiplyScalar(0.73 + 0.26 * Math.cos(t)))
      this.quad(k, h, b, b, base.set(col))
      this.quad(m, l, a, a, base.multiplyScalar(0.55))
    }
  }
  floor(x: number, z: number, size: number, tile: Tile) {
    const s = size / 2
    this.quad(
      [x - s, 0.013, z + s],
      [x + s, 0.013, z + s],
      [x + s, 0.013, z - s],
      [x - s, 0.013, z - s],
      white,
      tile,
    )
  }
  finish() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setIndex(this.indices)
    return geo
  }
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export class City {
  grove = new Batch()
  solid = new Batch()
  signs = new Batch()
  posters = new Batch()
  light = new Batch()
  web = new Batch()
  ads = new Batch()
  aura = new Batch()
  rand = random(6021)
  // Light spill just in front of the emitter, independently of camera exposure.
  lamp(x: number, y: number, z: number, w: number, h: number, col: string, yaw = 0) {
    this.light.card(x, y, z, w, h, yaw, undefined, col)
  }
  panel(key: Tile, x: number, y: number, z: number, w: number, h: number, yaw = 0, tint?: string) {
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw)
    this.solid.box(x - 0.1 * dx, y, z - 0.1 * dz, w + 0.14, h + 0.14, 0.18, '#243249', yaw)
    this.signs.card(x, y, z, w, h, yaw, key)
    if (tint) this.lamp(x + 0.04 * dx, y, z + 0.04 * dz, w * 1.95, h * 2.3, tint, yaw)
  }
  finish() {
    return {
      grove: this.grove.finish(),
      solid: this.solid.finish(),
      signs: this.signs.finish(),
      posters: this.posters.finish(),
      light: this.light.finish(),
      web: this.web.finish(),
      ads: this.ads.finish(),
      aura: this.aura.finish(),
    }
  }
}
