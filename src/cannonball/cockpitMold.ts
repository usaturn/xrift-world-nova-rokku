// Curved-surface kit for the cockpit (Cockpit.tsx): parametric sheets, swept tubes with a varying radius and an
// oval section, lathed and rounded solids, all placed in the car group's frame and merged into one vertex-coloured
// geometry per material, with normals for the matcap. Also draws the two matcaps (gloss and satin) on canvases.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

export type XYZ = [number, number, number]
/** One colour for a whole part, or one per vertex from its position and normal in the car group */
export type Tint = T.ColorRepresentation | ((p: T.Vector3, n: T.Vector3) => T.Color)

const unit = new T.Vector3(1, 1, 1)
/** Placement: position and rotation (three's XYZ Euler), optionally inside a parent frame */
export function frame(p: XYZ, r: XYZ = [0, 0, 0], parent?: T.Matrix4) {
  const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), unit)
  return parent ? parent.clone().multiply(m) : m
}
export const origin = new T.Matrix4()

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** A soft key light from above baked into the vertex colours; the matcap adds the view-dependent part */
const bake = (n: T.Vector3) => 0.8 + 0.26 * n.y

/** Merges placed geometries into one indexed, vertex-coloured geometry with normals */
export class Mold {
  private pos: number[] = []
  private nor: number[] = []
  private rgb: number[] = []
  private idx: number[] = []
  private p = new T.Vector3()
  private n = new T.Vector3()
  private c = new T.Color()
  private nm = new T.Matrix3()
  /** flat: no baked light (the neon) */
  constructor(private readonly flat = false) {}

  add(g: T.BufferGeometry, f: T.Matrix4, tint: Tint, k = 1) {
    const pos = g.getAttribute('position')
    const nor = g.getAttribute('normal')
    const base = this.pos.length / 3
    this.nm.getNormalMatrix(f)
    for (let i = 0; i < pos.count; i++) {
      this.p.fromBufferAttribute(pos, i).applyMatrix4(f)
      if (nor) this.n.fromBufferAttribute(nor, i).applyMatrix3(this.nm).normalize()
      else this.n.set(0, 1, 0)
      if (typeof tint === 'function') this.c.copy(tint(this.p, this.n))
      else this.c.set(tint)
      this.c.multiplyScalar(this.flat ? k : k * bake(this.n))
      this.pos.push(this.p.x, this.p.y, this.p.z)
      this.nor.push(this.n.x, this.n.y, this.n.z)
      this.rgb.push(this.c.r, this.c.g, this.c.b)
    }
    const index = g.getIndex()
    if (index) for (let i = 0; i < index.count; i++) this.idx.push(base + index.getX(i))
    else for (let i = 0; i < pos.count; i++) this.idx.push(base + i)
    g.dispose()
  }

  finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.idx)
    return g
  }
}

/** A surface over (u, v) in [0, 1]², nu × nv quads; its front faces ∂P/∂u × ∂P/∂v (flip turns it round) */
export function grid(nu: number, nv: number, at: (u: number, v: number) => XYZ, flip = false) {
  const pos: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv))
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i
      const b = a + 1
      const c = a + nu + 1
      const d = c + 1
      if (flip) idx.push(a, c, b, b, c, d)
      else idx.push(a, b, c, b, d, c)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export interface SweepOptions {
  /** Points around the section */
  radial?: number
  /** Rings along the path (default: one per 3 cm, 4..64) */
  seg?: number
  /** The section's extent along N against the radius (an oval section); N is (T × up) × T */
  ry?: number
  /** Reference up for the section's axes (default +Y, or +Z where the path runs vertically) */
  up?: XYZ
  /** Round both ends shut (hemispherical caps), otherwise the tube is open */
  ends?: boolean
  closed?: boolean
}

const v1 = new T.Vector3()
const v2 = new T.Vector3()
/** A tube along a smooth curve through the points (or a given curve) with a radius that may vary along it */
export function sweep(points: XYZ[] | T.Curve<T.Vector3>, radius: number | ((t: number) => number), o: SweepOptions = {}) {
  const curve = Array.isArray(points)
    ? new T.CatmullRomCurve3(
        points.map((p) => new T.Vector3(...p)),
        o.closed ?? false,
        'centripetal',
      )
    : points
  const length = curve.getLength()
  const r = typeof radius === 'number' ? () => radius : radius
  const radial = o.radial ?? 8
  const seg = o.seg ?? Math.min(64, Math.max(4, Math.round(length / 0.03)))
  const ry = o.ry ?? 1
  // Ring positions along the path; the caps get extra rings, spaced to round them
  const ts: number[] = []
  const cap = o.ends ? Math.min(0.45, r(0) / length) : 0
  const capEnd = o.ends ? Math.min(0.45, r(1) / length) : 0
  const caps = 5
  if (o.ends) for (let k = 0; k < caps; k++) ts.push(cap * (1 - Math.cos(((k / caps) * Math.PI) / 2)))
  for (let k = 0; k <= seg; k++) ts.push(cap + ((1 - cap - capEnd) * k) / seg)
  if (o.ends) for (let k = caps - 1; k >= 0; k--) ts.push(1 - capEnd * (1 - Math.cos(((k / caps) * Math.PI) / 2)))
  const radiusAt = (t: number) => {
    let k = 1
    if (o.ends && t < cap) k = Math.sqrt(Math.max(0, 1 - ((cap - t) / cap) ** 2))
    if (o.ends && t > 1 - capEnd) k = Math.sqrt(Math.max(0, 1 - ((t - 1 + capEnd) / capEnd) ** 2))
    return r(Math.min(1, Math.max(0, t))) * k
  }
  const up = new T.Vector3(...(o.up ?? [0, 1, 0]))
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  const P = new T.Vector3()
  const Tg = new T.Vector3()
  const B = new T.Vector3()
  const N = new T.Vector3()
  const n = new T.Vector3()
  for (const t of ts) {
    curve.getPointAt(Math.min(1, Math.max(0, t)), P)
    curve.getTangentAt(Math.min(1, Math.max(0, t)), Tg).normalize()
    B.crossVectors(Tg, up)
    if (B.lengthSq() < 1e-4) B.crossVectors(Tg, v1.set(0, 0, 1))
    B.normalize()
    N.crossVectors(B, Tg).normalize()
    const rad = radiusAt(t)
    const d = 1e-3
    const slope = (radiusAt(t + d) - radiusAt(t - d)) / (2 * d * length)
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2
      const cs = Math.cos(a)
      const sn = Math.sin(a)
      v2.copy(P)
        .addScaledVector(B, cs * rad)
        .addScaledVector(N, sn * rad * ry)
      pos.push(v2.x, v2.y, v2.z)
      n.copy(B)
        .multiplyScalar(cs)
        .addScaledVector(N, sn / ry)
        .normalize()
        .addScaledVector(Tg, -Math.max(-8, Math.min(8, slope)))
        .normalize()
      nor.push(n.x, n.y, n.z)
    }
  }
  for (let i = 0; i < ts.length - 1; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j
      const b = a + 1
      const c = a + radial + 1
      const e = c + 1
      idx.push(a, c, b, b, c, e)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}

