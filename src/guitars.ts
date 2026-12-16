import { side, type City, type Tile } from './build'
import { Fixture, art, brass, coal, ink, ivory, steel } from './fixtures'
import { guitarShop, shopCenter } from './layout'

export const guitarOrigin = [5.51, 0, shopCenter(guitarShop.bay)] as const
const wood = '#69291c',
  enamel = '#124442',
  honey = '#ffb458',
  mint = '#64ffe6'

// The indoor prints use the sign atlas without the outdoor rain and scan lines.
function sign(f: Fixture, key: Tile, x: number, y: number, z: number, w: number, h: number, yaw = 0) {
  f.batch.finishId = art.sign
  f.batch.card(...f.p(x, y, z), w, h, f.yaw + yaw, key)
  f.batch.finishId = art.paint
}

// Cloth grille, piping, corner protectors and a valve-amp control strip.
function amp(f: Fixture, x: number, z: number, trim: string) {
  const y = 0.402
  f.box(x, y, z - 0.17, 0.686, 0.516, 0.34, ink)
  f.box(x, y - 0.048, z, 0.637, 0.377, 0.014, trim)
  f.face('mesh', x, y - 0.048, z + 0.009, 0.61, 0.351, '#ffddac', art.lit)
  sign(f, 'badge', x, y + 0.036, z + 0.012, 0.189, 0.072)
  f.box(x, y + 0.197, z, 0.632, 0.077, 0.012, trim)
  for (const s of [-1, 1]) {
    for (const dy of [-0.232, 0.232]) f.box(x + s * 0.322, y + dy, z, 0.042, 0.047, 0.04, steel)
    f.box(x + s * 0.249, 0.124, z - 0.169, 0.077, 0.041, 0.204, coal)
    f.box(x + s * 0.104, 0.678, z - 0.152, 0.035, 0.048, 0.043, trim)
  }
  f.box(x, 0.699, z - 0.152, 0.207, 0.027, 0.037, wood)
  for (let i = 0; i < 7; i++) {
    const u = x - 0.171 + i * 0.057
    f.button(u, y + 0.196, z + 0.006, 0.021, 0.024, coal, 8, 0.017)
    f.box(u + 0.006 * Math.cos(i), y + 0.205, z + 0.032, 0.004, 0.009, 0.003, ivory)
  }
  f.button(x - 0.253, y + 0.196, z + 0.007, 0.018, 0.008, ink)
  f.button(x + 0.26, y + 0.196, z + 0.007, 0.011, 0.012, '#ff351b')
}

function spot(f: Fixture, x: number, y: number, z: number) {
  f.post(x, y, z, 0.074, 0.08, brass, 14, 0.042)
  f.post(x, y - 0.014, z, 0.062, 0.014, ivory, 14)
  f.lamp(x, y, z + 0.08, 0.73, 0.36, honey)
}

function showcase(f: Fixture, s: number) {
  const x = s * 1.45
  // The counter is open to the street. The lower cabinets are working-size combos.
  f.box(x, 0.388, -0.322, 1.57, 0.72, 0.48, wood)
  f.box(x, 0.075, -0.26, 1.562, 0.062, 0.638, ink)
  for (const dx of [-0.364, 0.364]) amp(f, x + dx, 0.017, dx * s < 0 ? brass : steel)
  f.box(x, 0.757, -0.226, 1.584, 0.069, 0.622, wood)
  f.box(x, 0.751, 0.09, 1.582, 0.016, 0.018, brass)
  f.box(x, 1.53, -0.56, 1.56, 1.68, 0.12, ink)
  const years = s < 0 ? (['tag1959', 'tag1964', 'tag1972'] as const) : (['tag1972', 'tag1964', 'tag1959'] as const)
  for (const [i, year] of years.entries()) {
    const u = x + (i - 1) * 0.5
    sign(f, 'walnut', u, 1.539, -0.496, 0.505, 1.504)
    f.city.contact.card(...f.p(u, 1.105, -0.49), 0.588, 0.786, f.yaw)
    f.city.contact.card(...f.p(u, 1.638, -0.49), 0.164, 1.087, f.yaw)
    spot(f, u, 2.19, -0.19)
    f.shade(u, 0.793, -0.25, 0.423, 0.328)
    // Padded wall hangers extend to either side of the neck below the nut.
    const y = (s < 0 ? 1.822 : 1.922) - (s > 0 && i === 1 ? 0.04 : 0)
    f.button(u, y, -0.5, 0.044, 0.042, brass)
    f.box(u, y, -0.385, 0.027, 0.028, 0.194, ink)
    f.box(u, y, -0.296, 0.102, 0.028, 0.024, coal)
    for (const dir of [-1, 1]) f.button(u + dir * 0.044, y + 0.006, -0.298, 0.012, 0.098, coal, 6)
    f.box(u, 0.821, 0.044, 0.164, 0.085, 0.015, brass)
    sign(f, year, u, 0.821, 0.053, 0.151, 0.074)
  }
  f.box(x, 2.405, -0.247, 1.554, 0.328, 0.569, enamel)
  for (const y of [2.258, 2.552]) f.box(x, y, 0.048, 1.561, 0.018, 0.022, brass)
  sign(f, s < 0 ? 'guitarLabel' : 'bassLabel', x, 2.401, 0.045, 1.059, 0.252)
  for (const dx of [-0.63, 0.63]) {
    for (const y of [2.349, 2.401, 2.453]) f.box(x + dx, y, 0.045, 0.146, 0.012, 0.016, honey)
  }
}

