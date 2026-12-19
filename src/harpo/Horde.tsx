import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
} from 'three'
import { Batch, type XYZ } from '../build'
import { attackDuration, capacity, dissolve, type Night, type Zombie } from './night'

// Surface ids. The shader lights each one differently and dresses the garments per kind.
const CLOTH = 0,
  SHIRT = 1,
  SKIN = 2,
  DARK = 3,
  BONE = 4,
  EYE = 5,
  TRIM = 6,
  GORE = 7,
  PANTS = 8
// Kind masks. 0 is drawn for every kind; otherwise only the listed kinds see the triangles.
// The titan and armored enemy wear the brute's outfit; the dasher wears the runner's.
const WALKER = 1,
  RUNNER = 2,
  BRUTE = 4,
  TITAN = 8,
  ARMORED = 16,
  DASHER = 32

// One ring of a lofted form: height, centre depth, half width, front depth, back depth.
type Ring = [y: number, z: number, rx: number, front: number, back: number]

class Flesh extends Batch {
  private data: number[] = []
  private paint = new Color()
  private ink = '#ffffff'
  private look = [0, 0, 0, 0]
  // Weighted vertices swing around this height by the per-instance bend (elbow, knee, jaw).
  joint = 0
  use(surface: number, ink = '#ffffff', mask = 0, weight = 0) {
    this.ink = ink
    this.paint.set(ink)
    this.look = [surface, mask, weight, this.joint]
    return this
  }
  // Albedo stays flat; the shader does all the shading from the facet normals.
  override quad(...args: Parameters<Batch['quad']>) {
    args[4] = this.paint
    super.quad(...args)
    for (let k = 0; k < 4; k++) this.data.push(...this.look)
  }
  cube(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    this.box(x, y, z, w, h, d, this.ink, yaw)
  }
  // Most limbs end inside another form, so their caps are skipped to save vertices.
  limb(a: XYZ, b: XYZ, r: number, r2 = r, n = 5, caps = false) {
    this.rod(a, b, r, this.ink, n, r2, caps)
  }
  path(points: XYZ[], r: number, n = 3) {
    for (let i = 1; i < points.length; i++) this.limb(points[i - 1], points[i], r, r, n)
  }
  // Elliptical sections with separate front and back depth give the sculpted, faceted forms.
  loft(rings: Ring[], n = 8, grow = 0, x = 0, caps = true) {
    const point = ([y, z, rx, front, back]: Ring, i: number): XYZ => {
      const t = (i / n) * Math.PI * 2,
        c = Math.cos(t)
      return [x + (rx + grow) * Math.sin(t), y, z + ((c > 0 ? front : back) + grow) * c]
    }
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < n; i++)
        this.quad(
          point(rings[r], i),
          point(rings[r], i + 1),
          point(rings[r + 1], i + 1),
          point(rings[r + 1], i),
          this.paint,
        )
    if (!caps) return
    for (const ring of [rings[0], rings[rings.length - 1]]) {
      const center: XYZ = [x, ring[0], ring[1]]
      for (let i = 0; i < n; i++) this.quad(point(ring, i), point(ring, i + 1), center, center, this.paint)
    }
  }
  ball(x: number, y: number, z: number, r: number, n = 6) {
    const k = r * 0.6
    this.loft(
      [
        [y - r, z, k, k, k],
        [y, z, r, r, r],
        [y + r, z, k, k, k],
      ],
      n,
      0,
      x,
    )
  }
  override finish() {
    const geometry = super.finish()
    geometry.setAttribute('part', new Float32BufferAttribute(this.data, 4))
    geometry.setAttribute('bend', new InstancedBufferAttribute(new Float32Array(capacity), 1))
    return geometry
  }
}