/** A solid of revolution about +Z (facing the driver when placed with a frame facing them): profile [r, z] */
export function lathe(profile: [number, number][], seg = 24, sx = 1, sy = 1) {
  const g = new T.LatheGeometry(
    profile.map(([r, z]) => new T.Vector2(r, z)),
    seg,
  )
  // The profile's height runs along +Y; turned a quarter about X it runs along +Z
  g.rotateX(Math.PI / 2)
  g.scale(sx, sy, 1)
  return g
}

export function ellipsoid(rx: number, ry: number, rz: number, ws = 16, hs = 10) {
  return new T.SphereGeometry(1, ws, hs).scale(rx, ry, rz)
}

export function roundBox(w: number, h: number, d: number, r: number, seg = 2) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999)
}

/** A rounded rectangle in the XY plane, centred */
export function roundRect(w: number, h: number, r: number) {
  const s = new T.Shape()
  const x = w / 2
  const y = h / 2
  s.moveTo(-x + r, -y)
  s.lineTo(x - r, -y)
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x, y - r)
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + r, y)
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-x, -y + r)
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** A shape extruded along Z (centred on z = 0) with rounded edges and smooth normals */
export function extrude(shape: T.Shape, depth: number, bevel: number) {
  const g = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  })
  g.translate(0, 0, -depth / 2)
  const smoothG = toCreasedNormals(g, Math.PI / 4)
  g.dispose()
  return smoothG
}

/** A flat shape in the XY plane facing +Z */
export function flat(shape: T.Shape, curve = 10) {
  return new T.ShapeGeometry(shape, curve)
}

/** Points on an ellipse arc in the XY plane */
export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number, z = 0): XYZ[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z] as XYZ
  })
}

// ---------------------------------------------------------------------------
// Matcaps (one canvas each, shared by every mount; never disposed)
// ---------------------------------------------------------------------------

type Blob = [x: number, y: number, rx: number, ry: number, color: string, alpha: number]
const matcaps: Partial<Record<'gloss' | 'satin', T.Texture>> = {}

function paintMatcap(inner: string, mid: string, rim: string, blobs: Blob[]) {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')!
  const h = size / 2
  const body = c.createRadialGradient(h, h, 0, h, h, h)
  body.addColorStop(0, inner)
  body.addColorStop(0.72, mid)
  body.addColorStop(1, rim)
  c.fillStyle = body
  c.fillRect(0, 0, size, size)
  for (const [x, y, rx, ry, color, alpha] of blobs) {
    c.save()
    c.translate(x, y)
    c.scale(1, ry / rx)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.globalAlpha = alpha
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = g
    c.fillRect(-rx, -rx, rx * 2, rx * 2)
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

/**
 * gloss: piano black lacquer with the night city in it (a cool sky over the top, a sharp highlight at the upper left,
 * magenta street neon underneath, a little orange on the right). satin: soft-touch trim, a broad soft top light.
 */
export function matcap(kind: 'gloss' | 'satin') {
  const cached = matcaps[kind]
  if (cached) return cached
  const tex =
    kind === 'gloss'
      ? paintMatcap('#1e2130', '#0e0f17', '#28233a', [
          [128, 6, 150, 46, '#26325a', 0.8],
          [128, 0, 80, 10, '#6fd8ff', 0.3],
          [84, 58, 26, 12, '#ffffff', 0.7],
          [128, 254, 150, 52, '#ff3cf0', 0.42],
          [250, 150, 40, 70, '#ff6a1a', 0.26],
          [6, 130, 34, 80, '#3ef4ff', 0.22],
        ])
      : paintMatcap('#5c5f6e', '#3a3c48', '#24252e', [
          [128, 20, 170, 70, '#8a90aa', 0.6],
          [96, 70, 60, 34, '#b8bccc', 0.35],
          [128, 4, 120, 10, '#3ef4ff', 0.3],
          [128, 254, 140, 40, '#ff3cf0', 0.22],
        ])
  matcaps[kind] = tex
  return tex
}
