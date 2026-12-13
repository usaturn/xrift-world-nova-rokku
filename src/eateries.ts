import { type City } from './build'
import { Counter, brass, ink, lacquer, pearl, steel } from './counter'

const porcelain = '#e3dbc6',
  indigo = '#203150',
  walnut = '#48211c',
  jade = '#085454'
const desk = 0.995

// Porcelain cup, saucer and handle. Leave the rim and drink at different heights.
function coffee(k: Counter, u: number, d: number, black = false) {
  const y = desk
  k.shade(u, y, d, 0.448, 0.309)
  k.turn(u, y, d, 0.137, 0.018, porcelain, 0.146, 16)
  k.turn(u, y + 0.018, d, 0.055, 0.04, pearl, 0.079, 16, false)
  k.turn(u, y + 0.058, d, 0.079, 0.08, pearl, 0.095, 16, false)
  k.turn(u, y + 0.138, d, 0.095, 0.008, brass, 0.095, 16)
  if (black) {
    k.turn(u, y + 0.146, d, 0.087, 0.002, '#713519', 0.087, 16)
    k.turn(u, y + 0.148, d, 0.08, 0.002, '#270f0c', 0.08, 16)
  } else k.serve('latte', u, y + 0.147, d, 0.087)
  for (const h of [0.064, 0.123]) k.bar([u + 0.075, y + h, d], [u + 0.134, y + h, d], 0.011, porcelain)
  k.turn(u + 0.137, y + 0.063, d, 0.012, 0.06, porcelain)
  k.steam(u, y + 0.14, d, 0.37)
}

function pudding(k: Counter, u: number, d: number) {
  k.shade(u, desk, d, 0.447, 0.363)
  k.turn(u, desk, d, 0.099, 0.031, steel, 0.111)
  k.turn(u, desk + 0.031, d, 0.042, 0.052, brass, 0.033)
  k.turn(u, desk + 0.083, d, 0.065, 0.042, steel, 0.144, 16)
  k.turn(u, desk + 0.125, d, 0.132, 0.009, '#71311a', 0.132, 16)
  k.turn(u, desk + 0.134, d, 0.1, 0.094, '#ffba55', 0.081, 16)
  k.turn(u, desk + 0.228, d, 0.082, 0.016, '#a34e23', 0.078, 16)
  k.turn(u, desk + 0.244, d, 0.043, 0.04, pearl, 0.021)
  k.turn(u, desk + 0.278, d, 0.016, 0.026, '#f33723', 0.022)
  k.bar([u, desk + 0.299, d], [u + 0.036, desk + 0.342, d], 0.003, walnut)
}

function takeaway(k: Counter, u: number, d: number) {
  k.shade(u, desk, d, 0.32, 0.254)
  k.turn(u, desk, d, 0.069, 0.227, pearl, 0.093, 18)
  k.turn(u, desk + 0.052, d, 0.09, 0.104, jade, 0.09, 18)
  k.wrap('sleeve', u, desk + 0.052, d, 0.092, 0.104, '#ffffff', 2.54)
  k.turn(u, desk + 0.227, d, 0.102, 0.018, ink, 0.102, 18)
  k.turn(u, desk + 0.245, d, 0.089, 0.016, ink, 0.084, 18)
}

function kettle(k: Counter, u: number, d: number) {
  k.shade(u, desk, d, 0.471, 0.417)
  k.turn(u, desk, d, 0.129, 0.028, ink, 0.134)
  k.turn(u, desk + 0.028, d, 0.134, 0.199, brass, 0.085, 18)
  k.wrap('oak', u, desk + 0.033, d, 0.136, 0.022, '#cc8857')
  k.turn(u, desk + 0.227, d, 0.098, 0.029, '#ffbb61', 0.036)
  k.turn(u, desk + 0.256, d, 0.035, 0.034, ink)
  const path = [
    [0.093, 0.085],
    [0.178, 0.05],
    [0.222, 0.088],
    [0.24, 0.262],
    [0.295, 0.292],
  ]
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [x, y] = path[i]
    k.bar([u + a, desk + b, d], [u + x, desk + y, d], 0.026 - i * 0.003, brass)
  }
  for (const h of [0.061, 0.205]) k.bar([u - 0.082, desk + h, d], [u - 0.19, desk + h, d], 0.015, brass)
  k.turn(u - 0.19, desk + 0.055, d, 0.023, 0.161, ink)
}