// Head origin is the skull centre. The jaw hinges below the cheekbones.
function head() {
  const b = new Flesh()
  b.use(SKIN).loft(
    [
      [-0.042, 0.026, 0.07, 0.068, 0.055],
      [0.004, 0.006, 0.09, 0.097, 0.084],
      [0.058, -0.008, 0.098, 0.1, 0.104],
      [0.108, -0.02, 0.091, 0.083, 0.112],
      [0.15, -0.03, 0.064, 0.054, 0.086],
      [0.172, -0.036, 0.02, 0.016, 0.03],
    ],
    9,
  )
  for (const s of [-1, 1]) {
    // Sunken sockets, a scowling brow and gaunt cheekbones.
    b.use(DARK, '#07060b').cube(s * 0.041, 0.034, 0.088, 0.05, 0.034, 0.03, s * 0.22)
    b.use(EYE).cube(s * 0.041, 0.032, 0.106, 0.032, s > 0 ? 0.016 : 0.021, 0.009, s * 0.22)
    b.use(SKIN, '#b4b4b4').limb([s * 0.01, 0.05, 0.106], [s * 0.092, 0.08, 0.072], 0.017, 0.011, 4)
    b.use(SKIN, '#e6e6e6').limb([s * 0.048, -0.002, 0.096], [s * 0.096, 0.02, 0.026], 0.018, 0.012, 4)
    b.use(SKIN, '#a8a8a8').cube(s * 0.098, 0.03, -0.012, 0.02, s > 0 ? 0.05 : 0.032, 0.036)
  }
  // Rotted nose, torn lip and a broken row of teeth over the dark mouth.
  b.use(DARK, '#07060b').cube(0, 0.012, 0.1, 0.026, 0.032, 0.012)
  b.use(BONE, '#d9cca7').limb([0, 0.046, 0.104], [0, 0.022, 0.114], 0.008, 0.006, 3)
  b.use(DARK, '#050307').cube(0, -0.062, 0.052, 0.088, 0.052, 0.06)
  b.use(GORE, '#5c0911').cube(0, -0.024, 0.089, 0.086, 0.014, 0.022)
  for (let i = -3; i <= 3; i++) {
    const length = 0.016 + (((i * 7 + 9) % 3) + 1) * 0.005
    if (i === 2) continue
    b.use(BONE, i % 2 ? '#e8dcb4' : '#cdbf96').cube(
      i * 0.0132,
      -0.032 - length / 2,
      0.103 - Math.abs(i) * 0.005,
      0.011,
      length,
      0.009,
    )
  }
  // Hair and headgear set the kinds apart at a glance.
  b.use(DARK, '#101426', WALKER).loft(
    [
      [0.057, -0.067, 0.099, 0.024, 0.077],
      [0.122, -0.031, 0.109, 0.115, 0.115],
      [0.174, -0.035, 0.081, 0.082, 0.07],
      [0.198, -0.05, 0.035, 0.053, 0.047],
    ],
    9,
  )
  // An uneven swept fringe and a broken silhouette against the backlit signs.
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.035
    const y = 0.128 - Math.abs(x) * 0.24
    b.use(DARK, i % 2 ? '#232b43' : '#111621', WALKER)
    b.limb([x, y, 0.052], [x - 0.036, y - (i % 2 ? 0.049 : 0.068), 0.099], 0.029, 0.002, 4)
    b.limb([x, y + 0.03, 0.004], [x * 1.6 + 0.029, y + 0.079 + 0.018 * Math.sin(i * 2), -0.045], 0.032, 0.001, 4)
  }
  b.use(CLOTH, '#c4c4c4', RUNNER).loft(
    [
      [-0.07, -0.034, 0.116, 0.058, 0.1],
      [0.05, -0.036, 0.13, 0.074, 0.13],
      [0.16, -0.042, 0.11, 0.06, 0.122],
      [0.228, -0.052, 0.03, 0.02, 0.04],
    ],
    9,
  )
  b.use(TRIM, '#ffffff', RUNNER)
  for (const s of [-1, 1])
    b.path(
      [
        [s * 0.104, -0.07, 0.03],
        [s * 0.124, 0.06, 0.042],
        [s * 0.07, 0.172, 0.03],
        [0, 0.192, 0.026],
      ],
      0.007,
    )
  b.use(DARK, '#120f16', RUNNER)
  for (let i = -2; i <= 2; i++) b.limb([i * 0.03, 0.14, 0.05], [i * 0.042, 0.068, 0.1], 0.011, 0.004, 3)
  b.use(SHIRT, '#ffffff', BRUTE).loft(
    [
      [0.078, -0.012, 0.1, 0.1, 0.112],
      [0.114, -0.018, 0.096, 0.09, 0.116],
    ],
    9,
    0.006,
    0,
    false,
  )
  b.cube(0, 0.096, -0.136, 0.05, 0.04, 0.036)
  for (const s of [-1, 1]) b.limb([s * 0.012, 0.096, -0.14], [s * 0.05, 0.03, -0.17], 0.012, 0.006, 3)
  b.use(BONE, '#e0d4ae', BRUTE).cube(-0.036, 0.152, 0.012, 0.07, 0.02, 0.07, 0.3)
  b.use(DARK, '#1a0c10', BRUTE)
  for (let i = 0; i < 5; i++) b.cube(0.012 + i * 0.012, 0.158 - i * 0.004, 0.03 - i * 0.024, 0.004, 0.01, 0.022)
  // Titan: great oni horns with glowing tips, a slit third eye on the headband and a wild mane.
  for (const s of [-1, 1]) {
    b.use(BONE, '#a8977a', TITAN).limb([s * 0.044, 0.11, 0.03], [s * 0.09, 0.19, 0.012], 0.034, 0.027, 6)
    b.use(BONE, '#dccca2', TITAN).limb([s * 0.09, 0.19, 0.012], [s * 0.132, 0.262, -0.03], 0.027, 0.017, 6)
    b.use(TRIM, '#ffffff', TITAN).limb([s * 0.132, 0.262, -0.03], [s * 0.122, 0.33, -0.075], 0.017, 0.003, 5, true)
  }
  b.use(EYE, '#ffffff', TITAN).cube(0, 0.097, 0.092, 0.016, 0.03, 0.01)
  b.use(DARK, '#1c1127', TITAN)
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.42
    b.limb(
      [Math.sin(a) * 0.06, 0.15, -0.04 - Math.cos(a) * 0.03],
      [Math.sin(a) * 0.2, 0.06 - Math.abs(i) * 0.03, -0.17 - Math.cos(a) * 0.07],
      0.036,
      0.002,
      4,
    )
  }
  // An iron faceplate with a single hot sight, and the dasher's swept-back light fins.
  b.use(DARK, '#293549', ARMORED).cube(0, 0.045, 0.09, 0.225, 0.138, 0.077)
  b.use(TRIM, '#ffffff', ARMORED).cube(0, 0.049, 0.133, 0.194, 0.018, 0.012)
  b.ball(0, 0.049, 0.138, 0.031)
  for (const s of [-1, 1]) {
    b.use(DARK, '#15273a', DASHER).limb([s * 0.124, 0.06, 0.02], [s * 0.18, 0.25, -0.29], 0.053, 0.004)
    b.use(TRIM, '#ffffff', DASHER).limb([s * 0.14, 0.06, 0.05], [s * 0.18, 0.25, -0.29], 0.033, 0.003)
  }
  // Jaw bends open with the strike and chatters while walking.
  b.joint = -0.03
  b.use(SKIN, '#d2d2d2', 0, 1).loft(
    [
      [-0.03, 0.03, 0.074, 0.062, 0.045],
      [-0.08, 0.045, 0.06, 0.052, 0.032],
      [-0.12, 0.06, 0.028, 0.032, 0.02],
    ],
    8,
  )
  b.use(BONE, '#d9cca7', 0, 1).cube(-0.064, -0.076, 0.048, 0.012, 0.032, 0.054)
  b.use(GORE, '#4a060d', 0, 1).cube(0.03, -0.07, 0.096, 0.04, 0.03, 0.01)
  for (let i = -2; i <= 2; i++)
    b.use(BONE, '#e2d6ae', 0, 1).cube(
      i * 0.014,
      -0.05,
      0.101 - Math.abs(i) * 0.005,
      0.01,
      0.016 + (i & 1) * 0.006,
      0.009,
    )
  // The titan's tusks curl up from the jaw past the lip.
  b.use(BONE, '#efe2b8', TITAN, 1)
  for (const s of [-1, 1]) b.limb([s * 0.04, -0.09, 0.066], [s * 0.058, -0.012, 0.122], 0.014, 0.003, 4, true)
  return b.finish()
}

