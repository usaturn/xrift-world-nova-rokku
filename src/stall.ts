import { type City, side } from './build'
import { Counter, brass, ink, lacquer, pearl, steel } from './counter'

function cart(k: Counter) {
  const { rain: r, dining: b } = k.city
  k.box(0, 0.502, 4.18, 3.68, 1, 1.6, '#54221d')
  k.box(0, 1.05, 4.15, 3.86, 0.13, 1.86, '#633221')
  const wood = '#4b261c'
  r.panel('wood', 4.18, 0.5, 5.499, 1.59, 1.01)
  r.panel('wood', 4.18, 0.48, 1.803, 1.58, 0.99, Math.PI)
  for (const j of [-1, 1]) {
    r.panel('wood', 3.369, 0.5, 3.65 + j * 0.92, 1.84, 1, -side, '#ba9481', j === 1)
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
}

function lamp(k: Counter, u: number) {
  const d = 3.115
  k.turn(u, 2.155, d, 0.012, 0.44, ink)
  k.turn(u, 1.511, d, 0.113, 0.667, ink, 0.113, 16)
  k.turn(u, 1.567, d, 0.126, 0.065, '#d7451b', 0.168, 16)
  k.turn(u, 1.632, d, 0.168, 0.414, '#ff8b35', 0.168, 16)
  k.wrap('paper', u, 1.63, d, 0.172, 0.417, '#ffdec4', 2.26)
  k.turn(u, 2.046, d, 0.168, 0.065, '#ec5717', 0.12, 16)
  for (const y of [1.559, 2.11]) k.turn(u, y, d, 0.127, 0.022, brass, 0.127, 16)
  k.glow(u, 1.855, d - 0.183, 0.8, 1.21, '#fa4611')
  k.city.lamp(d, 1.86, 3.65 + u + 0.17, 0.83, 1.17, '#f55714')
}

function canopy(k: Counter) {
  for (const u of [-1.765, 1.765]) {
    for (const d of [3.385, 4.91]) {
      k.box(u, 1.87, d, 0.092, 1.602, 0.099, '#4d1a16')
      k.face('oak', u, 1.864, d - 0.051, 0.089, 1.454, '#97473c')
      for (const y of [1.17, 2.35, 2.458]) k.box(u, y, d, 0.109, 0.052, 0.114, brass)
    }
    lamp(k, u * 0.889)
  }
  k.box(0, 2.706, 4.125, 4.251, 0.119, 2.466, lacquer)
  k.box(0, 2.608, 4.125, 4.259, 0.085, 2.479, ink)
  k.top('fabric', 0, 2.772, 4.125, 4.253, 2.472)
  for (let j = -4; j <= 4; j++) k.box(j * 0.468, 2.542, 4.11, 0.061, 0.069, 2.153, '#522221')
  for (const d of [3.176, 4.827]) k.box(0, 2.506, d, 3.658, 0.022, 0.061, '#fff1b5')
  k.city.panel('food', 4.14, 2.63, 5.81, 2.34, 0.58, 0, '#ad481d')
  k.city.panel('flavours', 2.76, 2.66, 3.65, 3.74, 0.55, -side, '#ac3714')
  k.noren('cartFlag', 7, 0, 2.154, 2.948, 3.804, 0.346)
  for (const a of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const x = 3.131 + j * 0.47
      k.face('fabric', 1.986 * a, 2.229 + 0.012 * Math.sin(j), x, 0.456, 0.408, '#eeab85', 0, 1, a === 1 ? 0 : Math.PI)
      k.box(1.991 * a, 2.03 + 0.012 * Math.sin(j), x, 0.034, 0.013, 0.453, brass)
    }
  }
  k.box(0, 1.831, 5.151, 3.833, 1.597, 0.075, ink)
  k.face('stall', 0, 1.848, 5.102, 3.803, 1.528)
  k.top('oak', 0, 1.117, 4.15, 3.85, 1.859, '#dfb08c')
  for (const u of [-1.852, 1.852]) k.box(u, 1.145, 4.185, 0.039, 0.06, 1.841, brass)
}

