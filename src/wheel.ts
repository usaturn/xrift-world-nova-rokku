import { Color, Float32BufferAttribute, Sphere, Vector3 } from 'three'
import { Batch, type City, type XYZ } from './build'
import atlas from './signs.json'

// Dimensions in metres, relative to the axle. The wheel faces southeast down the street.
export const wheel = {
  center: [-8.9, 11.9, -41.4] as XYZ,
  yaw: 0.305,
  radius: 8.7,
  cabins: 16,
  period: 152,
}
const tau = Math.PI * 2
const step = tau / wheel.cabins
const steel = '#628099',
  blue = '#20425f',
  enamel = '#ab2942',
  dark = '#101d30',
  brass = '#cf8863'
const apricot = '#ffb864',
  rose = '#ff355d',
  white = '#fff5cf',
  aqua = '#68efff'
const polar = (a: number, r: number, z: number): XYZ => [r * Math.cos(a), r * Math.sin(a), z]

// All parts share two draws (opaque and additive). The pavement pass clones the meshes
// and shares their uniforms, so the real wheel and its reflection stay in phase.
class Assembly extends Batch {
  private data: number[] = []
  motion = 0 // fixed, rotating, then one suspension point per cabin
  finishType = 0 // painted metal, neon, glass, chasing lights, crest
  override quad(...args: Parameters<Batch['quad']>) {
    super.quad(...args)
    for (let k = 0; k < 4; k++) this.data.push(this.motion, this.finishType)
  }
  override finish() {
    const g = super.finish()
    g.setAttribute('part', new Float32BufferAttribute(this.data, 2))
    // Cabin vertices are stored in pivot space and animated by the vertex shader.
    g.boundingSphere = new Sphere(new Vector3(0, -1, 0), 14)
    return g
  }
  beam(p: XYZ, q: XYZ, r: number, color: string, n = 5) {
    this.rod(p, q, r, color, n, r, false)
  }
  ring(r: number, z: number, thickness: number, color: string, count = 64) {
    for (let i = 0; i < count; i++)
      this.beam(polar((tau * i) / count, r, z), polar((tau * (i + 1)) / count, r, z), thickness, color)
  }
  lamp(p: XYZ, d: number, col: string) {
    this.card(...p, d, d, 0, undefined, col)
  }
}

// Reuse the park lettering from the direction sign on the ticket-office fascia.
export function parkName(city: City) {
  const [x, y] = atlas.rects.north
  const [cx, , cz] = wheel.center
  const dx = Math.sin(wheel.yaw),
    dz = Math.cos(wheel.yaw)
  city.signs.card(cx + 5.22 * dx, 3.29, cz + 5.22 * dz, 2.12, 0.95, wheel.yaw)
  city.signs.region(
    (x + 135) / atlas.width,
    1 - (y + 170) / atlas.height,
    (x + 369) / atlas.width,
    1 - (y + 47) / atlas.height,
  )
}