// A brass hand-drip stand with a fluted dripper and a dark carafe below it.
function drip(k: Counter, u: number, d: number) {
  k.shade(u, desk, d, 0.735, 0.517)
  k.box(u, desk + 0.025, d, 0.34, 0.05, 0.34, walnut)
  k.turn(u, desk + 0.05, d, 0.103, 0.131, '#301d19', 0.063)
  k.turn(u, desk + 0.181, d, 0.065, 0.025, steel, 0.068)
  k.turn(u, desk + 0.206, d, 0.068, 0.044, ink, 0.052)
  for (const x of [-0.138, 0.138]) k.turn(u + x, desk + 0.05, d, 0.01, 0.254, brass)
  k.box(u, desk + 0.299, d, 0.326, 0.018, 0.155, brass)
  k.turn(u, desk + 0.308, d, 0.041, 0.153, pearl, 0.143, 16, false)
  k.turn(u, desk + 0.461, d, 0.145, 0.011, pearl, 0.145, 16)
  k.serve('beans', u, desk + 0.474, d, 0.123)
  for (let j = 0; j < 6; j++) {
    const a = (j - 2.5) * 0.47,
      x = Math.sin(a),
      z = Math.cos(a)
    k.bar([u + 0.04 * x, desk + 0.315, d - 0.04 * z], [u + 0.14 * x, desk + 0.459, d - 0.14 * z], 0.006, porcelain, 4)
  }
}

function espresso(k: Counter, u: number) {
  const d = 6.26
  k.shade(u, desk, d, 1.69, 0.8)
  k.box(u, desk + 0.064, d, 1.05, 0.128, 0.56, ink)
  k.box(u, desk + 0.144, d, 1.03, 0.044, 0.563, steel)
  for (let j = -9; j <= 9; j++) k.box(u + j * 0.048, desk + 0.167, d - 0.118, 0.019, 0.006, 0.206, ink)
  k.box(u, desk + 0.324, d + 0.124, 1, 0.43, 0.26, jade)
  k.face('iron', u, desk + 0.296, d - 0.014, 0.888, 0.272)
  k.box(u, desk + 0.471, d - 0.168, 0.956, 0.017, 0.051, '#ffe5ad')
  k.glow(u, desk + 0.372, d - 0.256, 0.92, 0.253, '#cd803e')
  for (const side of [-1, 1]) {
    k.box(u + side * 0.485, desk + 0.386, d, 0.083, 0.55, 0.48, steel)
    k.box(u + side * 0.485, desk + 0.386, d - 0.25, 0.038, 0.48, 0.02, '#54ffee')
    const x = u + side * 0.217
    k.turn(x, desk + 0.395, d - 0.132, 0.083, 0.092, steel)
    k.bar([x, desk + 0.433, d - 0.17], [x + 0.086, desk + 0.432, d - 0.412], 0.022, ink)
    k.turn(x, desk + 0.17, d - 0.134, 0.054, 0.119, pearl, 0.073)
    k.turn(x, desk + 0.289, d - 0.134, 0.066, 0.003, '#5d2a1b')
    if (side === -1) k.turn(x, desk + 0.29, d - 0.134, 0.004, 0.11, '#8a3b1d', 0.007, 5)
    for (let j = -1; j <= 1; j++)
      k.bar(
        [x + j * 0.071, desk + 0.547, d - 0.297],
        [x + j * 0.071, desk + 0.547, d - 0.324],
        0.021,
        j === 0 ? '#ffc349' : '#72fbeb',
      )
  }
  k.box(u, desk + 0.565, d, 1.08, 0.19, 0.591, '#145458')
  k.box(u, desk + 0.677, d, 1.09, 0.033, 0.597, steel)
  k.face('dial', u, desk + 0.567, d - 0.298, 0.149, 0.149)
  for (let j = -2; j <= 2; j++) k.turn(u + j * 0.173, desk + 0.695, d, 0.077, 0.095, pearl, 0.053)
  k.bar([u - 0.389, desk + 0.46, d - 0.179], [u - 0.53, desk + 0.259, d - 0.301], 0.014, steel)
  k.steam(u - 0.53, desk + 0.21, d - 0.308, 0.6)
}

