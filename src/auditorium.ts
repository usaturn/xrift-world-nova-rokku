import { Color } from 'three'
import { type City, side } from './build'
import { art, Fixture, aqua, pink, steel, ink, coal, brass, ivory, type Motif } from './fixtures'
import { ghostSeats, kiosks } from './layout'

// Projected visitors sit inside physical shells. Disconnecting IANUS removes
// both the projected bodies and their spill light while leaving the seats intact.
function projection(f: Fixture, i: number, hue: string) {
  const b = f.city.web
  const shade = i % 2 ? '#387b96' : '#963668'
  const top = i < 2 ? 0.047 : 0
  const shape = [
    [0.536, 0.206, 0.171, 0.011],
    [0.731, 0.17, 0.124, -0.025],
    [0.927, 0.239, 0.141, -0.035],
    [1.021, 0.245, 0.152, -0.017],
    [1.085, 0.149, 0.139, -0.01],
    [1.108, 0.082, 0.093, 0.028],
    [1.137, 0.081, 0.11, 0.066],
    [1.188, 0.126, 0.145, 0.053],
    [1.251, 0.142, 0.15, 0.044],
    [1.316, 0.144, 0.16, 0.038],
    [1.386, 0.124, 0.143, 0.021],
    [1.438, 0.076, 0.088, 0.012],
    [1.457, 0.002, 0.003, 0.01],
  ]
  const ring = (j: number, k: number) => {
    const a = (j * Math.PI) / 8,
      [y, w, d, z] = shape[k]
    return f.p(Math.sin(a) * w, y + top * Math.min(1, k / 4), z + Math.cos(a) * d)
  }
  const base = new Color(shade),
    visor = new Color(hue),
    shell = new Color('#16234e')
  for (let j = 0; j < 16; j++) {
    for (let k = 0; k < shape.length - 1; k++) {
      const col = k === 8 || k === 4 || (k === 2 && j % 4 === 0) ? visor : k > 6 ? shell : base
      b.quad(ring(j, k), ring(j + 1, k), ring(j + 1, k + 1), ring(j, k + 1), col)
    }
  }
  for (const s of [-1, 1]) {
    const p = (x: number, y: number, d: number) => f.p(x * s, y, d)
    const forearm = p(0.29, 0.805, 0.091),
      knee = p(0.16, 0.572, 0.431)
    b.rod(p(0.209, 1.011 + top, -0.005), forearm, 0.085, shade, 8, 0.071)
    b.rod(forearm, p(0.199, 0.765, 0.319), 0.061, hue, 8, 0.044)
    b.rod(p(0.104, 0.589, -0.008), knee, 0.109, shade, 8, 0.084)
    b.rod(knee, p(0.17, 0.243, 0.486), 0.083, shade, 8, 0.055)
    b.box(...p(0.169, 0.212, 0.546), 0.134, 0.096, 0.225, hue, f.yaw)
    b.rod(p(0.129, 1.26 + top, 0.025), p(0.181, 1.26 + top, 0.025), 0.079, hue, 12, 0.064)
    if (i > 1) b.rod(p(0.12, 1.339, 0.023), p(0.106, 1.493, 0.006), 0.022, hue, 6, 0.01)
  }
  f.city.aura.card(...f.p(0, 1.126, 0.25), 1.37, 1.692, -side, undefined, hue)
}