// Torso origin is the hip. Garment shells sit just outside the gaunt core.
function torso() {
  const b = new Flesh()
  const core: Ring[] = [
    [-0.12, 0, 0.145, 0.1, 0.11],
    [0.04, 0.012, 0.128, 0.088, 0.092],
    [0.24, 0.024, 0.158, 0.108, 0.104],
    [0.42, 0.02, 0.188, 0.108, 0.112],
    [0.525, 0, 0.212, 0.075, 0.1],
    [0.585, -0.005, 0.085, 0.06, 0.07],
  ]
  b.use(SHIRT).loft(core, 8)
  b.use(SKIN, '#c8c8c8').limb([0, 0.55, 0], [0, 0.7, 0.035], 0.05, 0.044, 6)
  b.use(SKIN, '#9a9a9a').limb([0.02, 0.6, 0.04], [0.03, 0.68, 0.07], 0.012, 0.008, 3)
  b.use(DARK, '#17151c').loft(
    [
      [-0.04, 0.004, 0.14, 0.096, 0.106],
      [0.01, 0.008, 0.136, 0.093, 0.1],
    ],
    8,
    0.012,
    0,
    false,
  )

  // Walker: a ruined office suit with a blood-soaked tie and ribs showing through a gash.
  b.use(CLOTH, '#ffffff', WALKER).loft([[-0.2, 0, 0.152, 0.106, 0.118], ...core.slice(1)], 8, 0.014, 0, false)
  b.use(SHIRT, '#ffffff', WALKER).limb([0, 0.3, 0.152], [0, 0.52, 0.098], 0.032, 0.026, 4)
  b.use(GORE, '#ff3022', WALKER).limb([0, 0.516, 0.142], [0.02, 0.24, 0.201], 0.022, 0.038, 4, true)
  b.use(CLOTH, '#8c8c8c', WALKER)
  for (const s of [-1, 1]) b.limb([s * 0.026, 0.28, 0.156], [s * 0.104, 0.505, 0.098], 0.018, 0.014, 3)
  for (let i = 0; i < 5; i++) {
    const x = -0.12 + i * 0.06
    b.cube(x, -0.235 - (i % 2) * 0.03, -0.12 + Math.abs(x) * 0.2, 0.05, 0.05 + (i % 3) * 0.02, 0.012)
  }
  b.use(GORE, '#af1b23', WALKER)
  for (let j = 0; j < 3; j++) {
    const y = 0.17 + j * 0.035
    b.limb([-0.12, y - 0.024, 0.115], [-0.045, y, 0.154], 0.012, 0.002, 3)
  }
  b.use(DARK, '#120408', WALKER).cube(0.15, 0.27, 0.085, 0.022, 0.17, 0.08, 0.75)
  b.use(BONE, '#ded1a8', WALKER)
  for (let i = 0; i < 3; i++) b.limb([0.172, 0.21 + i * 0.05, 0.05], [0.13, 0.22 + i * 0.05, 0.12], 0.009, 0.007, 3)

  // Runner: a baggy track hoodie with a neon zip and dangling drawstrings.
  b.use(CLOTH, '#ffffff', RUNNER).loft([[-0.17, 0, 0.152, 0.106, 0.118], ...core.slice(1)], 8, 0.022, 0, false)
  b.use(CLOTH, '#a8a8a8', RUNNER).cube(0, 0.04, 0.134, 0.19, 0.1, 0.02)
  b.cube(0, 0.555, -0.108, 0.2, 0.08, 0.08)
  b.use(TRIM, '#ffffff', RUNNER).path(
    [
      [0, -0.15, 0.13],
      [0, 0.24, 0.156],
      [0, 0.45, 0.152],
      [0, 0.56, 0.088],
    ],
    0.006,
  )
  b.use(SHIRT, '#d0d0d0', RUNNER)
  for (const s of [-1, 1]) b.limb([s * 0.036, 0.52, 0.12], [s * 0.046, 0.35, 0.168], 0.006, 0.006, 3)
  b.use(TRIM, '#ffffff', RUNNER)
  for (let j = 0; j < 3; j++)
    b.limb([0.066 + j * 0.018, 0.365, 0.151], [0.076 + j * 0.018, 0.402, 0.14], 0.005, 0.005, 3)

  // Brute: an open festival happi over a scarred bare chest, belly band and rope belt.
  b.use(CLOTH, '#ffffff', BRUTE).loft([[-0.26, -0.01, 0.16, 0.1, 0.13], ...core.slice(1)], 8, 0.016, 0, false)
  b.use(SKIN, '#e4e4e4', BRUTE).cube(0, 0.33, 0.148, 0.11, 0.3, 0.02)
  b.use(SKIN, '#bcbcbc', BRUTE)
  for (const s of [-1, 1]) b.cube(s * 0.03, 0.4, 0.156, 0.05, 0.07, 0.012, s * 0.2)
  b.use(DARK, '#14121c', BRUTE)
  for (const s of [-1, 1])
    b.path(
      [
        [s * 0.07, -0.25, 0.14],
        [s * 0.07, 0.2, 0.16],
        [s * 0.09, 0.45, 0.14],
        [s * 0.11, 0.56, 0.05],
      ],
      0.024,
      4,
    )
  b.use(TRIM, '#ffffff', BRUTE)
  for (const s of [-1, 1]) b.limb([s * 0.07, -0.25, 0.164], [s * 0.07, 0.2, 0.184], 0.006, 0.006, 3)
  b.cube(0, 0.33, -0.132, 0.12, 0.12, 0.01)
  b.use(DARK, '#14121c', BRUTE).cube(0, 0.33, -0.128, 0.08, 0.08, 0.012)
  b.use(SHIRT, '#ffffff', BRUTE).loft(
    [
      [0.0, 0.01, 0.135, 0.092, 0.1],
      [0.15, 0.02, 0.146, 0.1, 0.1],
    ],
    8,
    0.026,
    0,
    false,
  )
  b.use(SHIRT, '#c9b98e', BRUTE).loft(
    [
      [-0.06, 0.002, 0.14, 0.095, 0.104],
      [-0.02, 0.005, 0.138, 0.094, 0.102],
    ],
    8,
    0.04,
    0,
    false,
  )
  b.use(GORE, '#912625', BRUTE).limb([-0.014, 0.194, 0.161], [0.028, 0.334, 0.16], 0.012, 0.004, 4)
  b.use(DARK, '#160a0e', BRUTE)
  for (let i = 0; i < 5; i++) b.cube(-0.01 + i * 0.008, 0.2 + i * 0.028, 0.164, 0.03, 0.004, 0.006, 0.4)

  // Overlapping breastplate with a luminous chevron.
  for (const s of [-1, 1]) {
    b.use(DARK, '#34394b', ARMORED).cube(s * 0.098, 0.34, 0.157, 0.195, 0.29, 0.078, s * 0.16)
    b.use(TRIM, '#ffffff', ARMORED).limb([0, 0.27, 0.22], [s * 0.18, 0.41, 0.192], 0.015)
  }
  // Titan: violet curse cracks along the scar and lamellar tassets hung from the belt.
  b.use(TRIM, '#ffffff', TITAN)
  b.path(
    [
      [0.004, 0.19, 0.166],
      [0.03, 0.26, 0.168],
      [-0.01, 0.34, 0.168],
      [0.018, 0.42, 0.166],
      [0, 0.47, 0.162],
    ],
    0.007,
  )
  b.path(
    [
      [-0.01, 0.34, 0.168],
      [-0.04, 0.38, 0.166],
    ],
    0.005,
  )
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2
    const x = Math.sin(t) * 0.2,
      z = Math.cos(t) * 0.15
    b.use(DARK, '#2a2234', TITAN).cube(x, -0.15, z, 0.12, 0.16, 0.02, t)
    b.use(TRIM, '#ffffff', TITAN).cube(x * 1.04, -0.226, z * 1.06, 0.12, 0.012, 0.012, t)
  }
  return b.finish()
}

