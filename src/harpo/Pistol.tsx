import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Mesh, Vector2, Vector3 } from 'three'
import { magazine, type Night } from './night'

type V = [number, number, number]
// One octagonal cross-section along the local Z axis: centre height, half width, half height, chamfer.
type Section = [z: number, y: number, w: number, h: number, c: number]
type Place = (p: V) => V

// Surface finishes read by the fragment shader.
const paint = 0,
  metal = 1,
  teal = 2,
  amber = 3,
  fabric = 4,
  rubber = 5,
  vent = 6,
  crystal = 7
// Parts the vertex shader moves on their own.
const body = 0,
  slide = 1,
  cell = 2,
  trigger = 3,
  hover = 4,
  orbit = 5

const same: Place = (p) => p
function pose(origin: V, pitch = 0, yaw = 0, roll = 0): Place {
  const turn = new Euler(pitch, yaw, roll, 'YXZ')
  const o = new Vector3(...origin)
  return (p) => new Vector3(...p).applyEuler(turn).add(o).toArray()
}
const along = (o: V, ...steps: [V, number][]): V =>
  steps.reduce<V>((p, [d, s]) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s], o)
// Two unit vectors square to `dir` and to each other.
function basis(dir: Vector3) {
  const u = (Math.abs(dir.y) > 0.95 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0)).cross(dir).normalize()
  return [u, dir.clone().cross(u)] as const
}

