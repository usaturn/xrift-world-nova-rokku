import { type City, side, type XYZ } from './build'
import { Fixture, art, ink, coal, steel, brass, ivory, aqua } from './fixtures'
import { eyeShop, shopCenter } from './layout'

const mint = '#60ffda',
  orange = '#ff9438',
  enamel = '#bcd5d0',
  petrol = '#185161'

// The large lens has its own moving surface. Keep its rim flush with the barrel in the static batch.
const frontage = -5.51
const barrel = { height: 1.61, depth: -2.018, radius: 0.438 }
export const wallLens = {
  center: [frontage + barrel.depth + barrel.radius * 0.64, barrel.height, shopCenter(eyeShop.bay)] as XYZ,
  radius: barrel.radius * 0.77,
}

// A stepped lens barrel. Each shoulder hides the edge of the next component.
function lens(f: Fixture, x: number, y: number, z: number, r: number, hue?: string) {
  const n = r > 0.2 ? 36 : 16
  f.button(x, y, z, r, r * 0.42, coal, n, r * 0.96)
  f.button(x, y, z + r * 0.42, r * 0.94, r * 0.12, brass, n)
  f.button(x, y, z + r * 0.54, r * 0.87, r * 0.09, ink, n, r * 0.8)
  if (hue) f.face(null, x, y, z + r * 0.64, r * 1.54, r * 1.54, hue, art.iris)
}

// Suspended over the back bench, visible through the full height of the central bay.
function wallEye(f: Fixture) {
  const y = barrel.height
  f.box(0, 0.51, -2.08, 1.79, 0.91, 0.47, petrol)
  f.face('mesh', 0, 0.57, -1.84, 1.64, 0.61, '#9aafb5')
  f.box(0, 0.99, -2.07, 1.84, 0.068, 0.54, steel)
  for (const s of [-1, 1]) {
    f.post(s * 0.68, 1.02, -2.13, 0.051, 1.63, steel)
    f.post(s * 0.68, y - 0.14, -2.13, 0.079, 0.28, brass)
    f.rod([0, y, -2.13], [s * 0.68, y, -2.13], 0.09, coal, 10)
    // The two neon arcs meet just outside the housing.
    const edge = (i: number): XYZ => {
      const u = i / 16
      return [1.83 * (u - 0.5), y + s * 0.55 * Math.sin(Math.PI * u), -2.02]
    }
    for (let j = 0; j < 16; j++) f.rod(edge(j), edge(j + 1), 0.019, mint)
  }
  f.button(0, y, -2.31, 0.476, 0.292, steel, 36)
  lens(f, 0, y, barrel.depth, barrel.radius)
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const at = (r: number): XYZ => [r * Math.cos(a), y + r * Math.sin(a), -2.004]
    f.rod(at(0.437), at(0.471), i % 3 ? 0.006 : 0.011, i % 3 ? ivory : orange, 5)
  }
  for (const s of [-1, 1]) {
    f.post(s * 0.68, 1.02, -2.13, 0.093, 0.038, brass)
    f.post(s * 0.68, 2.59, -2.13, 0.093, 0.146, petrol)
    f.box(s * 0.779, 0.557, -1.805, 0.035, 0.62, 0.05, brass)
    for (let i = 0; i < 4; i++) f.box(s * (0.47 + i * 0.07), 0.902, -1.831, 0.045, 0.018, 0.02, i ? mint : orange)
  }
  f.lamp(0, y, -1.71, 2.15, 1.48, '#196381')
}

