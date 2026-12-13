import type { City, XYZ } from './build'
import { wheel } from './wheel'
import { Fixture, art, brass, ivory, ink, red, coal } from './fixtures'

const lacquer = '#7c172e',
  eave = '#164751',
  gold = '#ffbd58',
  lamp = '#ff602f'

// Tiled hips taper toward a raised ridge. Each tile strip keeps its own UVs
// as the ends curl upward. The underside has exposed vermilion rafters.
function canopy(f: Fixture, w: number, y: number, z: number, depth: number, rise: number) {
  const count = Math.ceil(w * 3)
  const point = (j: number, t: number, dir: number): XYZ => {
    const u = (2 * j) / count - 1
    return [
      u * (w / 2 - t * depth * 0.65),
      y + rise * (0.13 * t + 0.87 * t * t) + 0.35 * Math.pow(u, 6) * (1 - t),
      z + dir * depth * (1 - t),
    ]
  }
  for (const dir of [-1, 1]) {
    for (let j = 0; j < count; j++) {
      const a = point(j, 0, dir),
        b = point(j + 1, 0, dir)
      for (let k = 0; k < 3; k++) {
        const t = k / 3,
          v = (k + 1) / 3
        f.surface(
          'roof',
          point(j, t, dir),
          point(j + 1, t, dir),
          point(j + 1, v, dir),
          point(j, v, dir),
          '#9cf7eb',
          art.print,
          (j % 4) / 4,
          ((j % 4) + 1) / 4,
        )
        f.rod(point(j, t, dir), point(j, v, dir), 0.027, eave, 5)
      }
      f.rod(a, b, 0.093, eave, 7)
      f.rod([a[0], a[1] - 0.093, a[2]], [b[0], b[1] - 0.093, b[2]], 0.036, brass)
      f.rod([a[0], a[1] - 0.18, a[2]], [a[0] * 0.89, y - 0.18, z], 0.074, lacquer, 5)
      if (dir === 1) {
        f.button(a[0], a[1], a[2] + 0.046, 0.069, 0.053, brass, 8)
        f.face(null, a[0], a[1] - 0.164, a[2] + 0.062, 0.074, 0.063, ivory, art.diode)
      }
    }
    for (const j of [0, count]) {
      const a = point(j, 0, dir)
      f.rod(a, point(j, 1, dir), 0.089, eave, 7)
      f.post(a[0], a[1] + 0.04, a[2], 0.089, 0.291, brass, 8, 0.022)
    }
  }
  f.box(0, y + rise, z, w - depth, 0.184, 0.213, eave)
  f.box(0, y + rise + 0.099, z, w - depth - 0.06, 0.03, 0.227, brass)
}

function lantern(f: Fixture, x: number, y: number, d: number) {
  f.post(x, y + 0.25, d, 0.018, 0.448, ink)
  for (const s of [-1, 1]) {
    f.post(x, y + s * 0.272 - 0.04, d, 0.144, 0.08, ink)
    f.post(x, y + s * 0.249 - 0.011, d, 0.163, 0.022, brass)
  }
  f.wrap('lantern', x, y, d, 0.193, 0.49, Math.PI * 2, '#fff6de', 14)
  f.wrap('lantern', x, y, d, 0.201, 0.49, 2.22, '#fff6de', 8)
  f.lamp(x, y, d + 0.223, 1.156, 1.33, lamp)
}

function ticketOffice(f: Fixture, s: number) {
  const x = 2.944 * s
  f.box(x, 1.89, 4.61, 2.13, 2.41, 1.86, lacquer)
  f.face('office', x, 2.17, 5.562, 1.956, 1.5, '#fff7d9', art.lit)
  f.box(x, 1.146, 5.63, 2.141, 0.918, 0.242, ink)
  for (const j of [-1, 1]) {
    f.face('carving', x + 0.467 * j, 1.139, 5.765, 0.901, 0.698)
    f.box(x + 0.971 * j, 2.148, 5.736, 0.104, 1.342, 0.251, lacquer)
    for (const h of [1.685, 2.668]) f.box(x, h, 5.773, 1.989, 0.054, 0.079, brass)
    for (const a of [0.387, 0.783]) f.box(x + j * a, 2.161, 5.764, 0.04, 1.002, 0.049, brass)
  }
  f.box(x, 1.61, 5.81, 2.306, 0.137, 0.633, coal)
  f.box(x, 1.605, 6.13, 2.276, 0.056, 0.02, gold)
  f.box(x, 1.707, 5.986, 0.512, 0.07, 0.242, brass)
  f.button(x, 2.189, 5.768, 0.139, 0.03, brass)
  f.button(x, 2.189, 5.798, 0.11, 0.016, ink)
  f.box(x, 2.956, 5.76, 2.133, 0.565, 0.21, brass)
  f.face('ticket', x, 2.956, 5.872, 2.072, 0.527, ivory, art.lit)
  f.lamp(x, 2.39, 5.911, 2.781, 1.682, '#ff9d36')
}