// Unlit-by-default mesh builder. Lighting is done per pixel, so faces carry flat colours plus a tag.
class Kit {
  private pos: number[] = []
  private rgb: number[] = []
  private tag: number[] = []
  private look: number[] = []
  private hub: number[] = []
  private index: number[] = []
  private tint = new Color()
  private surface = paint
  private part = body
  private slot = -1
  private tier = 1
  private coat = 1
  private spin = 0
  private pivot: V = [0, 0, 0]
  use(color: string, surface = paint, part = body, slot = -1) {
    this.tint.set(color)
    this.surface = surface
    this.part = part
    this.slot = slot
    return this
  }
  // Ornament settings for the parts built next: shown from grade `tier` on, popping out of
  // `pivot` when that grade is reached. Floating parts turn at `spin` radians per second.
  from(tier: number, pivot: V = [0, 0, 0], spin = 0) {
    this.tier = tier
    this.pivot = pivot
    this.spin = spin
    return this
  }
  // Parts built next belong to the wearer and keep their colours at every grade.
  plain() {
    this.coat = 0
    return this
  }
  private vertex(p: V) {
    this.pos.push(...p)
    this.rgb.push(this.tint.r, this.tint.g, this.tint.b)
    this.tag.push(this.surface, this.part, this.slot)
    this.look.push(this.tier, this.coat, this.spin)
    this.hub.push(...this.pivot)
  }
  tri(a: V, b: V, c: V) {
    const i = this.pos.length / 3
    for (const p of [a, b, c]) this.vertex(p)
    this.index.push(i, i + 1, i + 2)
  }
  quad(a: V, b: V, c: V, d: V) {
    const i = this.pos.length / 3
    for (const p of [a, b, c, d]) this.vertex(p)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  // Chamfered octagonal hull through the given sections, capped at both ends.
  loft(sections: Section[], x = 0, place = same) {
    const rings = sections.map(([z, y, w, h, c]) =>
      (
        [
          [w, h - c],
          [w - c, h],
          [c - w, h],
          [-w, h - c],
          [-w, c - h],
          [c - w, -h],
          [w - c, -h],
          [w, c - h],
        ] as const
      ).map(([u, v]) => place([x + u, y + v, z])),
    )
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < 8; j++)
        this.quad(rings[i - 1][j], rings[i - 1][(j + 1) % 8], rings[i][(j + 1) % 8], rings[i][j])
    for (const ring of [rings[0], rings[rings.length - 1]])
      for (let j = 1; j < 7; j++) this.tri(ring[0], ring[j], ring[j + 1])
    return this
  }
  // Block with every edge bevelled, centred on (x, y, z) in the placed frame.
  block(x: number, y: number, z: number, w: number, h: number, d: number, c: number, place = same) {
    const e = Math.min(c, w / 2, h / 2, d / 2)
    const iw = w / 2 - e,
      ih = h / 2 - e
    const ie = Math.min(e, iw, ih) / 2
    return this.loft(
      [
        [z + d / 2, y, iw, ih, ie],
        [z + d / 2 - e, y, w / 2, h / 2, e],
        [z - d / 2 + e, y, w / 2, h / 2, e],
        [z - d / 2, y, iw, ih, ie],
      ],
      x,
      place,
    )
  }
  // Plain box for inlays too small to show a bevel.
  box(x: number, y: number, z: number, w: number, h: number, d: number, place = same) {
    const p = (i: number, j: number, k: number) => place([x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2])
    const [a, b, c, e, f, g, j, k] = [
      p(-1, -1, 1),
      p(1, -1, 1),
      p(1, 1, 1),
      p(-1, 1, 1),
      p(-1, -1, -1),
      p(1, -1, -1),
      p(1, 1, -1),
      p(-1, 1, -1),
    ]
    this.quad(a, b, c, e)
    this.quad(g, f, k, j)
    this.quad(f, a, e, k)
    this.quad(b, g, j, c)
    this.quad(e, c, j, k)
    this.quad(b, a, f, g)
    return this
  }
  // Tapered n-gon tube; with a hole it becomes a ring with inner wall and flat annuli.
  tube(a: V, b: V, r: number, r2 = r, n = 8, hole = 0) {
    const A = new Vector3(...a),
      B = new Vector3(...b)
    const [u, v] = basis(B.clone().sub(A).normalize())
    const at = (p: Vector3, radius: number, i: number): V => {
      const t = (i * 2 * Math.PI) / n
      return p
        .clone()
        .addScaledVector(u, Math.cos(t) * radius)
        .addScaledVector(v, Math.sin(t) * radius)
        .toArray()
    }
    for (let i = 0; i < n; i++) {
      this.quad(at(A, r, i), at(A, r, i + 1), at(B, r2, i + 1), at(B, r2, i))
      if (hole) {
        this.quad(at(A, hole, i + 1), at(A, hole, i), at(B, hole, i), at(B, hole, i + 1))
        this.quad(at(A, hole, i), at(A, hole, i + 1), at(A, r, i + 1), at(A, r, i))
        this.quad(at(B, r2, i), at(B, r2, i + 1), at(B, hole, i + 1), at(B, hole, i))
      } else {
        this.tri(a, at(A, r, i + 1), at(A, r, i))
        this.tri(b, at(B, r2, i), at(B, r2, i + 1))
      }
    }
    return this
  }
  // Faceted crystal from tip a to tip b, widest `mid` of the way along.
  gem(a: V, b: V, r: number, n = 6, mid = 0.5) {
    const A = new Vector3(...a),
      B = new Vector3(...b)
    const [u, v] = basis(B.clone().sub(A).normalize())
    const centre = A.clone().lerp(B, mid)
    const ring = Array.from({ length: n }, (_, i): V => {
      const t = (i * 2 * Math.PI) / n
      return centre
        .clone()
        .addScaledVector(u, Math.cos(t) * r)
        .addScaledVector(v, Math.sin(t) * r)
        .toArray()
    })
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      this.tri(a, ring[j], ring[i])
      this.tri(b, ring[i], ring[j])
    }
    return this
  }
  chain(points: V[], radii: number[], n = 7) {
    for (let i = 1; i < points.length; i++) this.tube(points[i - 1], points[i], radii[i - 1], radii[i], n)
    return this
  }
  finish() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.setAttribute('tag', new Float32BufferAttribute(this.tag, 3))
    geo.setAttribute('look', new Float32BufferAttribute(this.look, 3))
    geo.setAttribute('pivot', new Float32BufferAttribute(this.hub, 3))
    geo.setIndex(this.index)
    return geo
  }
}