// The upper row sits further back so both sets can be inspected from above.
function samples(f: Fixture) {
  const finishes = [aqua, '#ff6555', '#9a78ff', orange, mint, '#ff5093']
  for (let row = 0; row < 2; row++) {
    const z = -0.35 - row * 0.32,
      y = 0.95 + row * 0.52
    f.box(-1.43, y, z, 1.49, 0.065, 0.407, petrol)
    f.box(-1.43, y, z + 0.207, 1.47, 0.012, 0.01, mint)
    for (let i = 0; i < 3; i++) {
      const x = -1.43 + (i - 1) * 0.48,
        hue = finishes[row * 3 + i]
      f.shade(x, y + 0.034, z, 0.48, 0.388)
      f.post(x, y + 0.033, z, 0.143, 0.039, brass, 16, 0.116)
      f.post(x, y + 0.072, z, 0.059, 0.13, ink)
      f.button(x, y + 0.25, z - 0.133, 0.088, 0.142, enamel, 16, 0.17)
      f.button(x, y + 0.25, z - 0.153, 0.068, 0.022, coal)
      f.button(x, y + 0.25, z - 0.162, 0.043, 0.011, brass)
      lens(f, x, y + 0.25, z, 0.157, hue)
      f.box(x, y + 0.069, z + 0.148, 0.138, 0.064, 0.031, ink)
      for (let k = 0; k <= i + row * 3; k++)
        f.box(x - (i + row * 3) * 0.009 + k * 0.018, y + 0.07, z + 0.166, 0.009, 0.03, 0.006, hue)
    }
  }
  for (const x of [-2.14, -0.72]) {
    f.post(x, 0.91, -0.784, 0.024, 1.19, brass)
    f.box(x, 1.999, -0.527, 0.05, 0.046, 0.558, coal)
  }
  f.box(-1.43, 2, -0.28, 1.48, 0.052, 0.08, steel)
  f.box(-1.43, 1.968, -0.28, 1.41, 0.017, 0.067, ivory)
  f.lamp(-1.43, 1.96, -0.222, 2.24, 0.432, orange)
}

// Binocular phoropter on an articulated arm, with a separate chart and control desk.
function adjustment(f: Fixture) {
  f.box(1.952, 1.715, -0.687, 0.55, 0.717, 0.089, ink)
  f.face('chart', 1.952, 1.715, -0.638, 0.511, 0.664)
  f.post(1.952, 0.9, -0.687, 0.035, 0.469, steel)
  f.post(0.736, 0.9, -0.682, 0.087, 0.094, coal)
  f.post(0.736, 0.983, -0.682, 0.041, 1.058, enamel)
  f.post(0.736, 1.874, -0.682, 0.064, 0.143, brass)
  f.rod([0.736, 1.94, -0.682], [1.187, 1.94, -0.368], 0.051, steel, 8)
  f.post(1.187, 1.75, -0.368, 0.049, 0.256, coal)
  f.box(1.187, 1.735, -0.368, 0.542, 0.085, 0.118, enamel)
  for (const s of [-1, 1]) {
    const x = 1.187 + s * 0.196
    f.button(x, 1.59, -0.433, 0.195, 0.131, enamel, 20, 0.187)
    f.button(x, 1.59, -0.499, 0.106, 0.067, ink, 16)
    f.button(x, 1.59, -0.507, 0.062, 0.012, petrol, 16)
    f.button(x, 1.59, -0.302, 0.167, 0.024, petrol, 20)
    lens(f, x, 1.59, -0.278, 0.097, s < 0 ? '#41deff' : '#ff6245')
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      f.button(x + Math.cos(a) * 0.132, 1.59 + Math.sin(a) * 0.132, -0.278, 0.018, 0.018, i ? steel : orange, 6)
    }
    f.post(x, 1.773, -0.35, 0.05, 0.058, ink)
    f.post(x, 1.824, -0.35, 0.046, 0.014, brass)
    f.post(1.187 + s * 0.149, 0.917, -0.26, 0.014, 0.377, steel)
  }
  f.box(1.187, 1.288, -0.262, 0.342, 0.047, 0.108, coal)
  f.box(1.187, 0.937, -0.317, 0.64, 0.054, 0.36, enamel)
  f.box(1.884, 1.148, -0.49, 0.632, 0.348, 0.092, coal)
  f.face('focus', 1.884, 1.163, -0.44, 0.594, 0.28)
  f.box(1.884, 0.937, -0.32, 0.644, 0.078, 0.435, ink)
  for (let j = 0; j < 3; j++) {
    const x = 1.66 + j * 0.213
    f.post(x, 0.975, -0.317, 0.057, 0.053, steel)
    f.post(x, 1.026, -0.317, 0.046, 0.009, ink)
    f.box(x, 1.036, -0.29, 0.008, 0.005, 0.027, ivory)
    for (const dx of [-0.034, 0.034]) f.box(x + dx, 0.983, -0.177, 0.057, 0.018, 0.054, j === 2 ? orange : mint)
  }
}