function grinder(k: Counter, u: number) {
  const d = 6.22
  k.shade(u, desk, d, 0.63, 0.626)
  k.box(u, desk + 0.02, d, 0.321, 0.04, 0.33, ink)
  k.turn(u, desk + 0.04, d, 0.123, 0.279, steel, 0.108)
  k.turn(u, desk + 0.319, d, 0.13, 0.07, ink)
  k.wrap('iron', u, desk + 0.053, d, 0.127, 0.236, '#feeed8')
  k.turn(u, desk + 0.389, d, 0.068, 0.188, '#673420', 0.152, 16)
  k.wrap('beans', u, desk + 0.502, d, 0.148, 0.073, '#e8b37f')
  k.serve('beans', u, desk + 0.579, d, 0.152)
  k.turn(u, desk + 0.58, d, 0.154, 0.014, brass, 0.154, 16, false)
  k.box(u, desk + 0.26, d - 0.128, 0.132, 0.124, 0.101, ink)
  k.box(u, desk + 0.27, d - 0.18, 0.089, 0.018, 0.015, '#64ffff')
  k.turn(u, desk + 0.04, d - 0.175, 0.049, 0.1, pearl, 0.062)
}

function coffeeBar(k: Counter, roaster: boolean) {
  if (roaster) {
    espresso(k, 0.94)
    grinder(k, 1.787)
    for (let j = 0; j < 3; j++) {
      const u = -1.81 + j * 0.231
      k.turn(u, desk, 6.35, 0.075, 0.229 + j * 0.06, pearl, 0.097)
      for (let i = 0; i <= j + 2; i++) k.turn(u, desk + 0.211 + j * 0.06 - i * 0.034, 6.35, 0.101, 0.014, jade)
    }
    drip(k, -0.916, 6.3)
    coffee(k, -1.341, 5.844)
    coffee(k, -0.862, 5.872, true)
    takeaway(k, -0.38, 5.867)
    takeaway(k, -0.144, 5.912)
  } else {
    for (const u of [-1.364, -0.914]) drip(k, u, 6.32)
    kettle(k, -0.37, 6.25)
    grinder(k, 0.944)
    coffee(k, -1.641, 5.87)
    coffee(k, -1.036, 5.883, true)
    pudding(k, -0.432, 5.846)
    for (let j = 0; j < 3; j++) {
      const x = 1.4 + j * 0.278
      k.turn(x, desk, 6.32, 0.117, 0.31 - j * 0.046, '#8a4431')
      k.turn(x, desk + 0.31 - j * 0.046, 6.32, 0.123, 0.036, brass)
      k.face('seal', x, desk + 0.145, 6.198, 0.11, 0.11)
    }
  }
  k.plaque(roaster ? 'roast' : 'kissaten', roaster ? -1.96 : 0.396, 1.395, 5.836, 0.528, 0.714)
  for (const u of [-1.53, 0, 1.53]) k.pendant(u, 6, 2.13 + (u === 0 ? 0.14 : 0), roaster ? jade : '#a7582d')
}