function pod(c: City, i: number) {
  const { x, z, s } = ghostSeats[i]
  const f = new Fixture(c, 'auditorium', [x, 0, z], side + s * 0.776)
  const hue = s > 0 ? aqua : pink
  f.shade(0, 0.012, 0, 1.48, 1.52)
  f.post(0, 0.014, 0, 0.513, 0.099, ink, 16, 0.467)
  f.post(0, 0.109, 0, 0.457, 0.033, hue, 16)
  f.post(0, 0.141, 0, 0.458, 0.191, coal, 16, 0.35)
  f.box(0, 0.362, 0, 0.821, 0.176, 0.746, ink)
  f.box(0, 0.451, 0.031, 0.609, 0.088, 0.648, '#413950')
  for (let j = 0; j < 6; j++) {
    f.box(0, 0.481, 0.311 - j * 0.097, 0.572, 0.064, 0.085, '#423045')
    f.box(0, 0.555 + j * 0.098, -0.238 - j * 0.014, 0.543, 0.085, 0.133, '#413045')
  }
  f.box(0, 0.826, -0.357, 0.694, 0.689, 0.188, coal)
  f.box(0, 1.181, -0.366, 0.524, 0.218, 0.165, ink)
  f.box(0, 1.244, -0.454, 0.427, 0.022, 0.018, hue)
  f.face('mesh', 0, 0.806, -0.456, 0.576, 0.496)
  f.box(0, 0.84, -0.467, 0.06, 0.625, 0.031, steel)
  f.box(0, 0.82, -0.487, 0.017, 0.483, 0.012, hue)
  for (const j of [-1, 1]) {
    f.box(j * 0.366, 0.558, 0, 0.149, 0.303, 0.577, coal)
    f.box(j * 0.366, 0.719, 0, 0.133, 0.039, 0.653, ink)
    f.box(j * 0.446, 0.686, 0, 0.016, 0.02, 0.497, hue)
    f.top(null, 0.373 * j, 0.743, 0.216, 0.096, 0.173, hue, art.meter)
    f.rod([0.334 * j, 0.501, -0.264], [0.334 * j, 1.193, -0.377], 0.051, steel, 7)
    f.rod([0.383 * j, 0.638, -0.288], [0.383 * j, 1.192, -0.38], 0.013, hue, 6)
    f.rod([0.331 * j, 1.182, -0.361], [0.313 * j, 1.398, -0.237], 0.043, coal, 7)
    f.button(0.311 * j, 1.381, -0.259, 0.073, 0.061, steel, 10)
    f.button(0.311 * j, 1.381, -0.191, 0.048, 0.016, hue, 10)
  }
  // Suspended seat number, acoustic baffle and patch loom behind each chair.
  const wall = new Fixture(c, 'auditorium', [x, 0, -2 + 2.498 * s], s > 0 ? Math.PI : 0)
  wall.box(0, 2.127, 0.017, 1.278, 0.442, 0.116, ink)
  wall.face(('link' + i) as Motif, 0, 2.127, 0.081, 1.237, 0.371, '#ffffff', art.lit)
  wall.lamp(0, 2.127, 0.112, 1.994, 0.89, hue)
  for (const j of [-1, 1]) {
    wall.post(0.594 * j, 2.348, 0.027, 0.017, 1.553, steel, 5)
    wall.box(j * 0.576, 1.115, 0.036, 0.048, 1.41, 0.061, coal)
    for (let k = 0; k < 4; k++) wall.box(j * 0.576, 1.57 + 0.083 * k, 0.051, 0.066, 0.028, 0.078, hue)
  }
  for (let k = 0; k < 5; k++) wall.box(-0.4 + 0.2 * k, 2.977, 0.043, 0.074, 0.879, 0.135, coal)
  projection(f, i, hue)
}