function griddle(k: Counter) {
  k.box(-0.159, 1.179, 3.715, 1.854, 0.117, 0.877, ink)
  k.face('iron', -0.159, 1.179, 3.273, 1.84, 0.107)
  k.face('screen', -0.159, 1.178, 3.269, 0.257, 0.092)
  k.top('iron', -0.159, 1.24, 3.715, 1.854, 0.877)
  for (const a of [-1, 1]) {
    k.box(-0.159 + a * 0.478, 1.18, 3.268, 0.448, 0.022, 0.01, '#fe4b10')
    k.box(-0.159 + a * 0.913, 1.234, 3.715, 0.028, 0.036, 0.863, brass)
    for (let j = 0; j < 4; j++) k.box(-0.159 + a * (0.731 + 0.046 * j), 1.184, 3.266, 0.019, 0.06, 0.017, steel)
  }
  // Cast iron moulds hinge open above the back of the plate.
  for (let i = 0; i < 3; i++) {
    const x = -0.757 + i * 0.599
    k.bar([x - 0.214, 1.262, 4.104], [x + 0.214, 1.262, 4.104], 0.041, brass)
    k.box(x, 1.424, 4.146, 0.514, 0.399, 0.047, ink)
    k.face('iron', x, 1.424, 4.118, 0.512, 0.396, '#c0aea5')
    k.turn(x, 1.601, 4.145, 0.016, 0.142, steel)
    k.turn(x, 1.722, 4.145, 0.035, 0.095, '#452122')
    for (const j of [-1, 1]) {
      k.bar([x + j * 0.12, 1.448, 4.118], [x + j * 0.12, 1.448, 4.099], 0.11, '#995832', 12)
      k.bar([x + j * 0.12, 1.448, 4.099], [x + j * 0.12, 1.448, 4.092], 0.098, ink, 12)
      k.bar([x + j * 0.12, 1.448, 4.091], [x + j * 0.12, 1.448, 4.084], 0.085, '#3a271e', 12)
    }
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 7; i++) {
      const x = -0.909 + i * 0.25,
        d = 3.421 + 0.242 * j
      k.shade(x, 1.243, d, 0.326, 0.307)
      k.turn(x, 1.241, d, 0.115, 0.016, '#462a1a', 0.11, 12)
      if ((i === 1 || i === 5) && j === 2) continue
      k.turn(x, 1.257, d, 0.099, 0.055, '#c37530', 0.102, 12, false)
      k.turn(x, 1.312, d, 0.102, 0.012, '#e6a042', 0.095, 12, false)
      k.serve('cake', x, 1.325, d, 0.095, 0.028, 12)
    }
  for (const u of [-0.72, -0.12, 0.46]) k.steam(u, 1.3, 3.73, 0.559)
}

function display(k: Counter) {
  // Two rows on a raked tray show the toasted stamp even at street level.
  const x = 1.233
  for (let j = 0; j < 2; j++) {
    const y = 1.171 + j * 0.102,
      d = 3.642 + j * 0.288
    k.box(x, y, d, 0.825, 0.104 + j * 0.204, 0.285, '#643526')
    k.box(x, y + 0.066 + j * 0.102, d - 0.135, 0.811, 0.025, 0.023, brass)
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 0.233,
        h = y + 0.155 + j * 0.102
      k.bar([u, h - 0.033, d + 0.051], [u, h + 0.021, d - 0.037], 0.111, '#c37125', 16, 0.113)
      k.serve('cake', u, h + 0.023, d - 0.042, 0.113, 0.021, 16, 1.026)
    }
  }
  for (let j = 0; j < 4; j++) {
    const y = 1.18 + 0.124 * j
    k.box(1.198, y, 4.553, 0.517, 0.121, 0.414, lacquer)
    k.face('gift', 1.198, y, 4.343, 0.514, 0.119)

    k.box(1.198, y + 0.062, 4.553, 0.013, 0.006, 0.424, brass)
    k.box(1.198, y + 0.062, 4.553, 0.541, 0.006, 0.016, brass)
    k.face('gift', 1.461, y, 4.553, 0.413, 0.119, '#ffe0b8', 0, 1, 0)
  }
  k.shade(-1.424, 1.121, 3.778, 0.656, 0.628)
  k.turn(-1.424, 1.12, 3.778, 0.201, 0.216, '#b76733', 0.243, 16)
  k.turn(-1.424, 1.336, 3.778, 0.25, 0.018, brass, 0.25, 16)
  k.turn(-1.424, 1.354, 3.778, 0.228, 0.004, '#f8c885', 0.228, 16)
  k.bar([-1.44, 1.34, 3.778], [-1.608, 1.691, 3.819], 0.019, steel)
  k.bar([-1.601, 1.63, 3.819], [-1.65, 1.788, 3.837], 0.031, ink)
  k.wrap('oak', -1.246, 1.12, 4.31, 0.135, 0.269, '#edb970')
  k.turn(-1.246, 1.12, 4.31, 0.127, 0.27, '#bf7641', 0.13, 16)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      r = 0.043 + (0.043 * (i % 3)) / 2
    k.bar(
      [-1.246, 1.15, 4.31],
      [-1.246 + r * Math.cos(a), 1.515 + 0.066 * Math.sin(i), 4.31 + r * Math.sin(a)],
      0.009,
      '#ffd289',
      4,
    )
  }
}

