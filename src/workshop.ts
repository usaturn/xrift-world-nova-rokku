import { City, side, random, type Tile, type XYZ } from './build'
import { aboveAwning, poles } from './layout'
const steel = '#3d4859',
  iron = '#15192c',
  brass = '#bd7144',
  cyan = '#73faff',
  amber = '#ffae54'
export function backroom(c: City, s: number, i: number, z: number, shop: Tile, warm: boolean) {
  const { solid: b, detail: d } = c,
    yaw = -s * side,
    rng = random(i + 97 * s)
  const eat = ['food', 'ramen', 'cafe', 'udo', 'soup'].includes(shop)
  const vinyl = shop === 'records' || shop === 'arcade'
  const art = eat ? 'bar' : vinyl ? 'vinyl' : 'parts'
  const beam = eat ? '#533130' : iron
  const wall = (x: number, y: number, dz: number, w: number, h: number, t: number, color: string) =>
    b.box(s * x, y, z + dz, w, h, t, color)
  wall(6.75, 0.035, 0, 2.42, 0.07, 5.5, beam)
  wall(6.75, 2.91, 0, 2.43, 0.32, 5.49, iron)
  for (const j of [-1, 1]) {
    d.panel(art, s * 7.81, 1.45, z + j * 1.335, 2.69, 2.85, yaw, j === 1 ? '#fff5e0' : '#b6cedc', j === -1)
    d.panel(eat ? 'home' : 'flyers', s * 6.76, 1.55, z + j * 2.64, 2.28, 2.68, j > 0 ? Math.PI : 0, '#b4a0ae')
    wall(6.56, 2.63, j * 1.24, 0.23, 0.06, 2.19, eat ? '#ffda86' : cyan)
    wall(6.34, 0.49, j * 1.51, 0.52, 0.86, 1.98, beam)
    wall(6.22, 0.94, j * 1.51, 0.93, 0.08, 2.12, steel)
    wall(5.73, 0.905, j * 1.51, 0.04, 0.022, 2.09, warm ? amber : cyan)
    for (let k = 0; k < 7; k++) {
      const zz = z + j * (0.72 + k * 0.26),
        x = s * (6.25 + rng() * 0.32)
      if (eat) {
        const h = 1.14 + rng() * 0.16,
          tone = ['#495d43', '#aa5d21', '#903431', '#265f64'][k % 4]
        b.rod([x, 0.98, zz], [x, h, zz], 0.088, tone, 7, 0.072)
        b.rod([x, h, zz], [x, h + 0.102, zz], 0.044, tone, 6, 0.034)
        b.rod([x, 1.022, zz], [x, 1.126, zz], 0.091, k % 2 ? '#ead198' : '#983f31')
      } else {
        b.box(x, 1.18, zz, 0.25, 0.39, 0.23, iron)
        if (vinyl) d.panel('vinyl', x - s * 0.135, 1.18, zz, 0.222, 0.34, yaw)
        else b.box(x - s * 0.127, 1.24, zz, 0.02, 0.036, 0.151, k % 2 ? cyan : amber)
      }
    }
    if (eat) {
      for (let k = 0; k < 5; k++) {
        const dz = j * (0.74 + k * 0.37)
        wall(5.58, 2.31 + rng() * 0.045, dz, 0.034, 0.58, 0.35, '#a23631')
        wall(5.55, 2.14, dz, 0.017, 0.018, 0.346, '#ffab59')
      }
      d.panel('steel', s * 5.534, 0.34, z + j * 1.51, 1.87, 0.6, yaw, '#b2796c')
    } else {
      d.panel('flyers', s * 5.539, 0.35, z + j * 1.54, 1.86, 0.53, yaw, '#b2c3d4', j < 0)
    }
    for (const dz of [0.56, 1.84, 2.53]) wall(5.61, 1.48, j * dz, 0.14, 2.94, 0.068, beam)
    wall(5.61, 0.32, j * 1.55, 0.15, 0.57, 2, beam)
    wall(5.61, 1.51, j * 0.45, 0.085, 2.89, 0.038, steel)
    wall(5.639, 1.18, j * 0.35, 0.114, 0.44, 0.036, brass)
  }
  wall(5.58, 2.67, 0, 0.24, 0.093, 5.14, eat ? '#ffbd63' : '#88e8ff')
  wall(5.61, 0.16, 0, 0.19, 0.19, 5.13, iron)
  const specials = {
    cafe: ['mocha', 'adMorning', 'adCFC'],
    soup: ['adSushi', 'delivery', 'adMorning'],
    ramen: ['adCFC', 'adBun', 'burger'],
    records: ['mix', 'rockSoul', 'adRecords'],
    eye: ['adBios', 'adWork', 'adClean'],
    change: ['phone', 'adGalapagos', 'adNews'],
    arcade: ['diver', 'adCalm', 'adShow'],
    udo: ['adMorning', 'adCat', 'adSushi'],
  } as const
  if (shop in specials)
    c.screens.add(specials[shop as keyof typeof specials], (s + 1) * 2 + i * 3.19, 5.51 * s, 1.61, z, 0.8, 0.4, yaw)
  else c.signs.card(5.51 * s, 1.59, z, 0.79, 0.23, yaw, shop)
  if (i !== 1) {
    c.detail.panel('fan', s * 5.13, 0.73, z - 2.42, 0.64, 1.26, yaw, '#e9c1ae')
    c.detail.panel('flyers', s * 5.44, 1.66, z + 2.21, 0.5, 0.9, yaw)
  }
}
function sag(c: City, a: XYZ, b: XYZ, bend: number, r: number, tint: string) {
  const point = (t: number): XYZ => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - bend * t * (1 - t) * 4,
    a[2] + (b[2] - a[2]) * t,
  ]
  for (let k = 0; k < 12; k++) c.solid.rod(point(k / 12), point((k + 1) / 12), r, tint, 4, r, false)
  return point
}
function tracks(c: City, s: number) {
  const b = c.solid
  for (const [xx, z] of poles[s < 0 ? 0 : 1]) {
    b.box(xx, 3.94, z, 0.39, 0.84, 0.39, steel)
    c.detail.panel('fan', xx, 3.94, z + 0.204, 0.36, 0.76)
    for (const y of [3.41, 4.48, 6.55, 8.44]) b.box(xx, y, z, 0.26, 0.052, 0.26, '#9192a2')
    const start: XYZ = [xx, 4.62, z],
      end: XYZ = [s * 5.69, 5.34, z - 1.17]
    for (let t = 0; t < 3; t++) sag(c, start, end, 0.33 + t * 0.27, 0.014, iron)
  }
  for (let i = 0; i < 7; i++) {
    const z = 10 - 6 * i
    for (const h of [3.01, 4.24]) {
      b.box(s * 5.45, h, z, 0.22, 0.043, 5.46, iron)
      for (const j of [-2.48, 2.48]) {
        b.box(s * 5.46, h + 0.16, z + j, 0.14, 0.38, 0.087, brass)
        b.box(s * 5.23, h + 0.035, z + j, 0.68, 0.062, 0.087, steel)
      }
    }
    if (i !== 2) {
      const u = s * 4.32
      // Keep lamps clear of physical and projected signs above the awning.
      const raised = aboveAwning(s, i)
      const start: XYZ = raised ? [u, 5.06, z - 2.82] : [u, 4.12, z - 2.18]
      const end: XYZ = raised ? [u, 5.06, z + 2.77] : [u, 4.29, z + (aboveAwning(s, i - 1) ? 3.18 : 3.81)]
      if (raised) {
        b.rod(end, [s * 6.16, end[1], end[2]], 0.036, steel)
        b.rod([s * 4.62, end[1], end[2]], [s * 5.5, 4.28, end[2]], 0.026, iron)
      }
      const p = sag(c, start, end, 0.49, 0.024, iron)
      for (let j = 0; j < 9; j++) {
        const [x, y, t] = p((j + 0.4) / 9)
        b.rod([x, y, t], [x, y - 0.115, t], 0.043, iron, 5)
        b.rod([x, y - 0.085, t], [x, y - 0.212, t], 0.066, j % 3 ? '#ffdc94' : '#ff7149', 6, 0.054)
        c.lamp(x - s * 0.063, y - 0.14, t + 0.061, 0.8, 0.87, '#ff7330', -s * 0.84)
      }
    }
    if (i > 0) {
      for (let j = 0; j < 2; j++)
        sag(c, [s * 5.01, 7.02, z - 1.3], [s * 4.81, 7.3, z + 4.74], 0.93 + j * 0.22, 0.027, '#171628')
    }
  }
}
export function fittings(c: City) {
  const b = c.solid
  for (const s of [-1, 1]) {
    tracks(c, s)
    const x = 3.78 * s
    for (const h of [0.24, 1.19, 1.92, 2.21, 3.33, 3.94]) {
      b.box(x, h, -4.98, 0.61, 0.064, 0.76, steel)
      for (const j of [-1, 1]) b.rod([x + j * 0.2, h, -4.58], [x + j * 0.2, h, -4.55], 0.032, brass)
    }
    c.detail.panel('flyers', x, 1.55, -4.638, 0.49, 0.56)
    c.detail.panel('flyers', x, 1.47, -5.318, 0.49, 0.63, Math.PI)
    b.box(s * 4.02, 2.49, -4.72, 0.033, 3.1, 0.041, '#ff793c')
    for (let k = 0; k < 4; k++) {
      const z = -4.8 + k * 0.031
      sag(c, [s * 5.95, 7.02 + 0.12 * k, z - 0.52], [s * 2.38, 6.13, z], 0.64, 0.021, iron)
    }
    for (let j = 0; j < 4; j++) {
      const z = 7.19 + j * 0.277
      b.rod([s * 5.7, 2.91, z], [s * 5.7, 7.83, z], 0.047, j === 2 ? brass : steel)
    }
    for (let i = 0; i < 6; i++) {
      const x = -6.54 - i * 1.49
      c.detail.panel(i % 3 ? 'shutter' : 'home', x, 1.83, -2 + s * 2.51, 1.52, 3.55, s === 1 ? Math.PI : 0, '#d79985')
      b.box(x, 3.11, -2 + s * 2.26, 1.47, 0.083, 0.46, '#611f32')
    }
    for (let i = 0; i < 9; i++) {
      const x = (i + 0.5) * s
      for (const k of [-1, 1])
        b.rod([x - 0.36 * k, 0.3, 16.57], [x + 0.36 * k, 0.95, 16.57], 0.015, '#70808a', 4, 0.015, false)
      b.box(x, 1.14, 16.5, 0.76, 0.02, 0.04, i % 4 === 0 ? amber : steel)
    }
    b.box(s * 6.17, 1.23, 12.94, 1.53, 2.52, 0.22, iron)
    c.detail.panel(s === 1 ? 'flyers' : 'fan', s * 6.17, 1.23, 13.059, 1.47, 2.46)
    c.detail.panel('shutter', s * 8.27, 1.59, 13.055, 2.59, 3.16)
    c.lamp(s * 6, 2.6, 13.3, 4, 2, cyan)
  }
  for (let k = -8; k <= 8; k++) {
    const x = k * 0.476
    b.box(x, 6.149, -4.98, 0.065, 0.27, 0.91, '#5c4057')
    b.rod([x, 6.12, -4.52], [x, 6.12, -4.44], 0.059, amber)
    c.lamp(x, 6.12, -4.38, 0.67, 0.61, '#ff7533')
  }
  for (const s of [-1, 1]) {
    for (const z of [-23, -12, 1, 8]) {
      const x = s * 4.89
      c.air.card(x, 0.594, z, 1.53, 1.56, -s * 0.45, undefined, '#576575')
      c.air.card(x, 5.27, z, 3.68, 2.68, -s * 0.85, undefined, '#4e6572')
    }
    for (let j = 0; j < 3; j++) c.air.card(2 * s, 2.4, -14 - j * 6, 9, 5.48, 0, undefined, '#253e49')
  }
  for (const z of [-20, -12, -1.1]) {
    const cord = sag(c, [-5.3, 6.01, z], [5.3, 6.04, z - 0.5], 0.99, 0.022, iron)
    for (let i = 0; i < 22; i++) {
      const [x, y, d] = cord((i + 0.5) / 22)
      b.box(x, y - 0.061, d, 0.05, 0.125, 0.048, iron)
      b.rod([x, y - 0.09, d], [x, y - 0.209, d], 0.053, '#ffe3a3', 6, 0.065)
      c.lamp(x, y - 0.16, d + 0.067, 0.59, 0.55, '#ff7233')
    }
  }
}