function bowl(k: Counter, u: number, y: number, d: number, food: 'noodles' | 'stew' | 'rice') {
  const big = food === 'noodles',
    r = big ? 0.213 : food === 'rice' ? 0.109 : 0.141
  const band = big ? lacquer : indigo
  k.shade(u, y + 0.002, d, r * 2.24, r * 1.958)
  k.turn(u, y, d, 0.45 * r, 0.15 * r, band, 0.45 * r)
  k.turn(u, y + 0.15 * r, d, 0.45 * r, 0.61 * r, porcelain, r, 16, false)
  k.turn(u, y + 0.64 * r, d, 0.907 * r, 0.068 * r, band, 0.97 * r, 16, false)
  k.turn(u, y + 0.76 * r, d, r, 0.088 * r, pearl, r * 1.04, 16)
  k.serve(food, u, y + 0.854 * r, d, r * 0.935, food === 'rice' ? 0.03 : 0.007)
  if (food === 'rice') k.turn(u, y + 0.877 * r, d, 0.023, 0.022, lacquer, 0.018)
  if (big) {
    // Half egg, scallions, nori and a spoon above the broth.
    k.turn(u + 0.094, y + 0.18, d + 0.022, 0.054, 0.026, pearl, 0.065)
    k.turn(u + 0.094, y + 0.206, d + 0.022, 0.039, 0.008, '#ff9b17', 0.031)
    for (let i = 0; i < 15; i++) {
      const a = i * 2.42,
        r = 0.009 + i * 0.003
      k.turn(
        u - 0.029 + Math.cos(a) * r,
        y + 0.19 + 0.007 * Math.sin(a),
        d + 0.062 + Math.sin(a) * r,
        0.01,
        0.013,
        i % 2 ? '#62a82a' : '#aec64c',
        0.009,
        5,
      )
    }
    k.wrap('porcelain', u, y + 0.742 * r, d, r * 1.053, 0.027, '#fff6ee')
    const leaves = u < -0.6 ? 3 : u > 0 ? 2 : 1
    for (let j = 0; j < leaves; j++)
      k.box(
        u - 0.113 + j * 0.057,
        y + 0.23 + 0.018 * Math.sin(j + u),
        d + 0.101 + j * 0.014,
        0.059,
        0.13,
        0.011,
        '#223626',
      )
    k.bar([u + 0.082, y + 0.18, d - 0.087], [u + 0.231, y + 0.292, d - 0.117], 0.013, lacquer)
    k.turn(u + 0.082, y + 0.178, d - 0.087, 0.035, 0.018, lacquer, 0.046, 10)
  }
  if (food !== 'rice') k.steam(u, y + 0.82 * r, d, big ? 0.653 : 0.39)
}

function hotpot(k: Counter, u: number, noodle: boolean) {
  const d = 6.304,
    r = noodle ? 0.205 : 0.318,
    h = noodle ? 0.46 : 0.276
  k.shade(u, desk, d, 0.935, 0.929)
  k.box(u, desk + 0.059, d, 0.735, 0.118, 0.57, ink)
  k.face('iron', u, desk + 0.059, d - 0.288, 0.73, 0.111)
  k.face('screen', u, desk + 0.059, d - 0.292, 0.224, 0.084)
  for (const x of [u - 0.24, u + 0.24]) {
    k.bar([x, desk + 0.06, d - 0.29], [x, desk + 0.06, d - 0.315], 0.044, steel)
    k.box(x, desk + 0.063, d - 0.316, 0.008, 0.053, 0.01, ink)
  }
  k.turn(u, desk + 0.12, d, r * 0.87, 0.042, '#ff571f')
  k.turn(u, desk + 0.162, d, r * 0.89, h, noodle ? steel : '#663225', r, 20)
  for (const t of [0.045, 0.74, 0.9])
    k.turn(
      u,
      desk + 0.162 + h * t,
      d,
      r * (0.909 + 0.11 * t),
      0.014,
      noodle ? steel : brass,
      r * (0.909 + 0.11 * t),
      20,
      false,
    )
  k.turn(u, desk + h + 0.162, d, r + 0.015, 0.026, noodle ? porcelain : brass, r + 0.015, 20)
  k.serve(noodle ? 'noodles' : 'stew', u, desk + h + 0.19, d, r - 0.005)
  for (const a of [-1, 1])
    k.bar([u + a * (r - 0.016), desk + h + 0.08, d], [u + a * (r + 0.091), desk + h + 0.08, d], 0.032, ink)
  k.bar([u, desk + h + 0.196, d], [u + 0.235, desk + h + 0.51, d + 0.054], 0.02, steel)
  k.bar([u + 0.2, desk + h + 0.45, d + 0.04], [u + 0.337, desk + h + 0.63, d + 0.078], 0.028, walnut)
  k.steam(u, desk + h + 0.19, d, 1.012)
}