// Counter droid in a knotted headband, with griddle turners on jointed arms.
function baker(k: Counter) {
  const x = -0.513,
    d = 4.673
  k.turn(x, 1.12, d, 0.222, 0.435, steel, 0.266, 16)
  k.turn(x, 1.35, d, 0.267, 0.25, '#192e4b', 0.246, 16)
  k.face('seal', x, 1.484, d - 0.272, 0.172, 0.172)
  k.turn(x, 1.599, d, 0.164, 0.174, brass)
  k.box(x, 1.872, d, 0.536, 0.399, 0.407, pearl)
  k.box(x, 1.873, d - 0.209, 0.494, 0.269, 0.065, brass)
  k.box(x, 1.87, d - 0.229, 0.461, 0.24, 0.052, '#06111d')
  k.box(x, 1.814, d - 0.26, 0.079, 0.013, 0.018, '#78fff6')
  for (const a of [-1, 1]) {
    k.box(x + a * 0.104, 1.895, d - 0.261, 0.04, 0.092, 0.018, '#6cffff')
    for (let j = 0; j < 3; j++) k.box(x + a * (0.129 + 0.024 * j), 1.827, d - 0.261, 0.011, 0.024, 0.018, '#f47451')
    k.bar([x + a * 0.264, 1.872, d], [x + a * 0.328, 1.872, d], 0.109, ink, 14)
    k.bar([x + a * 0.327, 1.872, d], [x + a * 0.349, 1.872, d], 0.084, brass, 14)
    k.bar([x + a * 0.35, 1.872, d], [x + a * 0.355, 1.872, d], 0.045, '#5cfce6', 14)
    const elbow: [number, number, number] = [x + a * 0.491, 1.63, 4.299]
    const hand: [number, number, number] = [x + a * 0.408, 1.493, 3.987]
    k.bar([x + a * 0.18, 1.541, d], elbow, 0.067, pearl)
    k.bar(elbow, hand, 0.054, brass, 10, 0.038)
    for (const [u, y, z] of [elbow, hand]) k.bar([u - 0.074, y, z], [u + 0.074, y, z], 0.071, steel, 12)
    k.bar(hand, [hand[0], 1.35, 3.772], 0.014, ink)
    k.box(hand[0], 1.345, 3.747, 0.127, 0.012, 0.14, steel)
  }
  k.box(x, 2.047, d, 0.563, 0.078, 0.449, lacquer)
  k.box(x, 2.048, d - 0.232, 0.568, 0.015, 0.009, pearl)
  k.face('seal', x, 2.049, d - 0.241, 0.106, 0.106)
  for (const a of [-1, 1]) {
    k.bar([x - 0.231, 2.041, d + 0.18], [x - 0.32, 2.061 + 0.052 * a, d + 0.26], 0.033, lacquer, 5, 0.055)
  }
  k.turn(x, 2.089, d, 0.214, 0.051, ink, 0.141, 16)
  k.glow(x, 1.889, d - 0.29, 0.489, 0.245, '#22b4c5')
}

export function stall(c: City) {
  const k = new Counter(c, 1, 3.65)
  cart(k)
  canopy(k)
  griddle(k)
  display(k)
  baker(k)
  k.glow(0, 1.833, 3.04, 3.29, 1.319, '#863414')
}