// Imaginary arcade energy sidearm held in a gloved right hand. Model points away along -Z;
// detail is concentrated on the rear, top and left side, which face the player.
// Ornaments for grades 2 to 5 are always in the mesh; the vertex shader hides those above the grade.
function model() {
  const k = new Kit()
  const steel = '#8ea4be',
    bright = '#d3e0ee',
    gun = '#4f5d78',
    ink = '#0d1324',
    navy = '#27396f',
    frame = '#172038',
    grip = '#1c2236',
    glove = '#2c3144',
    plate = '#3f4d70',
    jacket = '#1f2540',
    light = '#ffffff'

  // Slide: swept, chamfered shroud that rides back on every shot.
  k.use(steel, metal, slide).loft([
    [0.078, 0.014, 0.026, 0.026, 0.012],
    [0.07, 0.014, 0.036, 0.034, 0.013],
    [-0.11, 0.014, 0.039, 0.035, 0.013],
    [-0.16, 0.012, 0.034, 0.031, 0.012],
    [-0.188, 0.01, 0.027, 0.025, 0.01],
  ])
  // Rear face: inset plate, amber status ring and a teal core pip.
  k.use(ink, paint, slide).block(0, 0.014, 0.0795, 0.044, 0.044, 0.003, 0.008)
  k.use(light, amber, slide).tube([0, 0.014, 0.077], [0, 0.014, 0.0838], 0.016, 0.016, 12, 0.0108)
  k.use(gun, metal, slide).tube([0, 0.014, 0.077], [0, 0.014, 0.081], 0.0108, 0.0098, 12)
  k.use(light, teal, slide).tube([0, 0.014, 0.08], [0, 0.014, 0.0842], 0.0042, 0.0036, 8)
  // Rear sight fins with teal dots and an amber notch.
  for (const s of [-1, 1]) {
    k.use(ink, paint, slide).block(s * 0.02, 0.056, 0.058, 0.009, 0.018, 0.022, 0.003)
    k.use(light, teal, slide).box(s * 0.02, 0.0605, 0.0695, 0.0045, 0.0045, 0.002)
  }
  k.use(light, amber, slide).box(0, 0.0505, 0.068, 0.018, 0.0018, 0.003)
  // Energy cell cradle; the cell itself lifts out while reloading.
  for (const z of [0.031, -0.039]) k.use(gun, metal, slide).block(0, 0.052, z, 0.032, 0.012, 0.008, 0.003)
  k.use(light, teal, cell).tube([0, 0.061, 0.034], [0, 0.061, -0.042], 0.0078, 0.0078, 8)
  for (const z of [0.022, -0.004, -0.03])
    k.use(bright, metal, cell).tube([0, 0.061, z + 0.003], [0, 0.061, z - 0.003], 0.0118, 0.0118, 10)
  k.use(gun, metal, cell).tube([0, 0.061, 0.04], [0, 0.061, 0.032], 0.0098, 0.0098, 10)
  k.use(gun, metal, cell).tube([0, 0.061, -0.04], [0, 0.061, -0.048], 0.0098, 0.0088, 10)
  k.use(light, amber, cell).tube([0, 0.061, 0.04], [0, 0.061, 0.0412], 0.0042, 0.0042, 8)
  // Luminous spine that follows the slide's taper, flanked by heat vents.
  k.use(ink, paint, slide).loft([
    [-0.05, 0.0515, 0.007, 0.0035, 0.002],
    [-0.11, 0.0515, 0.007, 0.0035, 0.002],
    [-0.165, 0.0455, 0.006, 0.0035, 0.002],
  ])
  k.use(light, teal, slide).loft([
    [-0.054, 0.0556, 0.002, 0.0009, 0.0004],
    [-0.11, 0.0556, 0.002, 0.0009, 0.0004],
    [-0.162, 0.0496, 0.002, 0.0009, 0.0004],
  ])
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      k.use(light, vent, slide).box(s * 0.0165, 0.0492, -0.062 - i * 0.012, 0.011, 0.0022, 0.0055)
  k.use(ink, paint, slide).block(0, 0.047, -0.176, 0.006, 0.016, 0.01, 0.002)
  k.use(light, amber, slide).box(0, 0.0565, -0.176, 0.005, 0.004, 0.008)

  for (const s of [-1, 1]) {
    // Side armour with amber keel line, kinked teal circuit and a 12-cell charge gauge.
    k.use(navy, paint, slide).block(s * 0.0405, 0.012, -0.045, 0.006, 0.036, 0.13, 0.0025)
    k.use(light, amber, slide).box(s * 0.0438, -0.0035, -0.045, 0.002, 0.0022, 0.118)
    k.use(light, teal, slide).box(s * 0.0438, 0.0255, -0.025, 0.002, 0.002, 0.085)
    k.use(light, teal, slide).box(0, 0, 0, 0.002, 0.002, 0.03, pose([s * 0.0438, 0.0205, -0.0805], -0.33))
    k.use(light, teal, slide).box(s * 0.0438, 0.0156, -0.102, 0.002, 0.002, 0.016)
    for (let i = 0; i < magazine; i++)
      k.use(light, teal, slide, i).box(s * 0.0438, 0.0055, 0.014 - i * 0.0092, 0.0018, 0.0065, 0.0062)
    // Raked grip serrations at the rear of the slide.
    for (let i = 0; i < 5; i++)
      k.use(ink, paint, slide).box(0, 0, 0, 0.0016, 0.028, 0.0028, pose([s * 0.0368, 0.014, 0.064 - i * 0.0075], 0.28))
    // Bright cooling fins on the tapering nose.
    for (let i = 0; i < 5; i++) {
      const z = -0.118 - i * 0.0085
      k.use(bright, metal, slide).box(
        s * (0.039 - (0.005 * (-0.11 - z)) / 0.05 + 0.0012),
        0.012,
        z,
        0.0035,
        0.03,
        0.0035,
      )
    }
    // Exposed power conduit clamped along the frame.
    k.use(light, teal).tube([s * 0.031, -0.028, 0.03], [s * 0.031, -0.028, -0.13], 0.0028, 0.0028, 6)
    for (let i = 0; i < 4; i++) k.use(gun, metal).block(s * 0.031, -0.028, 0.01 - i * 0.045, 0.007, 0.009, 0.007, 0.002)
    k.use(light, amber).box(s * 0.0212, -0.056, -0.1, 0.0015, 0.002, 0.07)
  }

  // Frame, under-barrel pod, barrel and emitter crown.
  k.use(frame, paint).loft([
    [0.064, -0.034, 0.029, 0.016, 0.008],
    [-0.12, -0.034, 0.03, 0.016, 0.008],
    [-0.152, -0.031, 0.026, 0.012, 0.007],
  ])
  k.use(frame, paint).loft([
    [-0.055, -0.056, 0.019, 0.008, 0.005],
    [-0.148, -0.056, 0.021, 0.009, 0.005],
    [-0.166, -0.052, 0.015, 0.006, 0.004],
  ])
  k.use(light, amber).box(0, -0.052, -0.1665, 0.012, 0.005, 0.002)
  k.use(gun, metal).tube([0, 0.008, -0.12], [0, 0.008, -0.212], 0.0165, 0.0165, 10, 0.0105)
  k.use(light, teal).tube([0, 0.008, -0.19], [0, 0.008, -0.198], 0.0106, 0.0106, 10)
  k.use(ink, paint).tube([0, 0.008, -0.208], [0, 0.008, -0.2145], 0.0195, 0.0195, 12, 0.0125)
  k.use(light, amber).tube([0, 0.008, -0.2135], [0, 0.008, -0.2165], 0.0175, 0.0175, 12, 0.0135)
  // Trigger guard and trigger.
  k.use(gun, metal).chain(
    [
      [0, -0.048, -0.004],
      [0, -0.07, -0.012],
      [0, -0.077, -0.04],
      [0, -0.073, -0.07],
      [0, -0.052, -0.086],
    ],
    [0.0045, 0.0045, 0.0045, 0.0045, 0.0045],
    6,
  )
  k.use(bright, metal, trigger).chain(
    [
      [0, -0.049, -0.034],
      [0, -0.061, -0.037],
      [0, -0.068, -0.031],
    ],
    [0.0036, 0.0034, 0.003],
    6,
  )

  // Grip, raked back, with a glowing seam around the magwell base.
  const O: V = [0, -0.046, 0.04],
    D: V = [0, -0.961, 0.277],
    B: V = [0, 0.277, 0.961],
    F: V = [0, -0.277, -0.961],
    R: V = [1, 0, 0],
    U: V = [0, 1, 0]
  const g = pose(O, 1.29)
  k.use(grip, rubber).loft(
    [
      [0, 0, 0.026, 0.03, 0.01],
      [0.04, 0.002, 0.028, 0.032, 0.011],
      [0.1, 0.002, 0.027, 0.031, 0.011],
      [0.122, 0, 0.024, 0.027, 0.01],
    ],
    0,
    g,
  )
  k.use(ink, paint).block(0, 0, 0.128, 0.058, 0.068, 0.012, 0.004, g)
  k.use(light, teal).box(0, 0, 0.1215, 0.06, 0.07, 0.0025, g)

  // Swept blade rooted at `base` and rising to `top` along the local Y axis, with a glowing crest.
  const blade = (rows: [z: number, base: number, top: number][], place: Place, part: number) => {
    const w = 0.0016
    k.use(plate, paint, part).loft(
      rows.map(([z, b, t]): Section => [z, (b + t) / 2, w, (t - b) / 2, Math.min(w, (t - b) / 2) * 0.6]),
      0,
      place,
    )
    k.use(light, teal, part).loft(
      rows.map(([z, , t]): Section => [z, t, w * 1.3, 0.0011, 0.0005]),
      0,
      place,
    )
  }
  // Grade 2: swept dorsal fins along the nose, leaning outwards.
  for (const s of [-1, 1]) {
    k.from(2, [s * 0.031, 0.041, -0.12])
    blade(
      [
        [-0.096, -0.004, 0],
        [-0.103, -0.004, 0.016],
        [-0.124, -0.005, 0.014],
        [-0.168, -0.008, 0.002],
      ],
      pose([s * 0.031, 0.041, 0], 0, 0, -s * 0.55),
      slide,
    )
  }
  // Grade 3: a levitation pad on the spine and the crystal hovering over it.
  const perch: V = [0, 0.079, -0.085]
  k.from(3, [0, 0.055, -0.085])
  k.use(gun, metal, slide).tube([0, 0.0535, -0.085], [0, 0.0575, -0.085], 0.0098, 0.0098, 10, 0.0064)
  k.use(light, teal, slide).tube([0, 0.0566, -0.085], [0, 0.0592, -0.085], 0.0064, 0.0058, 10)
  k.from(3, perch, 1.3)
    .use(light, crystal, hover)
    .gem(along(perch, [U, 0.016]), along(perch, [U, -0.013]), 0.0078, 6, 0.55)
  // Grade 4: a dashed halo turning ahead of the muzzle and ventral fins under the pod.
  k.from(4, [0, 0.008, -0.232], -2.4)
  for (let i = 0; i < 6; i++) {
    const t = (i * Math.PI) / 3
    const at: V = [0.026 * Math.cos(t), 0.008 + 0.026 * Math.sin(t), -0.232]
    k.use(light, teal, orbit).block(0, 0, 0, 0.016, 0.0028, 0.004, 0.001, pose(at, 0, 0, t + Math.PI / 2))
  }
  for (const s of [-1, 1]) {
    k.from(4, [s * 0.0185, -0.0625, -0.11])
    blade(
      [
        [-0.068, -0.003, 0.002],
        [-0.08, -0.003, 0.013],
        [-0.128, -0.003, 0.011],
        [-0.152, -0.003, 0.001],
      ],
      pose([s * 0.0185, -0.0625, 0], 0, 0, -s * 2.62),
      body,
    )
  }
  // Grade 5: three shards circling the crystal and a second, faster halo.
  k.from(5, perch, -2.1)
  for (let j = 0; j < 3; j++) {
    const t = (j * 2 * Math.PI) / 3
    const away: V = [Math.cos(t), 0, Math.sin(t)]
    const at = along(perch, [away, 0.025], [U, -0.003])
    k.use(light, crystal, hover).gem(
      along(at, [away, 0.003], [U, 0.009]),
      along(at, [away, -0.002], [U, -0.006]),
      0.0042,
      5,
    )
  }
  k.from(5, [0, 0.008, -0.246], 3.4)
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4
    const at: V = [0.018 * Math.cos(t), 0.008 + 0.018 * Math.sin(t), -0.246]
    k.use(light, teal, orbit).block(0, 0, 0, 0.009, 0.0024, 0.003, 0.0008, pose(at, 0, 0, t + Math.PI / 2))
  }
  k.from(1).plain()

  // Gloved right hand: palm wraps the backstrap, thumb rides the left side.
  k.use(glove, fabric).loft(
    [
      [-0.006, 0.03, 0.03, 0.024, 0.012],
      [0.025, 0.032, 0.042, 0.03, 0.015],
      [0.085, 0.03, 0.043, 0.03, 0.015],
      [0.112, 0.026, 0.036, 0.025, 0.013],
    ],
    0.014,
    g,
  )
  k.use(plate, paint).block(0.014, 0.0635, 0.05, 0.05, 0.006, 0.062, 0.003, g)
  k.use(light, teal).box(0.014, 0.0672, 0.05, 0.003, 0.0016, 0.05, g)
  for (let i = 0; i < 3; i++) k.use(light, amber).box(0.032, 0.0668, 0.03 + i * 0.02, 0.008, 0.0014, 0.003, g)
  k.use(glove, fabric).chain(
    [
      [-0.02, -0.052, 0.074],
      [-0.034, -0.04, 0.05],
      [-0.042, -0.031, 0.016],
      [-0.044, -0.028, -0.012],
      [-0.0442, -0.0278, -0.019],
    ],
    [0.0145, 0.013, 0.0115, 0.0095, 0.006],
  )
  const thumb = pose([-0.038, -0.0225, 0.033], 0.25, 0.23)
  k.use(plate, paint).block(0, 0, 0, 0.015, 0.004, 0.034, 0.0015, thumb)
  k.use(light, teal).box(0, 0.0026, 0, 0.003, 0.0012, 0.028, thumb)
  for (let f = 0; f < 3; f++) {
    const at = along(O, [D, 0.03 + f * 0.029])
    const size = f === 2 ? 0.88 : 1
    const tip = along(at, [R, -0.032], [F, 0.012])
    k.use(glove, fabric).chain(
      [
        along(at, [R, 0.04], [B, 0.006]),
        along(at, [R, 0.037], [F, 0.03]),
        along(at, [R, 0.006], [F, 0.044]),
        along(at, [R, -0.025], [F, 0.031]),
        tip,
      ],
      [0.0115, 0.011, 0.0105, 0.0098, 0.0085].map((r) => r * size),
    )
    k.use(light, teal).box(...along(tip, [R, -0.008]), 0.002, 0.004, 0.004)
  }
  k.use(glove, fabric, trigger).chain(
    [
      [0.034, -0.046, 0.032],
      [0.036, -0.049, -0.004],
      [0.024, -0.056, -0.028],
      [0.006, -0.062, -0.036],
    ],
    [0.0112, 0.0105, 0.0095, 0.0085],
  )

  // Wrist, armoured cuff with light rings, and a piped sleeve trailing off-screen.
  const reach = new Vector3(0.55, -0.42, 0.72).normalize()
  const up = new Vector3(0, 1, 0).addScaledVector(reach, -reach.y).normalize()
  const out = reach.clone().cross(up)
  const arm = reach.toArray(),
    top = up.toArray(),
    edge = out.toArray()
  const wrist = (s: number, lift = 0, side = 0) => along([0.016, -0.128, 0.098], [arm, s], [top, lift], [edge, side])
  k.use(glove, fabric).tube(wrist(0), wrist(0.055), 0.03, 0.033, 10)
  k.use(plate, paint).tube(wrist(0.045), wrist(0.078), 0.043, 0.045, 12, 0.036)
  k.use(light, amber).tube(wrist(0.05), wrist(0.056), 0.0455, 0.0465, 12, 0.04)
  k.use(light, teal).tube(wrist(0.068), wrist(0.072), 0.0465, 0.047, 12, 0.04)
  k.use(jacket, paint).tube(wrist(0.074), wrist(0.26), 0.046, 0.062, 10)
  for (const s of [-1, 1])
    k.use(light, teal).tube(
      wrist(0.08, 0.0465 * 0.8, s * 0.0465 * 0.6),
      wrist(0.26, 0.0625 * 0.8, s * 0.0625 * 0.6),
      0.0022,
      0.0022,
      5,
    )
  return k.finish()
}