function placeSetting(k: Counter, u: number, noodle: boolean) {
  const d = 5.974
  k.shade(u, desk, d, 1.11, 0.842)
  k.box(u, desk + 0.022, d, 0.701, 0.044, 0.545, ink)
  k.box(u, desk + 0.045, d, 0.683, 0.018, 0.523, lacquer)
  k.box(u, desk + 0.056, d, 0.662, 0.009, 0.5, '#351b19')
  if (noodle) bowl(k, u, desk + 0.061, d + 0.034, 'noodles')
  else {
    bowl(k, u + 0.13, desk + 0.061, d + 0.038, 'stew')
    bowl(k, u - 0.145, desk + 0.061, d - 0.039, 'rice')
    k.turn(u - 0.185, desk + 0.061, d + 0.151, 0.065, 0.028, porcelain, 0.086)
    for (let j = 0; j < 3; j++) k.turn(u - 0.22 + j * 0.033, desk + 0.089, d + 0.156, 0.024, 0.014, '#e7ab37')
  }
  k.box(u - 0.163, desk + 0.071, d - 0.194, 0.045, 0.017, 0.07, pearl)
  for (const z of [-0.21, -0.18])
    k.bar([u - 0.221, desk + 0.088, d + z], [u + 0.214, desk + 0.071, d + z], 0.009, '#ffc685', 5, 0.005)
}

function canteen(k: Counter, noodle: boolean) {
  const dir = k.sign
  k.noren(noodle ? 'ramenFlag' : 'stewFlag', 4, 0, 2.364, 5.46, 2.21, 0.59)
  for (const x of [-1.829, 1.829]) k.pendant(x, 5.947, 2.099, noodle ? lacquer : indigo)
  const pot = dir * 1.174
  hotpot(k, pot, noodle)
  if (noodle) {
    k.noren('fabric', 2, -1.65, 2.491, 5.461, 0.99, 0.334)
    k.noren('fabric', 2, 1.65, 2.491, 5.461, 0.99, 0.334)
    // Two wire noodle strainers in the boiling well.
    for (const x of [-1.809, -1.553]) {
      k.turn(x, desk, 6.19, 0.089, 0.289, steel, 0.114)
      for (let i = 0; i < 4; i++) k.turn(x, desk + 0.17 + i * 0.03, 6.19, 0.116, 0.011, ink)
      k.bar([x, desk + 0.218, 6.29], [x + 0.084, desk + 0.57, 6.429], 0.017, steel)
      k.bar([x + 0.084, desk + 0.57, 6.429], [x + 0.136, desk + 0.781, 6.521], 0.026, walnut)
    }
  } else {
    const x = dir * 1.849
    k.turn(x, desk, 6.344, 0.229, 0.341, porcelain, 0.24, 16)
    k.turn(x, desk + 0.341, 6.344, 0.247, 0.038, ink)
    k.turn(x, desk + 0.379, 6.344, 0.246, 0.076, steel, 0.132)
    k.box(x, desk + 0.47, 6.344, 0.191, 0.044, 0.09, ink)
    k.box(x, desk + 0.181, 6.1, 0.227, 0.095, 0.021, ink)
    k.box(x, desk + 0.183, 6.087, 0.14, 0.035, 0.011, '#ff8429')
  }
  k.plaque(noodle ? 'ticket' : 'lunch', -dir * 1.917, 1.386, 5.902, 0.516, 0.721)
  for (const u of [-1.084, -0.326, 0.441]) placeSetting(k, u * dir, noodle)
  const x = dir * 1.612
  k.turn(x, desk, 5.816, 0.086, 0.164, walnut)
  for (let j = 0; j < 13; j++) {
    const dx = ((j % 5) - 2) * 0.018,
      z = 5.81 + Math.floor(j / 5) * 0.025
    k.bar([x + dx, desk + 0.153, z], [x + dx * 1.9, desk + 0.354 + 0.038 * Math.sin(j), z], 0.008, '#f1bb77', 4)
  }
  const stack = -dir * 1.29
  for (let j = 0; j < 5; j++) {
    const y = desk + j * 0.052
    k.turn(stack, y, 6.414, 0.092, 0.092, porcelain, 0.145)
    k.turn(stack, y + 0.092, 6.414, 0.146, 0.011, noodle ? lacquer : indigo)
  }
}