// Arm origin is the shoulder; the forearm and hand bend at the elbow.
function arm(side: number) {
  const b = new Flesh()
  b.use(CLOTH, '#ffffff', WALKER | RUNNER).limb([0, 0.05, 0], [0, -0.29, 0], 0.068, 0.054, 6, true)
  b.use(CLOTH, '#ffffff', BRUTE).limb([0, 0.06, 0], [0, -0.2, 0.01], 0.084, 0.104, 6, true)
  b.use(SKIN, '#d8d8d8', BRUTE).limb([0, -0.12, 0], [0, -0.29, 0], 0.074, 0.06, 6)
  b.use(TRIM, '#ffffff', RUNNER).limb([side * 0.064, 0.02, 0], [side * 0.052, -0.29, 0], 0.007, 0.007, 3)
  // Titan: layered lamellar shoulder guards laced with violet light.
  for (let i = 0; i < 3; i++) {
    const y = 0.07 - i * 0.075
    b.use(DARK, '#2a2234', TITAN).cube(side * (0.112 + i * 0.01), y, 0, 0.024, 0.08, 0.21 + i * 0.02)
    b.use(TRIM, '#ffffff', TITAN).cube(side * (0.12 + i * 0.01), y - 0.036, 0, 0.012, 0.01, 0.214 + i * 0.02)
  }
  b.joint = -0.29
  // Paired forearm cannons point forward as the lock completes.
  b.use(DARK, '#262d42', ARMORED, 1).limb([0, -0.3, 0], [0, -0.72, 0], 0.11, 0.086, 8, true)
  b.use(TRIM, '#ffffff', ARMORED, 1)
  for (const y of [-0.36, -0.65]) b.limb([0, y, 0], [0, y - 0.027, 0], 0.113, 0.113, 8)
  b.limb([0, -0.72, 0], [0, -0.73, 0], 0.059, 0.059, 8, true)
  b.use(CLOTH, '#ffffff', WALKER | RUNNER, 0.5).ball(0, -0.29, 0, 0.056)
  b.use(SKIN, '#d8d8d8', BRUTE, 0.5).ball(0, -0.29, 0, 0.062)
  b.use(CLOTH, '#ffffff', WALKER | RUNNER, 1).limb([0, -0.29, 0], [0, -0.47, 0.004], 0.054, 0.046, 6)
  b.use(SHIRT, '#ffffff', WALKER, 1).limb([0, -0.455, 0.004], [0, -0.49, 0.005], 0.047, 0.045, 6)
  b.use(TRIM, '#ffffff', RUNNER, 1).limb([side * 0.052, -0.29, 0], [side * 0.044, -0.47, 0.004], 0.007, 0.007, 3)
  b.use(SKIN, '#ffffff', BRUTE, 1).limb([0, -0.29, 0], [0, -0.5, 0.01], 0.064, 0.05, 6, true)
  b.use(SKIN, '#a4a4a4', BRUTE, 1).limb([side * 0.04, -0.32, 0.03], [side * 0.03, -0.46, 0.04], 0.008, 0.006, 3)
  b.use(DARK, '#2a2234', TITAN, 1).limb([0, -0.33, 0.008], [0, -0.48, 0.01], 0.074, 0.062, 6)
  b.use(TRIM, '#ffffff', TITAN, 1).limb([0, -0.33, 0.008], [0, -0.345, 0.008], 0.078, 0.078, 6)
  b.use(SKIN, '#e2e2e2', 0, 1).limb([0, -0.46, 0.004], [0, -0.555, 0.012], 0.034, 0.03, 5)
  if (side < 0) {
    // A torn sleeve on the left exposes the forearm bone.
    b.use(GORE, '#912625', WALKER | RUNNER, 1).cube(0, -0.39, 0.05, 0.06, 0.1, 0.012)
    b.use(BONE, '#e0d3a9', WALKER | RUNNER, 1).limb([0.008, -0.34, 0.056], [0.004, -0.46, 0.06], 0.011, 0.009, 4)
  }
  // Long clawed fingers curl toward the player.
  b.use(SKIN, '#ececec', 0, 1).cube(0, -0.592, 0.014, 0.074, 0.084, 0.032)
  b.use(SKIN, '#c4c4c4', 0, 1)
  for (let f = 0; f < 4; f++) {
    const x = (f - 1.5) * 0.019
    const length = f === 0 || f === 3 ? 0.05 : 0.064
    b.limb([x, -0.628, 0.018], [x * 1.15, -0.628 - length, 0.046], 0.0105, 0.0085, 4)
    b.use(BONE, '#cbbd90', 0, 1).limb(
      [x * 1.15, -0.628 - length, 0.046],
      [x * 1.2, -0.646 - length, 0.022],
      0.008,
      0.003,
      3,
    )
    b.use(SKIN, '#c4c4c4', 0, 1)
  }
  b.limb([-side * 0.03, -0.57, 0.03], [-side * 0.03, -0.63, 0.07], 0.011, 0.008, 4)
  if (side > 0) {
    // The titan drags an iron kanabo through its right fist, studded and banded with violet light.
    const along = (t: number): XYZ => [0, -0.46 - 0.68 * t, -0.04 + 0.28 * t]
    const radius = (t: number) => 0.03 + 0.042 * t
    b.use(DARK, '#3a3442', TITAN, 1).limb(along(0), along(1), radius(0), radius(1), 6, true)
    b.use(BONE, '#8c8494', TITAN, 1)
    for (const t of [0.52, 0.7, 0.88]) {
      const [x, y, z] = along(t)
      for (let k = 0; k < 4; k++) {
        const q = (k * Math.PI) / 2,
          r = radius(t)
        b.cube(x + Math.sin(q) * r, y + Math.cos(q) * r * 0.381, z + Math.cos(q) * r * 0.925, 0.026, 0.026, 0.026)
      }
    }
    b.use(TRIM, '#ffffff', TITAN, 1)
    for (const t of [0.36, 0.95]) b.limb(along(t), along(t + 0.04), radius(t) + 0.005, radius(t + 0.04) + 0.005, 6)
  }
  return b.finish()
}