function uniforms() {
  return {
    motion: { value: new Vector2() },
    power: { value: 0 },
    level: { value: magazine },
    fill: { value: 1 },
    time: { value: 0 },
    grade: { value: 1 },
    // 0 right after a grade up, easing to 1 as the new look settles.
    rise: { value: 1 },
    // Accumulated turn of the floating parts, so a faster tempo never makes them jump.
    phase: { value: 0 },
    accent: { value: new Vector3(0.08, 1, 0.82) },
    coat: { value: new Vector3(1, 1, 1) },
    coatMix: { value: 0 },
    prism: { value: 0 },
    shine: { value: 1 },
    // Read on the CPU only: how fast `phase` advances.
    tempo: { value: 1 },
  }
}
type Uniforms = ReturnType<typeof uniforms>

// Glow colour, body paint, its strength and the rainbow sheen per grade, in linear RGB.
// Grade 1 is the original teal finish.
const finishes: [accent: V, coat: V, amount: number, prism: number][] = [
  [[0.08, 1, 0.82], [1, 1, 1], 0, 0],
  [[0.18, 0.55, 1], [0.1, 0.25, 1], 0.55, 0],
  [[0.68, 0.3, 1], [0.45, 0.12, 1], 0.6, 0],
  [[1, 0.16, 0.42], [0.9, 0.05, 0.15], 0.62, 0],
  [[1, 0.82, 0.38], [1, 0.62, 0.15], 0.7, 0.3],
]
const hue = new Color()
function refinish(u: Uniforms, grade: number) {
  const g = Math.max(1, Math.floor(grade))
  const beyond = g - finishes.length
  if (beyond <= 0) {
    const [accent, coat, amount, prism] = finishes[g - 1]
    u.accent.value.set(...accent)
    u.coat.value.set(...coat)
    u.coatMix.value = amount
    u.prism.value = prism
  } else {
    // Past the last finish the glow keeps stepping round the colour wheel, skipping the boost orange.
    let h = (0.33 + (beyond - 1) * 0.382) % 1
    if (h < 0.14 || h > 0.96) h = (h + 0.18) % 1
    hue.setHSL(h, 1, 0.6)
    u.accent.value.set(hue.r, hue.g, hue.b)
    hue.setHSL(h, 0.85, 0.5)
    u.coat.value.set(hue.r, hue.g, hue.b)
    u.coatMix.value = 0.7
    u.prism.value = Math.min(0.3 + beyond * 0.07, 0.75)
  }
  u.shine.value = 1 + 0.04 * Math.min(g - 1, 10)
  u.tempo.value = 1 + 0.1 * Math.min(Math.max(beyond, 0), 8)
}