function speakers(f: Fixture, s: number) {
  const x = s * 1.858,
    accent = s > 0 ? aqua : pink
  f.box(x, 1.476, -12.769, 1.255, 2.952, 1.08, ink)
  f.face('mesh', x, 1.523, -12.219, 1.203, 2.778, '#9b9cbc')
  for (const j of [-1, 1]) {
    f.box(x + j * 0.603, 1.489, -12.173, 0.04, 2.881, 0.147, steel)
    for (const y of [0.145, 1.338, 2.417, 2.847]) {
      f.box(x + j * 0.537, y, -12.147, 0.132, 0.173, 0.151, coal)
      f.button(x + j * 0.539, y, -12.066, 0.024, 0.024, steel, 6)
    }
  }
  for (const y of [0.281, 1.422, 2.498]) f.box(x, y, -12.168, 1.162, 0.033, 0.128, coal)
  for (const y of [0.847, 1.953]) {
    for (const [r, d, col, tip] of [
      [0.501, 0, coal, 0.501],
      [0.461, 0.034, steel, 0.459],
      [0.441, 0.051, ink, 0.418],
      [0.384, 0.073, '#323543', 0.228],
      [0.184, 0.112, ink, 0.158],
    ] as const)
      f.button(x, y, -12.216 + d, r, 0.045, col, 32, tip)
    for (let j = 0; j < 12; j++)
      f.button(
        x + 0.479 * Math.cos((j * Math.PI) / 6),
        y + 0.479 * Math.sin((j * Math.PI) / 6),
        -12.169,
        0.015,
        0.019,
        steel,
        6,
      )
    f.button(x, y, -12.054, 0.109, 0.015, coal, 16)
    f.face('mix', x, y, -12.031, 0.143, 0.032, ivory, art.lit)
  }
  f.face(null, x, 2.671, -12.196, 0.82, 0.236, accent, art.meter)
  f.box(x, 2.892, -12.153, 1.084, 0.018, 0.082, accent)
  for (let i = 0; i < 4; i++) f.button(x - 0.367 + i * 0.244, 0.152, -12.181, 0.078, 0.073, coal, 12)
  f.lamp(x, 2.673, -12.048, 1.29, 0.646, accent)
}

function mixingDesk(c: City) {
  const [x, , z] = kiosks.mix
  const f = new Fixture(c, 'auditorium', [x, 0, z], -side)
  f.shade(0, 0.012, 0.22, 1.72, 1.16)
  f.box(0, 0.455, 0.152, 1.242, 0.908, 0.803, ink)
  f.box(0, 0.931, 0.173, 1.307, 0.055, 0.849, steel)
  f.top('console', 0, 0.962, 0.317, 1.163, 0.494)
  f.face('mesh', 0, 0.471, 0.556, 1.14, 0.724)
  f.face('mix', 0, 0.519, 0.567, 0.845, 0.19, '#ffedda', art.lit)
  f.box(0, 1.128, -0.114, 0.901, 0.371, 0.115, ink)
  for (const j of [-1, 1]) {
    f.box(j * 0.611, 0.491, 0.551, 0.034, 0.861, 0.044, steel)
    for (const y of [0.109, 0.784]) f.button(j * 0.607, y, 0.579, 0.022, 0.028, brass, 6)
  }
  for (let i = 0; i < 12; i++) {
    const u = -0.526 + i * 0.096
    f.post(u, 0.961, 0.146, 0.029, 0.047, i % 4 === 0 ? pink : aqua, 8)
    f.box(u, 0.969, 0.394, 0.021, 0.012, 0.268, ink)
    f.box(u, 0.979, 0.391 + 0.118 * Math.sin(i), 0.065, 0.033, 0.042, i % 3 ? ivory : pink)
  }
}

export function auditorium(c: City) {
  const f = new Fixture(c, 'auditorium', [0, 0, -2], -side)
  f.face('stage', 0, 2.194, -14.145, 5.22, 3.372, '#fff6fe', art.lit)
  f.box(0, 2.296, -13.941, 2.09, 0.484, 0.094, ink)
  f.face(null, 0, 2.296, -13.881, 2.017, 0.41, aqua, art.meter)
  for (const s of [-1, 1]) {
    speakers(f, s)
    for (let j = 0; j < 9; j++) {
      const d = -6.28 - 0.644 * j
      f.box(s * 0.951, 0.019, d, 0.08, 0.019, 0.584, ink)
      f.top(null, s * 0.951, 0.031, d, 0.027, 0.372, s > 0 ? aqua : pink, art.diode)
    }
    for (let k = 0; k < 6; k++) f.box(s * (0.08 + 0.187 * k), 0.232, -12.18, 0.055, 0.341, 0.102, steel)
  }
  for (let i = 0; i < ghostSeats.length; i++) pod(c, i)
  mixingDesk(c)
}