// Leg origin is the hip; the shin and foot bend at the knee.
function leg(side: number) {
  const b = new Flesh()
  b.use(PANTS).limb([0, 0.04, 0], [0, -0.4, 0], 0.088, 0.066, 6)
  b.joint = -0.4
  b.use(PANTS, '#ffffff', 0, 0.5).ball(0, -0.4, 0.008, 0.066)
  const torn = side < 0 ? WALKER : 0
  b.use(PANTS, '#ffffff', (WALKER | RUNNER | BRUTE) & ~torn, 1).limb([0, -0.4, 0], [0, -0.72, -0.004], 0.062, 0.054, 6)
  if (torn) {
    // The walker drags a leg whose trousers are shredded to the shin bone.
    b.use(PANTS, '#ffffff', WALKER, 1).limb([0, -0.4, 0], [0, -0.55, 0], 0.062, 0.06, 6)
    b.use(PANTS, '#a0a0a0', WALKER, 1)
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * Math.PI * 2
      b.cube(Math.sin(t) * 0.055, -0.575 - (i % 2) * 0.02, Math.cos(t) * 0.055, 0.03, 0.05, 0.01, t)
    }
    b.use(SKIN, '#b8b8b8', WALKER, 1).limb([0, -0.55, 0], [0, -0.72, -0.004], 0.034, 0.03, 5)
    b.use(BONE, '#ddd0a6', WALKER, 1).limb([0, -0.56, 0.03], [0, -0.7, 0.026], 0.01, 0.008, 3)
  }
  b.use(DARK, '#2a1913', WALKER, 1).cube(0, -0.75, 0.04, 0.094, 0.064, 0.226)
  b.use(DARK, '#16151d', RUNNER, 1).cube(0, -0.748, 0.042, 0.1, 0.07, 0.236)
  b.use(TRIM, '#ffffff', RUNNER, 1).cube(0, -0.774, 0.042, 0.104, 0.012, 0.24)
  b.use(DARK, '#1b1a25', BRUTE, 1).limb([0, -0.58, 0], [0, -0.72, 0], 0.064, 0.06, 6)
  b.cube(0, -0.75, 0.048, 0.11, 0.064, 0.244)
  b.use(SHIRT, '#9c8c6c', BRUTE, 1).cube(side * 0.012, -0.735, 0.17, 0.004, 0.04, 0.006)
  // Titan: iron shin guards with a glowing rim.
  b.use(DARK, '#2a2234', TITAN, 1).cube(0, -0.56, 0.058, 0.13, 0.22, 0.03)
  b.use(TRIM, '#ffffff', TITAN, 1).cube(0, -0.452, 0.064, 0.134, 0.012, 0.03)
  return b.finish()
}