export function cyberEye(c: City, z: number) {
  const f = new Fixture(c, 'optics', [frontage, 0, z], side)
  f.box(0, 0.03, -1.15, 5.3, 0.06, 2.39, coal)
  f.top('metal', 0, 0.062, -1.15, 5.21, 2.36, '#607780')
  f.box(0, 2.871, -1.14, 5.32, 0.29, 2.57, ink)
  f.face('workshop', 0, 1.394, -2.332, 5.3, 2.678)
  wallEye(f)
  for (const s of [-1, 1]) {
    const x = s * 1.43
    f.face('metal', s * 2.544, 1.394, -1.17, 2.33, 2.678, '#658891', art.print, -s * side)
    for (let j = 0; j < 5; j++) {
      const depth = -0.44 - j * 0.4
      f.box(s * 2.505, 1.39, depth, 0.064, 2.641, 0.056, j === 2 ? brass : coal)
      f.box(s * 1.378, 2.68, depth, 2.21, 0.076, 0.064, steel)
    }
    f.box(s * 2.452, 1.34, -1.32, 0.033, 0.027, 1.923, mint)
    f.box(s * 0.59, 2.635, -1.35, 0.077, 0.038, 1.84, ivory)
    f.box(s * 2.302, 1.344, -0.163, 0.138, 2.68, 0.436, petrol)
    f.box(s * 2.274, 1.34, 0.063, 0.024, 2.49, 0.02, mint)
    f.box(x, 0.459, -0.564, 1.632, 0.787, 1.031, petrol)
    f.face('metal', x, 0.462, -0.045, 1.56, 0.721, '#87a3ad')
    f.box(x, 0.872, -0.517, 1.669, 0.086, 1.102, coal)
    f.box(x, 0.865, 0.042, 1.625, 0.018, 0.02, mint)
    f.box(x, 0.139, -0.038, 1.657, 0.067, 0.056, brass)
    for (const dx of [-0.694, 0.694]) {
      f.box(x + dx, 0.503, -0.027, 0.172, 0.54, 0.044, coal)
      for (let i = 0; i < 8; i++) f.box(x + dx, 0.315 + i * 0.05, 0, 0.135, 0.018, 0.014, steel)
    }
    f.box(x, 2.381, -0.217, 1.61, 0.347, 0.15, ink)
    f.face(s < 0 ? 'samples' : 'adjust', x, 2.381, -0.138, 1.496, 0.299)
    f.box(x, 2.185, -0.231, 1.511, 0.035, 0.125, ivory)
    f.lamp(x, 2.157, -0.12, 2.13, 0.721, s < 0 ? mint : orange)
    // Frame the central entrance, keeping the display cases behind the jambs.
    f.box(s * 0.583, 1.334, -0.052, 0.08, 2.572, 0.214, ink)
    f.box(s * 0.584, 1.344, 0.06, 0.024, 2.399, 0.014, mint)
    f.box(s * 0.519, 1.31, -0.067, 0.033, 2.46, 0.065, steel)
    f.post(s * 0.551, 0.91, 0.089, 0.021, 0.518, brass)
    for (const h of [0.94, 1.398]) f.box(s * 0.566, h, 0.062, 0.064, 0.026, 0.096, brass)
    f.box(s * 0.484, 0.07, -0.928, 0.021, 0.012, 1.813, mint)
  }
  f.box(0, 2.634, -0.09, 4.54, 0.172, 0.281, petrol)
  f.box(0, 2.61, 0.058, 4.44, 0.018, 0.02, mint)
  f.box(0, 2.472, -0.071, 1.153, 0.149, 0.188, steel)
  f.box(0, 2.458, 0.028, 0.256, 0.061, 0.058, ink)
  f.box(0, 2.46, 0.061, 0.118, 0.018, 0.012, orange)
  f.box(0, 0.083, -0.026, 1.12, 0.041, 0.204, steel)
  samples(f)
  adjustment(f)
  f.face('nightVision', -1.43, 0.493, -0.032, 1.144, 0.242)
  f.box(1.43, 0.492, -0.024, 1.136, 0.601, 0.062, ink)
  c.screens.add(['adBios', 'adWork', 'adClean'], 15.95, ...f.p(1.43, 0.492, 0.013), 1.064, 0.532, side)
}