function station(b: Assembly, glow: Assembly) {
  const y = -wheel.center[1]
  b.box(0, y + 0.29, 0, 13.1, 0.58, 7.6, dark)
  b.box(0, y + 0.62, 0, 12.96, 0.13, 7.53, steel)
  // Four flared piers straddle both rims. No strut crosses the path of a cabin.
  for (const face of [-1, 1]) {
    for (const side of [-1, 1]) {
      const base = side * 5.32
      const rail = (u: number, t: number): XYZ => [
        (base + u) * (1 - t) + u * 0.39 * t,
        y + 0.78 + (-y - 0.78) * t,
        face * (2.94 - 1.24 * t),
      ]
      b.box(base, y + 0.92, face * 2.94, 1.33, 0.52, 1.29, blue)
      b.box(base, y + 1.18, face * 2.94, 1.21, 0.12, 1.22, brass)
      for (const u of [-0.42, 0.42]) b.beam(rail(u, 0), rail(u, 1), 0.136, steel, 8)
      for (let j = 0; j < 13; j++) {
        const u = j % 2 ? 0.42 : -0.42
        b.beam(rail(u, j / 13), rail(-u, (j + 1) / 13), 0.069, blue)
        b.beam(rail(u, j / 13), rail(-u, j / 13), 0.046, steel)
      }
      if (face > 0) {
        b.finishType = 1
        for (let i = 0; i < 8; i++) {
          const led = (t: number): XYZ => {
            const v = rail(side * 0.42, t)
            v[2] += 0.14
            return v
          }
          b.beam(led(i * 0.107 + 0.06), led(i * 0.107 + 0.148), 0.037, i < 2 ? rose : apricot)
        }
        b.finishType = 0
      }
    }
    b.rod([0, 0, face * 1.54], [0, 0, face * 2.04], 1.01, blue, 24, 0.91)
  }
  b.rod([0, 0, -1.96], [0, 0, 2.11], 0.55, dark, 16)
  for (const [r, z, col] of [
    [1.21, 2.07, enamel],
    [1.09, 2.17, brass],
    [1.02, 2.22, dark],
  ] as const)
    b.rod([0, 0, z - 0.12], [0, 0, z], r, col, 40)
  b.finishType = 1
  b.ring(1.12, 2.18, 0.04, apricot, 48)
  for (let i = 0; i < 32; i++) b.lamp(polar((tau * i) / 32, 1.17, 2.18), 0.065, white)
  b.finishType = 4
  b.card(0, 0, 2.23, 2.04, 2.04)
  glow.lamp([0, 0, 2.33], 5.2, rose)
  b.finishType = 0

  // Raised boarding platform, ticket windows and a lantern canopy on the near side.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      b.box(side * (4.25 - i * 0.31), y + 0.071 * (i + 1), 4.52, 0.34, 0.142 * (i + 1), 1.91, blue)
    for (const x of [1.24, 2.85]) b.box(side * x, y + 1.87, 4.03, 0.138, 2.43, 0.16, enamel)
    b.box(side * 2.03, y + 1.27, 4, 1.52, 1.1, 0.3, dark)
    b.box(side * 2.03, y + 2.21, 4, 1.52, 0.97, 0.19, apricot)
    for (let j = 0; j < 6; j++) b.box(side * (1.39 + 0.25 * j), y + 2.23, 4.11, 0.034, 1, 0.057, dark)
    b.box(side * 2.03, y + 1.74, 4.15, 1.69, 0.077, 0.48, brass)
  }
  b.box(0, y + 0.33, 4.56, 5.98, 0.69, 1.91, blue)
  b.box(0, y + 3.11, 4, 6.64, 0.28, 2.05, dark)
  b.box(0, y + 3.29, 5.11, 2.25, 1.04, 0.2, brass)
  for (const x of [-3.2, 3.2]) {
    b.box(x, y + 3.25, 4, 0.26, 0.15, 2.43, enamel)
    b.rod([x, y + 3.33, 5.06], [x, y + 3.53, 5.06], 0.105, brass, 8, 0.042)
  }
  for (let i = 0; i < 4; i++)
    b.box(0, y + 3.28 + i * 0.108, 4, 6.88 - i * 0.36, 0.14, 2.35 - i * 0.42, i % 2 ? blue : steel)
  b.finishType = 1
  b.box(0, y + 3.1, 5.04, 6.6, 0.061, 0.06, rose)
  for (const s of [-1, 1]) b.box(0, y + 3.29 + s * 0.505, 5.207, 2.25, 0.031, 0.039, apricot)
  for (let i = -6; i <= 6; i++) {
    if (Math.abs(i) < 3) continue
    b.rod([i * 0.47, y + 2.52, 4.86], [i * 0.47, y + 2.92, 4.86], 0.135, i % 3 === 0 ? white : rose, 8)
    b.box(i * 0.47, y + 2.96, 4.86, 0.14, 0.1, 0.14, brass)
    glow.lamp([i * 0.47, y + 2.77, 5.03], 1.03, i % 3 === 0 ? apricot : rose)
  }
}

// Double lattice rim with end plates, transverse suspension pins and paired spoke fans.
function rotor(b: Assembly, glow: Assembly) {
  const r = wheel.radius
  b.motion = glow.motion = 1
  for (const f of [-1, 1]) {
    const z = f * 1.01
    b.finishType = 0
    b.ring(r + 0.22, z, 0.097, enamel)
    b.ring(r - 0.29, z, 0.068, steel)
    b.ring(1.84, z * 0.57, 0.104, brass, 32)
    for (let i = 0; i < wheel.cabins; i++) {
      const a = step * i
      for (let k = 0; k < 4; k++) {
        const left = polar(a + (k * step) / 4, r - 0.29, z)
        const right = polar(a + ((k + 0.5) * step) / 4, r + 0.22, z)
        b.beam(left, right, 0.034, steel, 4)
        b.beam(right, polar(a + ((k + 1) * step) / 4, r - 0.29, z), 0.034, brass, 4)
      }
      for (const s of [-1, 1]) {
        b.beam(
          polar(a + step * 0.5 + s * 0.22, 0.7, 0.49 * f),
          polar(a + step * (0.5 + s * 0.042), r - 0.29, z),
          0.066,
          steel,
        )
        b.beam(polar(a + step * 0.5, 1.84, z * 0.57), polar(a + step * (0.5 + s * 0.5), r - 0.29, z), 0.026, blue, 4)
      }
      b.beam(polar(a + step * 0.5, r - 0.28, z), polar(a + step * 0.5, r + 0.22, z), 0.087, enamel)
      if (f > 0) {
        const track = (d: number) => polar(a + step * 0.5, d, 0.63 + 0.056 * d)
        b.beam(track(1.78), track(8.46), 0.088, dark)
        b.finishType = 3
        for (let j = 0; j < 7; j++) {
          const d = 1.86 + 0.92 * j
          b.beam(
            polar(a + step * 0.5, d, 0.72 + 0.056 * d),
            polar(a + step * 0.5, d + 0.75, 0.72 + 0.056 * (d + 0.75)),
            0.055,
            rose,
          )
        }
        b.finishType = 0
      }
    }
    b.finishType = 1
    b.ring(r + 0.25, z + f * 0.097, 0.04, f > 0 ? rose : aqua)
    b.ring(r - 0.29, z + f * 0.075, 0.034, f > 0 ? apricot : rose)
  }
  for (let i = 0; i < wheel.cabins; i++) {
    const a = i * step
    b.finishType = 0
    b.rod(polar(a, r, -1.16), polar(a, r, 1.16), 0.12, steel, 8)
    b.rod(polar(a, r, 1.08), polar(a, r, 1.21), 0.22, brass, 10)
    b.finishType = 1
    b.rod(polar(a, r, 1.208), polar(a, r, 1.236), 0.127, white, 10)
    glow.lamp(polar(a, r, 1.26), 1.7, apricot)
    b.finishType = 3
    glow.finishType = 3
    for (let j = 1; j < 12; j++) {
      const theta = a + (j * step) / 12
      b.lamp(polar(theta, r, 1.13), 0.114, white)
      glow.lamp(polar(theta, r, 1.17), 0.78, rose)
    }
    glow.finishType = 0
  }
}