export function Pistol({ state }: { state: Night }) {
  const geometry = useMemo(model, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  const parameters = useMemo(() => ({ uniforms: uniforms() }), [])
  const shown = useRef(0)
  const gun = useRef<Mesh>(null)
  useFrame((_, delta) => {
    if (state.paused) return
    // The grenade orb takes the hand while it is selected.
    if (gun.current) gun.current.visible = state.weapon !== 'grenade'
    const u = parameters.uniforms
    u.motion.value.set(state.flash / state.shotTime, Math.sin((Math.PI * state.reload) / state.reloadTime))
    u.power.value = state.boost > 0 ? 1 : 0
    u.level.value = state.reload ? magazine * (1 - state.reload / state.reloadTime) : state.ammo
    u.fill.value = u.level.value / magazine
    u.time.value = state.elapsed
    // A grade up sends light down the gun while the new ornaments pop out; the first frame does not.
    const grade = state.grade
    if (grade !== shown.current) {
      u.rise.value = shown.current && grade > shown.current ? 0 : 1
      shown.current = grade
      u.grade.value = grade
      refinish(u, grade)
    }
    u.rise.value = Math.min(1, u.rise.value + delta / 0.9)
    u.phase.value += delta * u.tempo.value
  })
  return (
    <mesh ref={gun} geometry={geometry} frustumCulled={false} raycast={() => {}}>
      <shaderMaterial
        args={[parameters]}
        vertexColors
        toneMapped={false}
        side={DoubleSide}
        vertexShader={`
          attribute vec3 tag;
          attribute vec3 look;
          attribute vec3 pivot;
          uniform vec2 motion;
          uniform float time;
          uniform float grade;
          uniform float rise;
          uniform float phase;
          varying vec3 rgb;
          varying vec3 vp;
          varying vec3 lp;
          varying vec3 kind;
          varying float coated;
          mat2 turn(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
          void main(){
            rgb=color;
            kind=tag;
            coated=look.y;
            lp=position;
            // Ornaments of a higher grade than the player's collapse out of sight.
            if(look.x>grade+.5){ gl_Position=vec4(0.,0.,2.,1.); return; }
            vec3 p=position;
            // The newest grade's ornaments pop out of their mounts, overshooting a little.
            if(look.x>1.5&&abs(look.x-grade)<.5){
              float q=rise-1.;
              p=pivot+(p-pivot)*(1.+2.70158*q*q*q+1.70158*q*q);
            }
            // Hovering crystals turn about their vertical axis and bob; halos turn about the barrel.
            float spin=look.z*phase;
            if(tag.y>3.5&&tag.y<4.5){
              p.xz=pivot.xz+turn(spin)*(p.xz-pivot.xz);
              p.y+=.004*sin(time*2.3+pivot.z*40.);
            }
            if(tag.y>4.5){
              vec2 axis=vec2(0.,.008);
              p.xy=axis+turn(spin)*(p.xy-axis);
            }
            float kick=motion.x*motion.x*(3.-2.*motion.x);
            float load=motion.y;
            // Slide, cell and crystals blow back; the trigger finger squeezes.
            if((tag.y>.5&&tag.y<2.5)||(tag.y>3.5&&tag.y<4.5)) p.z+=.022*kick;
            if(tag.y>2.5&&tag.y<3.5) p.z+=.006*kick;
            // The energy cell pops up and tips out while reloading.
            if(tag.y>1.5&&tag.y<2.5){
              vec3 o=vec3(0.,.061,-.004);
              p-=o;
              p.yz=turn(-.55*load)*p.yz;
              p+=o+vec3(0.,.05*load,.012*load);
            }
            float breathe=sin(time*1.7);
            float sway=sin(time*.83)+.5*sin(time*2.1+1.3);
            float angle=.24+.45*kick-.92*load+.012*breathe;
            p.yz=turn(angle)*p.yz;
            p.xy=turn(.38*load+.012*sway)*p.xy;
            p.xz=mat2(.95,-.31,.31,.95)*p.xz;
            float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
            float scale=.80*min(1.,aspect);
            p.xy*=scale;
            p.z*=.72;
            p+=vec3((.221+.004*sway)*scale,-.177-.21*load+.018*kick+.003*breathe,-.35+.031*kick);
            vp=p;
            // Depth grows with distance but stays just past the near plane, in front of the world.
            float d=-p.z;
            gl_Position=vec4(p.x*1.5/aspect,p.y*1.5,(.01*d-1.)*d,d);
          }`}
        fragmentShader={`
          uniform vec2 motion;
          uniform float power;
          uniform float level;
          uniform float fill;
          uniform float time;
          uniform float rise;
          uniform vec3 accent;
          uniform vec3 coat;
          uniform float coatMix;
          uniform float prism;
          uniform float shine;
          varying vec3 rgb;
          varying vec3 vp;
          varying vec3 lp;
          varying vec3 kind;
          varying float coated;
          // Night street reflected in the finish: dark sky, teal and coral neon, amber lamps below.
          vec3 night(vec3 r){
            float h=r.y;
            vec3 c=mix(vec3(.012,.014,.03),vec3(.05,.075,.16),smoothstep(-.1,.8,h));
            c+=vec3(1.,.42,.1)*exp(-abs(h+.12)*16.)*.55;
            c+=vec3(.1,.85,.75)*exp(-abs(h-.22)*28.)*.35;
            c+=vec3(.95,.25,.45)*exp(-abs(h-.05)*40.)*.18*(.6+.4*sin(r.x*9.));
            c+=vec3(1.)*pow(max(dot(r,normalize(vec3(-.5,.7,.6))),0.),60.)*3.;
            return c;
          }
          // Stripe that fades to its mean once it is too fine to resolve.
          float fine(float x){
            return mix(.5+.5*sin(x*6.2832),.5,smoothstep(.25,.6,fwidth(x)));
          }
          void main(){
            vec3 n=normalize(cross(dFdx(vp),dFdy(vp)));
            vec3 v=normalize(-vp);
            if(dot(n,v)<0.) n=-n;
            float nv=max(dot(n,v),0.);
            float fres=pow(1.-nv,4.);
            vec3 r=reflect(-v,n);
            vec3 l=normalize(vec3(-.5,.75,.45));
            float d=max(dot(n,l),0.);
            float spec=pow(max(dot(r,l),0.),48.);
            float m=kind.x;
            vec3 hot=mix(accent,vec3(1.,.32,.04),power);
            // Top grades shimmer through the spectrum unless the boost takes over.
            if(prism>0.){
              vec3 band=.55+.45*cos(6.2832*(vec3(0.,.33,.67)+lp.z*9.+lp.y*6.-time*.35));
              hot=mix(hot,band*max(hot.r,max(hot.g,hot.b)),prism*(1.-power));
            }
            vec3 warm=vec3(1.,.5,.08);
            // The gun's paint and metal take the grade's colour at the same brightness.
            vec3 base=rgb;
            if(coated>.5&&m<1.5){
              vec3 w=vec3(.299,.587,.114);
              base=mix(base,coat*dot(base,w)/max(dot(coat,w),.05),coatMix);
            }
            vec3 c;
            if(m>6.5){
              // Crystal lit from within, brightest along its facet edges.
              float edge=pow(1.-nv,1.5);
              c=hot*(.3+1.2*edge)*shine*(.9+.2*sin(time*3.1+lp.y*90.))+night(r)*.3+spec*1.6;
              c*=1.+motion.x;
            } else if(m>5.5){
              c=warm*(.1+1.9*motion.x*motion.x+.35*power);
            } else if(m>1.5&&m<3.5){
              vec3 g=m<2.5?hot:warm;
              if(kind.y>1.5&&kind.y<2.5&&m<2.5) g=mix(warm*.85,hot,fill);
              g*=.82+.3*pow(.5+.5*sin(lp.z*70.+time*5.),8.);
              g*=1.+1.2*motion.x;
              if(kind.z>-.5) g*=kind.z<level?1.:.07;
              c=g*1.2*(m<2.5?shine:1.);
            } else {
              vec3 env=night(r);
              if(m<.5){
                c=base*(.12+.8*d)+env*(.04+.6*fres)+spec*.55;
              } else if(m<1.5){
                float brushed=.9+.1*fine(lp.z*260.);
                c=base*(env*1.6*brushed+.06+.4*d)+spec*base*2.2;
              } else if(m<4.5){
                float weave=.86+.14*fine((lp.x+lp.y)*300.)*fine((lp.x-lp.y+lp.z)*300.);
                c=base*(.16+.78*d)*weave+env*.06*fres+vec3(.03,.16,.18)*fres;
              } else {
                float knurl=.8+.2*fine((lp.y+lp.z)*180.)*fine((lp.y-lp.z)*180.);
                c=base*(.12+.7*d)*knurl+env*.05*fres;
              }
            }
            // A band of light runs from the rear to the muzzle after a grade up.
            c+=hot*coated*(1.-rise)*exp(-abs(lp.z-mix(.1,-.26,rise))*45.)*1.6;
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