// Gait per kind: lean, stride, knee lift, arm reach, arm swing, elbow, splay, plus body width and hip sway.
const baseGaits = {
  walker: {
    kind: 0,
    lean: 0.06,
    stride: 0.36,
    knee: 0.55,
    reach: -1.22,
    swing: 0.14,
    elbow: -0.4,
    splay: 0.12,
    arm: 1,
    wide: 1,
    sway: 1,
  },
  runner: {
    kind: 1,
    lean: 0.17,
    stride: 0.5,
    knee: 1.05,
    reach: -0.5,
    swing: 0.85,
    elbow: -1.2,
    splay: 0.16,
    arm: 1,
    wide: 1,
    sway: 0.6,
  },
  brute: {
    kind: 2,
    lean: 0.12,
    stride: 0.3,
    knee: 0.42,
    reach: -0.32,
    swing: 0.32,
    elbow: -0.28,
    splay: 0.26,
    arm: 1.12,
    wide: 1.26,
    sway: 1,
  },
  // The titan lumbers: a short heavy stride, a rolling sway and the kanabo dragged low.
  titan: {
    kind: 3,
    lean: 0.16,
    stride: 0.26,
    knee: 0.36,
    reach: -0.24,
    swing: 0.22,
    elbow: -0.36,
    splay: 0.3,
    arm: 1.16,
    wide: 1.32,
    sway: 1.7,
  },
}
const gaits = {
  ...baseGaits,
  armored: { ...baseGaits.brute, kind: 4, reach: -0.72, swing: 0.19, splay: 0.12, wide: 1.32 },
  dasher: { ...baseGaits.runner, kind: 5, lean: 0.32, stride: 0.64, knee: 1.2, swing: 1, wide: 0.89 },
}
const hash = (id: number) => {
  const x = Math.sin(id * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

// Per-instance channels carry the kind and a seed (r), the attack flash (g) and the collapse (b).
function crowd() {
  const material = new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    toneMapped: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      attribute vec4 part;
      attribute float bend;
      varying vec3 rgb, pos, status;
      varying float surface;
      void main(){
        status = instanceColor;
        float kind = floor(status.x + .01);
        float outfit = kind == 5. ? 1. : kind >= 3. ? 2. : kind;
        bool shown = mod(floor(part.y / exp2(kind)), 2.) > .5 || mod(floor(part.y / exp2(outfit)), 2.) > .5;
        if(part.y > .5 && !shown){
          gl_Position = vec4(0., 0., 2., 1.);
          return;
        }
        rgb = color;
        surface = part.x;
        vec3 p = position;
        float a = bend * part.z;
        p.y -= part.w;
        p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz;
        p.y += part.w;
        vec4 local = instanceMatrix * vec4(p, 1.);
        pos = (modelMatrix * local).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * local;
      }`,
    fragmentShader: `
      uniform float time;
      varying vec3 rgb, pos, status;
      varying float surface;
      // Office suit, track hoodie and festival happi: jacket, inner layer, trousers.
      // The titan's happi is soaked near-black violet over a purple sash.
      vec3 dress(float m, float k){
        if(k == 5.) return m < .5 ? vec3(.012,.25,.38) : vec3(.016,.04,.09);
        if(k == 4.) return m < .5 ? vec3(.27,.06,.014) : vec3(.07,.055,.045);
        if(k > 2.5) return m < .5 ? vec3(.07,.035,.11) : m < 1.5 ? vec3(.36,.1,.52) : vec3(.035,.025,.055);
        if(m < .5) return k < .5 ? vec3(.05,.06,.1) : k < 1.5 ? vec3(.36,.035,.07) : vec3(.03,.055,.2);
        if(m < 1.5) return k < .5 ? vec3(.6,.58,.5) : k < 1.5 ? vec3(.05,.05,.06) : vec3(.66,.6,.46);
        return k < .5 ? vec3(.045,.045,.06) : k < 1.5 ? vec3(.07,.07,.09) : vec3(.16,.13,.09);
      }
      void main(){
        float noise = fract(sin(dot(floor(pos * 24.), vec3(19.1, 77.9, 16.2))) * 3247.3);
        if(noise < status.z) discard;
        float kind = floor(status.x + .01), seed = fract(status.x) / .9;
        vec3 tint = kind < .5 ? vec3(.05,1.,.78) : kind < 1.5 ? vec3(1.,.17,.43) : kind < 2.5 ? vec3(1.,.57,.04) : vec3(.62,.16,1.);
        if(kind == 4.) tint = vec3(1.,.19,.008);
        if(kind == 5.) tint = vec3(.02,.85,1.);
        float titan = kind == 3. ? 1. : 0.;
        vec3 n = normalize(cross(dFdx(pos), dFdy(pos)));
        vec3 v = normalize(cameraPosition - pos);
        vec3 albedo = rgb;
        if(surface < 1.5 || surface > 7.5) albedo *= dress(surface, kind);
        else if(surface < 2.5) albedo *= titan > .5 ? mix(vec3(.2,.22,.5), vec3(.32,.17,.42), seed) : mix(vec3(.22,.64,.41), vec3(.42,.51,.49), seed);
        // Moonlit key from above, violet bounce from the street and sign light from behind.
        vec3 key = normalize(vec3(-.35, .82, .45));
        float diff = max(dot(n, key), 0.);
        vec3 neon = mix(vec3(1.,.1,.45), vec3(.08,.75,1.), .5 + .5 * sin(pos.x * .31 + pos.z * .17));
        vec3 light = mix(vec3(.2,.07,.16), vec3(.18,.24,.4), n.y * .5 + .5) + vec3(.8,.84,1.) * diff * .95;
        light += neon * .55 * max(dot(n, normalize(vec3(-key.x, .1, -key.z))), 0.);
        light *= mix(.45, 1., smoothstep(0., .55, pos.y));
        vec3 c = albedo * light;
        float wet = surface > 1.5 && surface < 2.5 ? .22 : surface > 6.5 && surface < 7.5 ? .7 : surface > 3.5 && surface < 4.5 ? .35 : 0.;
        c += vec3(.75,.85,1.) * wet * pow(max(dot(n, normalize(key + v)), 0.), 20.);
        float rim = pow(1. - abs(dot(n, v)), 3.);
        c += (neon * .6 + tint * (.35 + .5 * titan)) * rim;
        // The titan's eyes burn violet and its trim pulses upward like rising miasma.
        if(surface > 4.5 && surface < 5.5) c = mix(vec3(2.2,.1,.06), vec3(1.5,.45,2.8), titan) * (.8 + .3 * sin(time * 6. + seed * 40.));
        else if(surface > 5.5 && surface < 6.5) c = tint * (1.2 + mix(.25 * sin(time * 3. + pos.y * 8.), .6 * sin(time * 4. - pos.y * 10.), titan));
        if(status.y < 0.) {
          // Special kills scatter upwards in alternating bands of light.
          float stripe = .5 + .5 * sin(pos.y * 24. + status.z * 18. + seed * 12.);
          vec3 glow = status.y < -1.5 ? mix(vec3(1.,.12,.01),vec3(1.,.9,.18),stripe)
                                        : mix(vec3(.56,.04,1.),vec3(.08,1.,.85),stripe);
          c = glow * (.8 + rim * 2.) + vec3(smoothstep(.84,1.,noise));
        } else {
          c += vec3(1.,.018,.025) * status.y;
          if(status.z > 0.) c = mix(c, tint * 2., smoothstep(0., .4, status.z));
        }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const parts = [torso(), head(), arm(-1), arm(1), leg(-1), leg(1)].map((geometry) => {
    const mesh = new InstancedMesh(geometry, material, capacity)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.setColorAt(0, new Color())
    return mesh
  })
  const bends = parts.map((part) => part.geometry.getAttribute('bend') as InstancedBufferAttribute)
  const base = new Object3D(),
    joint = new Object3D(),
    status = new Color()
  function pose(
    index: number,
    i: number,
    x: number,
    y: number,
    z: number,
    pitch: number,
    roll = 0,
    bend = 0,
    scale = 1,
  ) {
    joint.position.set(x, y, z)
    joint.rotation.set(pitch, 0, roll)
    joint.scale.setScalar(scale)
    joint.updateMatrix()
    parts[index].setMatrixAt(i, joint.matrix.premultiply(base.matrix))
    parts[index].setColorAt(i, status)
    bends[index].array[i] = bend
  }
  function animate(z: Zombie, i: number) {
    const g = gaits[z.kind]
    const fall = z.fall ? 1 - z.fall / dissolve : 0
    const strike = Math.min(1, z.attack / attackDuration(z.kind))
    const stride = z.kind === 'dasher' ? z.stride * 0.75 : z.stride
    const step = Math.sin(stride),
      phase = Math.cos(stride)
    const seed = hash(z.id)
    // Negative values distinguish special effects from the usual hit flash (0..1).
    const flash = z.vanish === 'dance' ? -1 : z.vanish === 'finisher' ? -2 : z.hit ? 1 : strike
    status.setRGB(g.kind + seed * 0.9, flash, fall)
    // The stance leg stays planted, so the hips dip as the stride opens.
    const height = 0.78 * Math.cos(g.stride * step) - 0.006
    base.position.set(z.x, (height + (z.vanish ? fall * fall : -fall * 0.65)) * z.size, z.z)
    base.rotation.set(z.vanish ? 0 : -fall * 1.3 - z.hit, z.yaw, step * 0.05 * g.sway, 'YXZ')
    base.scale.set(z.size * g.wide, z.size, z.size)
    base.updateMatrix()
    const pitch = g.lean + 0.03 * Math.cos(stride * 2) + strike * 0.22 - fall * 0.2
    const c = Math.cos(pitch),
      s = Math.sin(pitch)
    pose(0, i, 0, 0, 0, pitch, -step * 0.05)
    // The head rides on the neck and stays inside the hit sphere.
    const jaw = 0.08 + 0.1 * Math.max(0, Math.sin(stride * 0.5 + seed * 6)) + strike * 0.5 + fall * 0.4
    const nod = 0.1 - g.lean * 0.5 + 0.05 * step - strike * 0.35 - z.hit * 2
    pose(1, i, 0, 0.665 * c - 0.03 * s + 0.085, 0.665 * s + 0.03 * c + 0.02, nod, 0.19 * Math.cos(z.id), jaw, 1.14)
    for (let j = 0; j < 2; j++) {
      const side = 2 * j - 1
      const swing = step * side * g.swing
      const twitch = 0.08 * Math.sin(stride * 1.7 + seed * 9 + j * 2)
      const reach = (g.reach + swing + twitch) * (1 - strike) + (-1.5 + side * 0.08) * strike - fall * 1.2
      const elbow = (g.elbow + side * 0.08) * (1 - strike) - 0.12 * strike
      pose(2 + j, i, side * 0.2, 0.5 * c - 0.03 * s, 0.5 * s + 0.03 * c, reach, side * g.splay, elbow, g.arm)
      // The walker drags one leg with a short, stiff step.
      const drag = z.kind === 'walker' && z.id % 2 === 0 && j === 0
      const thigh = step * side * g.stride * (drag ? 0.6 : 1)
      const knee = (0.1 + g.knee * Math.max(0, -side * phase)) * (drag ? 0.35 : 1) + fall * 1.1
      pose(4 + j, i, side * 0.1, -0.02, 0, thigh - fall * 0.5, side * (drag ? 0.1 : 0.04), knee)
    }
  }
  function update({ zombies }: Night, time: number) {
    material.uniforms.time.value = time
    zombies.forEach(animate)
    for (const mesh of parts) {
      mesh.count = zombies.length
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
    for (const bend of bends) bend.needsUpdate = true
  }
  return {
    parts,
    update,
    dispose() {
      for (const part of parts) {
        part.geometry.dispose()
        part.dispose()
      }
      material.dispose()
    },
  }
}

export function Horde({ state }: { state: Night }) {
  const models = useMemo(crowd, [])
  useEffect(() => () => models.dispose(), [models])
  // The simulation clock freezes the glow while paused.
  useFrame(() => models.update(state, state.elapsed))
  return (
    <>
      {models.parts.map((part) => (
        <primitive key={part.uuid} object={part} />
      ))}
    </>
  )
}