export function parkEntrance(c: City) {
  const f = new Fixture(c, 'entrance', [wheel.center[0], 0, wheel.center[2]], wheel.yaw)
  f.box(0, 0.333, 5.045, 9.723, 0.699, 2.51, coal)
  for (let j = 0; j < 4; j++) {
    const y = 0.137 * (j + 1),
      d = 7.392 - 0.312 * j
    f.box(0, y / 2, d, 9.724, y, 0.315, '#606379')
    f.box(0, y - 0.041, d + 0.161, 9.728, 0.025, 0.027, brass)
  }
  for (const s of [-1, 1]) {
    ticketOffice(f, s)
    for (const x of [1.589 * s, 4.272 * s]) {
      f.post(x, 0.68, 5.713, 0.226, 0.377, ink, 10, 0.183)
      f.post(x, 1.03, 5.713, 0.153, 2.352, red, 12)
      for (const h of [1.05, 1.21, 2.973, 3.142]) f.post(x, h, 5.713, 0.174, 0.061, brass, 12)
      for (let j = 0; j < 3; j++)
        f.box(x, 3.24 + 0.109 * j, 5.665, 0.49 + j * 0.216, 0.135, 0.76 + j * 0.153, j === 1 ? brass : lacquer)
    }
    for (const x of [1.436, 4.231, 4.797]) lantern(f, s * x, 2.713, 6.238)
    for (const x of [1.31, 4.71]) {
      for (const [y, z] of [
        [0.15, 7.429],
        [0.686, 6.263],
        [0.686, 3.87],
      ]) {
        f.post(x * s, y, z, 0.047, 0.922, lacquer)
        f.post(x * s, y + 0.89, z, 0.072, 0.129, brass, 8, 0.048)
      }
      for (const h of [0.44, 0.847]) {
        const p: XYZ = [x * s, 0.686 + h, 6.263]
        f.rod([x * s, 0.15 + h, 7.429], p, 0.039, brass)
        f.rod(p, [x * s, 0.686 + h, 3.87], 0.039, brass)
      }
    }
    for (let j = 0; j < 3; j++) {
      const x = s * (0.222 + j * 0.439)
      f.box(x, 2.967, 5.844, 0.419, 0.62, 0.074, '#982233')
      f.box(x, 2.698, 5.888, 0.413, 0.031, 0.022, brass)
      f.button(x, 3.01, 5.895, 0.08, 0.026, brass, 8)
    }
  }
  f.box(0, 3.53, 5.111, 9.639, 0.38, 2.421, red)
  f.box(0, 3.489, 6.312, 9.642, 0.16, 0.082, brass)
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++)
      f.face('carving', s * (2.848 + j * 0.773), 3.542, 6.367, 0.755, 0.355, '#ffc484', art.lit)
  canopy(f, 10.36, 3.936, 4.915, 1.717, 0.856)
  // Independently roofed illuminated central marquee.
  f.box(0, 4.135, 6.516, 4.998, 1.459, 0.691, ink)
  f.box(0, 4.14, 6.864, 4.851, 1.32, 0.081, brass)
  f.face('hanayashiki', 0, 4.14, 6.912, 4.72, 1.227, '#fff8db', art.lit)
  canopy(f, 5.57, 5.07, 6.253, 0.861, 0.445)
  for (const s of [-1, 1]) {
    for (let j = -10; j <= 10; j++) f.face(null, j * 0.232, 4.136 + s * 0.682, 6.924, 0.069, 0.069, gold, art.diode)
    for (let j = -2; j <= 2; j++) f.face(null, s * 2.453, 4.136 + 0.241 * j, 6.924, 0.063, 0.063, gold, art.diode)
    f.lamp(s * 2.53, 4.145, 6.942, 1.45, 1.97, lamp)
    f.lamp(s * 3.706, 3.621, 6.75, 3.916, 0.937, lamp)
  }
}