// The main counter, cooking equipment and a folded awning are separate solids.
export function counter(c: City) {
  const { solid: b, rain: r } = c
  const wood = '#4b261c',
    pot = '#8c8581'
  r.panel('wood', 4.18, 0.5, 5.499, 1.59, 1.01)
  r.panel('wood', 4.18, 0.48, 1.803, 1.58, 0.99, Math.PI)
  for (const j of [-1, 1]) {
    r.panel('wood', 3.369, 0.5, 3.65 + j * 0.92, 1.84, 1, -side, '#ba9481', j === 1)
    r.panel('kitchen', 5.241, 1.8, 3.6 + j * 0.94, 1.89, 1.79, -side, '#ffdeba', j < 0)
  }
  for (let i = 0; i < 3; i++) {
    const x = 3.68 + i * 0.556
    b.box(x, 0.46, 5.52, 0.044, 0.92, 0.048, wood)
  }
  for (let i = 0; i < 5; i++) {
    const z = 1.87 + i * 0.891
    b.box(3.35, 0.47, z, 0.045, 0.98, 0.058, wood)
    for (const y of [0.16, 0.84]) b.rod([3.32, y, z], [3.3, y, z], 0.025, brass, 6)
  }
  for (const y of [0.067, 0.89, 0.974]) {
    b.box(3.342, y, 3.65, 0.06, 0.055, 3.69, wood)
    b.box(4.18, y, 5.546, 1.76, 0.055, 0.055, wood)
  }
  for (const z of [1.76, 5.56]) {
    b.box(4.17, 1.043, z, 1.88, 0.103, 0.066, wood)
    b.box(4.15, 1.102, z, 1.87, 0.02, 0.071, brass)
  }
  b.box(3.189, 1.046, 3.65, 0.061, 0.106, 3.869, wood)
  b.box(3.187, 1.102, 3.65, 0.069, 0.015, 3.869, brass)
  // Rolling canvas with stitched hems, cut in short panels over the counter.
  for (let j = 0; j < 9; j++) {
    const z = 1.789 + j * 0.46
    r.panel('tarp', 2.787, 2.26 + Math.cos(j * 1.27) * 0.043, z, 0.454, 0.54, -side, '#ea9757', j % 2 === 0)
    b.box(2.782, 2.008 + Math.cos(j * 1.27) * 0.043, z, 0.028, 0.023, 0.447, brass)
  }
  for (let j = 0; j < 5; j++) {
    const x = 3.11 + j * 0.513
    r.panel('tarp', x, 2.113 + Math.cos(j) * 0.039, 5.624, 0.506, 0.488, 0, '#e99b61')
    b.box(x, 1.886 + Math.cos(j) * 0.039, 5.64, 0.49, 0.023, 0.032, brass)
  }
  for (const z of [2.11, 4.95, 5.305]) {
    const x = z > 5 ? 4.39 : 4.07,
      y = z > 5 ? 1.27 : 1.34,
      r = z > 5 ? 0.198 : 0.247
    b.rod([x, 1.126, z], [x, y, z], r, pot, 16, r + 0.024)
    b.rod([x, y, z], [x, y + 0.026, z], r + 0.032, '#dfb78e', 16)
    b.rod([x, y + 0.026, z], [x, y + 0.077, z], r + 0.03, '#737681', 16, 0.064)
    b.rod([x, y + 0.077, z], [x, y + 0.149, z], 0.058, iron, 8, 0.071)
    for (const s of [-1, 1]) b.rod([x + r * s, y - 0.03, z], [x + (r + 0.102) * s, y - 0.03, z], 0.032, iron)
    c.air.card(x, 1.89, z, 1.04, 1.42, -side, undefined, '#ffcfa0')
    c.air.card(x, 1.88, z + 0.07, 1.09, 1.46, 0.19, undefined, '#ffecdb')
  }
  for (let i = 0; i < 3; i++) {
    const x = 3.497 + i * 0.182
    for (let j = 0; j < 5 - i; j++) {
      const y = 1.12 + 0.051 * j
      b.rod([x, y, 5.22], [x, y + 0.069, 5.22], 0.054, '#dcc1a2', 12, 0.083)
      b.rod([x, y + 0.069, 5.22], [x, y + 0.078, 5.22], 0.083, '#465269', 12)
    }
  }
  for (const z of [1.82, 5.5]) {
    b.rod([3.95, 1.85, z], [3.95, 2.6, z], 0.014, iron)
    b.rod([3.95, 1.854, z], [3.95, 1.96, z], 0.117, '#ffdc92', 12, 0.074)
    b.rod([3.95, 1.94, z], [3.95, 2.03, z], 0.151, wood, 12, 0.064)
    c.lamp(3.95, 1.91, z + 0.13, 1.49, 1.36, '#ff983e')
  }
  c.air.card(3.34, 1.73, 3.39, 1.79, 1.27, -side, undefined, '#ffe2c1')
}
export function subway(c: City) {
  const { solid: b, rain: r } = c
  for (let i = 0; i < 3; i++) {
    const x = -5.17 + i * 0.89
    r.panel('scanner', x, 0.606, 6.264, 0.195, 1.1)
    b.box(x, 1.04, 6.28, 0.128, 0.094, 0.072, iron)
    b.box(x, 1.04, 6.319, 0.089, 0.018, 0.008, i === 1 ? cyan : '#ff3829')
    b.box(x, 0.105, 6, 0.215, 0.18, 0.538, iron)
    if (i !== 2) {
      b.box(x + 0.441, 0.766, 6.052, 0.699, 0.285, 0.035, iron)
      for (let j = 0; j < 8; j++) b.box(x + 0.19 + j * 0.073, 0.764, 6.076, 0.024, 0.223, 0.015, '#634630')
      b.box(x + 0.441, 0.891, 6.083, 0.718, 0.025, 0.016, '#ff8d52')
    }
  }
  for (const s of [-1, 1]) {
    const x = -4.27 + s * 1.084
    for (let j = 0; j < 4; j++) {
      r.panel(
        j === 3 ? 'scanner' : j === 1 ? 'riser' : 'wall',
        x + s * 0.082,
        0.423,
        1.64 + j * 1.264,
        1.26,
        0.833,
        s * side,
        '#99bdd9',
      )
      b.box(x + s * 0.108, 0.498, 1.03 + j * 1.265, 0.063, 0.95, 0.055, steel)
    }
    for (const z of [1.1, 5.95]) {
      b.box(x, 1.96, z, 0.222, 1.98, 0.226, steel)
      r.panel('wall', x, 1.91, z + 0.122, 0.212, 2)
      b.box(x, 1.49, z + 0.132, 0.144, 0.016, 0.025, cyan)
      b.box(x, 2.32, z + 0.132, 0.144, 0.016, 0.025, cyan)
    }
    b.box(x, 1.13, 3.53, 0.041, 0.044, 5.12, steel)
    b.box(x, 2.72, 3.55, 0.24, 0.23, 5.36, iron)
    b.box(x + s * 0.126, 2.66, 3.53, 0.027, 0.019, 5.35, cyan)
    b.box(x, 2.86, 6.164, 0.09, 0.42, 0.178, iron)
    b.box(x, 2.69, 6.23, 0.073, 0.058, 0.46, steel)
    b.box(x, 2.86, 6.16, 0.13, 0.175, 0.12, cyan)
    r.panel('scanner', x, 0.469, 6.128, 0.213, 0.89)
  }
  r.panel('riser', -4.26, 0.31, 1.105, 2.08, 1.89, 0, '#77a9bf')
  b.box(-4.26, 1.844, 1.044, 2.14, 0.054, 0.103, cyan)
  for (let i = 0; i < 15; i++) b.box(-4.29 + i * 0.15, 2.785, 3.5, 0.027, 0.062, 5.44, steel)
  for (const z of [1.43, 2.81, 4.24, 5.61]) {
    b.box(-4.27, 2.699, z, 1.769, 0.032, 0.117, '#c8fcff')
    c.lamp(-4.26, 2.64, z + 0.07, 3.37, 0.47, '#51fafa')
  }
}