const liveries = ['#c82247', '#008899', '#b64072', '#d76820']
const numerals = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f]
function numberPlate(b: Assembly, number: number) {
  for (const [index, n] of [Math.floor(number / 10), number % 10].entries()) {
    const x = (index - 0.5) * 0.146
    for (const [k, [dx, dy]] of [
      [0, 2],
      [1, 1],
      [1, -1],
      [0, -2],
      [-1, -1],
      [-1, 1],
      [0, 0],
    ].entries()) {
      if (numerals[n] & (1 << k))
        b.card(x + dx * 0.049, -1.78 + dy * 0.047, 0.77, dx ? 0.024 : 0.091, dx ? 0.088 : 0.024, 0, undefined, white)
    }
  }
}
function cabin(b: Assembly, glow: Assembly, i: number) {
  b.motion = glow.motion = i + 2
  b.finishType = 0
  const paint = liveries[i % 4]
  const light = i % 4 === 1 ? '#73faff' : i % 4 === 2 ? '#ffab99' : '#ffcb79'
  // Octagonal body with tapered shoulders, wraparound glazing and a raised sill.
  const corner = (k: number, y: number, r: number): XYZ => {
    const t = ((k + 0.5) * tau) / 8
    return [r * Math.sin(t), y, 0.94 * r * Math.cos(t)]
  }
  const band = (y1: number, r1: number, y2: number, r2: number, col: string) => {
    for (let j = 0; j < 8; j++) {
      const color = new Color(col).multiplyScalar(0.8 + 0.2 * Math.cos((j * Math.PI) / 4))
      b.quad(corner(j, y1, r1), corner(j + 1, y1, r1), corner(j + 1, y2, r2), corner(j, y2, r2), color)
    }
  }
  for (const z of [-0.5, 0.5]) {
    for (const s of [-1, 1]) b.beam([0, 0, z], [s * 0.4, -0.54, z], 0.055, brass)
    b.rod([0, 0, z - 0.098], [0, 0, z + 0.098], 0.144, dark, 8)
  }
  b.rod([0, -0.54, 0], [0, -0.41, 0], 0.48, paint, 8, 0.22)
  band(-0.64, 0.89, -0.49, 0.41, paint)
  band(-0.757, 0.89, -0.64, 0.89, dark)
  band(-1.986, 0.813, -1.564, 0.847, paint)
  band(-2.14, 0.556, -1.986, 0.813, steel)
  b.rod([0, -2.145, 0], [0, -2.12, 0], 0.56, dark, 8)
  b.rod([0, -2.174, 0], [0, -2.141, 0], 0.41, blue, 8)
  for (const s of [-1, 1]) {
    b.box(0, -1.78, s * 0.741, 0.58, 0.31, 0.048, dark)
    b.box(s * 0.222, -1.784, 0.781, 0.038, 0.135, 0.038, brass)
    b.box(0, -1.285, s * 0.735, 0.64, 0.04, 0.034, brass)
    for (const u of [-1, 1]) b.box(u * 0.31, -1.233, s * 0.735, 0.032, 0.97, 0.038, steel)
  }
  for (let j = 0; j < 8; j++) b.beam(corner(j, -1.59, 0.845), corner(j, -0.72, 0.831), 0.043, dark, 5)
  b.finishType = 2
  band(-1.55, 0.833, -0.75, 0.81, light)
  b.finishType = 1
  band(-0.737, 0.894, -0.677, 0.894, light)
  band(-1.596, 0.849, -1.537, 0.849, brass)
  band(-2.018, 0.8, -1.964, 0.817, light)
  numberPlate(b, i + 1)
  glow.lamp([0, -1.1, 0.91], 2.27, light)
}

export function wheelGeometry() {
  const b = new Assembly(),
    glow = new Assembly()
  station(b, glow)
  rotor(b, glow)
  for (let i = 0; i < wheel.cabins; i++) cabin(b, glow, i)
  return { body: b.finish(), lights: glow.finish() }
}