// A row of stompboxes on the workbench in front of the featured instrument.
function workbench(f: Fixture) {
  f.box(0, 1.5, -2.285, 1.4, 2.6, 0.13, wood)
  sign(f, 'velvet', 0, 1.64, -2.216, 1.037, 1.674)
  f.city.contact.card(...f.p(0, 1.232, -2.21), 0.773, 0.879, f.yaw)
  for (const s of [-1, 1]) f.box(s * 0.544, 1.64, -2.18, 0.048, 1.71, 0.076, brass)
  f.button(0, 1.957, -2.22, 0.034, 0.2, coal)
  f.box(0, 2.516, -2.004, 1.265, 0.078, 0.566, wood)
  for (const dx of [-0.32, 0.32]) spot(f, dx, 2.405, -1.92)
  f.box(0, 0.389, -1.949, 1.29, 0.744, 0.538, enamel)
  f.box(0, 0.786, -1.935, 1.29, 0.072, 0.599, wood)
  f.box(0, 0.789, -1.632, 1.29, 0.015, 0.018, brass)
  f.face('mesh', 0, 0.406, -1.674, 1.19, 0.574, '#b19880')
  sign(f, 'badge', 0, 0.439, -1.67, 0.367, 0.142)
  for (const [i, color] of ['#eb6618', '#4393db', '#e6b643', '#46b789', '#af364a'].entries()) {
    const x = (i - 2) * 0.195
    f.shade(x, 0.824, -1.807, 0.192, 0.26)
    f.box(x, 0.862, -1.808, 0.118, 0.078, 0.189, color)
    f.box(x, 0.901, -1.764, 0.103, 0.022, 0.069, ink)
    f.post(x, 0.91, -1.764, 0.013, 0.012, steel)
    for (const dx of [-0.035, 0, 0.035]) f.post(x + dx, 0.899, -1.864, 0.013, 0.024, coal, 8)
    f.post(x, 0.9, -1.822, 0.006, 0.005, mint)
    if (i > 0) f.rod([x - 0.144, 0.865, -1.84], [x - 0.05, 0.865, -1.84], 0.008, ink)
  }
}

export function instrumentShop(c: City) {
  const f = new Fixture(c, 'guitars', [...guitarOrigin], -side)
  const half = guitarShop.opening / 2
  f.box(0, 0.017, -1.129, 5.22, 0.034, 2.43, ink)
  f.box(0, 2.736, -1.131, 5.25, 0.242, 2.559, wood)
  f.box(0, 2.612, -0.018, 4.73, 0.1, 0.293, enamel)
  f.box(0, 2.63, 0.139, 4.68, 0.023, 0.031, honey)
  for (let i = 0; i < 9; i++) f.box(0, 0.041, -0.082 - i * 0.221, 1.32, 0.015, 0.217, wood)
  f.box(0, 0.05, 0.034, 1.323, 0.021, 0.06, brass)
  for (const s of [-1, 1]) {
    showcase(f, s)
    for (const x of [half + 0.038, 2.25]) {
      f.box(s * x, 1.318, -0.204, 0.076, 2.606, 0.539, enamel)
      f.box(s * x, 1.334, 0.073, 0.016, 2.488, 0.019, brass)
    }
    f.box(s * (half + 0.05), 1.31, -1.252, 0.098, 2.566, 2.117, wood)
    for (let i = 0; i < 4; i++) {
      const d = -0.337 - i * 0.529
      sign(f, 'walnut', s * (half - 0.002), 1.528, d, 0.53, 2.105, -s * side)
      f.box(s * (half - 0.019), 1.504, d - 0.26, 0.036, 2.163, 0.032, brass)
      f.box(s * 0.4, 2.573, d, 0.052, 0.041, 0.469, ivory)
    }
    f.box(s * (half - 0.021), 0.469, -1.135, 0.044, 0.04, 2.292, brass)
    f.box(s * (half - 0.023), 0.131, -1.135, 0.06, 0.122, 2.292, ink)
    f.box(s * (half - 0.054), 0.148, -1.135, 0.012, 0.017, 2.282, honey)
    f.lamp(s * 1.45, 2.233, 0.075, 2.015, 0.56, honey)
  }
  workbench(f)
}