export function eatery(c: City, s: number, z: number, type: 'cafe' | 'udo' | 'ramen' | 'soup') {
  const k = new Counter(c, s, z),
    modern = type === 'udo',
    cafe = type === 'cafe' || modern
  const shell = modern ? jade : type === 'ramen' ? lacquer : cafe ? walnut : indigo
  const glow = modern ? '#68f9cc' : '#ffc475'
  k.box(0, 0.036, 6.74, 5.4, 0.072, 2.46, ink)
  k.box(0, 2.916, 6.74, 5.4, 0.32, 2.46, ink)
  k.box(0, 1.64, 7.879, 5.334, 2.74, 0.128, ink)
  k.face(type, 0, 1.548, 7.806, 5.29, 2.42)
  k.box(0, 0.215, 7.836, 5.29, 0.43, 0.135, walnut)
  k.box(0, 0.709, 7.568, 5.24, 0.086, 0.46, modern ? steel : walnut)
  k.box(0, 2.708, 6.805, 5.02, 0.045, 0.058, glow)
  for (const a of [-1, 1]) {
    k.face(
      modern ? 'iron' : 'oak',
      a * 2.63,
      1.42,
      6.695,
      2.343,
      2.68,
      modern ? '#9cd5e5' : '#935b48',
      0,
      1,
      k.yaw - (a * Math.PI) / 2,
    )
    for (let j = 0; j < 9; j++) k.box(a * 2.58, 1.39, 5.81 + j * 0.231, 0.062, 2.667, 0.041, shell)
    k.box(a * 2.324, 1.408, 5.553, 0.12, 2.816, 0.28, shell)
    k.box(a * 2.25, 1.404, 5.457, 0.027, 2.521, 0.04, brass)
    k.box(a * 2.225, 1.383, 5.652, 0.036, 2.124, 0.04, glow)
  }
  k.box(0, 2.659, 5.535, 4.58, 0.113, 0.246, shell)
  k.box(0, 2.612, 5.522, 4.54, 0.021, 0.265, glow)
  k.box(0, 0.454, 6.342, 4.896, 0.836, 0.53, shell)
  k.face(modern ? 'iron' : 'oak', 0, 0.459, 6.071, 4.84, 0.802, modern ? '#8ae2dc' : '#c98b64')
  for (let i = -18; i <= 18; i++) k.box(i * 0.129, 0.443, 6.045, 0.022, 0.807, 0.035, shell)
  k.box(0, 0.849, 6.181, 4.79, 0.08, 0.867, ink)
  k.box(0, 0.925, 6.133, 4.801, 0.126, 1.07, shell)
  k.top(modern ? 'iron' : 'oak', 0, 0.991, 6.132, 4.809, 1.074, modern ? '#fcffff' : '#deae92')
  k.face('oak', 0, 0.922, 5.591, 4.8, 0.113, modern ? '#75877e' : '#dcb28e')
  k.box(0, 0.861, 5.617, 4.772, 0.02, 0.081, glow)
  k.box(0, 0.138, 5.542, 4.76, 0.156, 0.122, ink)
  k.bar([-2.3, 0.264, 5.535], [2.3, 0.264, 5.535], 0.024, brass)
  for (const x of [-1.53, -0.51, 0.51, 1.53]) {
    k.shade(x, 0.077, 5.789, 0.62, 0.458)
    k.turn(x, 0.062, 5.789, 0.176, 0.055, ink, 0.119)
    k.turn(x, 0.116, 5.789, 0.045, 0.409, steel)
    k.turn(x, 0.511, 5.789, 0.182, 0.041, brass, 0.213)
    k.turn(x, 0.552, 5.789, 0.209, 0.084, shell, 0.203, 16)
  }
  if (cafe) coffeeBar(k, modern)
  else canteen(k, type === 'ramen')
  k.glow(0, 2.51, 5.394, 5.8, 1.15, modern ? '#218e9a' : '#ab4c24')
}
