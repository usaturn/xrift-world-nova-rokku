import { type City, side } from './build'
import { Fixture, art, ink, coal, steel, brass, red, ivory, pink, aqua } from './fixtures'

const sleeves = ['dawn', 'koi', 'mind', 'bolt', 'skull', 'spiral', 'night', 'eclipse'] as const
const wood = '#703c22'
type Shop = 'arcade' | 'records' | 'change'

function interior(f: Fixture, shop: Shop, trim: string) {
  f.box(0, 0.03, -1.16, 5.32, 0.064, 2.57, coal)
  f.box(0, 2.893, -1.14, 5.34, 0.286, 2.59, ink)
  f.face(shop, 0, 1.409, -2.31, 5.3, 2.73, '#fff7ec', art.lit)
  for (const s of [-1, 1]) {
    f.box(s * 2.36, 1.446, -0.27, 0.133, 2.891, 0.59, coal)
    f.box(s * 2.272, 1.465, -0.138, 0.018, 2.631, 0.242, trim)
    f.face('metal', s * 2.534, 1.416, -1.28, 2.22, 2.698, '#575673', art.print, -s * side)
    for (let j = 0; j < 7; j++) f.box(s * 2.471, 1.46, -0.43 - j * 0.291, 0.086, 2.587, 0.048, j === 3 ? trim : ink)
    for (let j = 0; j < 4; j++) f.box(s * (0.291 + j * 0.576), 2.731, -1.21, 0.064, 0.079, 2.36, coal)
  }
  for (const [y, h] of [
    [0.105, 0.154],
    [2.66, 0.168],
  ]) {
    f.box(0, y, 0, 4.705, h, 0.215, ink)
    f.box(0, y, 0.111, 4.611, 0.017, 0.013, trim)
  }
  f.box(0, 2.572, -0.31, 4.476, 0.038, 0.078, trim)
  f.lamp(0, 2.501, 0.07, 5.7, 0.892, trim)
}

function bin(f: Fixture, x: number, offset: number) {
  f.box(x, 0.534, -0.499, 1.127, 0.865, 0.846, wood)
  f.box(x, 0.548, -0.051, 1.025, 0.66, 0.063, ink)
  f.face('metal', x, 0.538, -0.017, 1.009, 0.627, '#ad7552')
  for (const y of [0.196, 0.889]) f.box(x, y, -0.012, 1.117, 0.042, 0.04, brass)
  f.box(x, 0.965, -0.491, 1.16, 0.084, 0.959, coal)
  for (let i = 0; i < 3; i++) {
    const u = x + (i - 1) * 0.361
    for (let j = 0; j < 12; j++) {
      const h = 1.324 + 0.023 * j + 0.014 * Math.sin(i * 11 + j * 3)
      f.box(u, h - 0.167, -0.181 - j * 0.055, 0.34, 0.336, 0.018, [ivory, coal, steel, red][(j + i) % 4])
      if (j % 4 === 0)
        f.face(sleeves[(i + j / 4 + offset) % 8], u, h - 0.167, -0.169 - j * 0.055, 0.335, 0.335, '#fff6de', art.lit)
    }
    f.box(u, 0.987, -0.106, 0.34, 0.097, 0.068, wood)
    f.box(u, 0.987, -0.063, 0.186, 0.043, 0.016, ivory)
    f.shade(u, 1.013, -0.183, 0.393, 0.19)
  }
  for (let j = -1; j < 3; j++) f.box(x + (j - 0.5) * 0.361, 1.084, -0.476, 0.018, 0.162, 0.744, brass)
  f.face(offset ? 'burgl' : 'newlp', x, 0.54, -0.009, 0.931, 0.214, '#ffe6b9', art.lit)
}

function deck(f: Fixture, x: number, color: string) {
  const z = -0.434
  f.box(x, 1.046, z, 0.797, 0.142, 0.645, coal)
  f.top('metal', x, 1.119, z, 0.784, 0.641)
  f.post(x - 0.052, 1.12, z, 0.264, 0.039, steel, 32)
  f.top(null, x - 0.052, 1.162, z, 0.521, 0.521, color, art.disc)
  f.post(x - 0.052, 1.163, z, 0.014, 0.026, brass)
  f.post(x + 0.267, 1.121, z - 0.174, 0.065, 0.058, ink)
  f.rod([x + 0.268, 1.181, z - 0.172], [x + 0.269, 1.214, z + 0.088], 0.012, steel)
  f.rod([x + 0.269, 1.214, z + 0.088], [x + 0.127, 1.18, z + 0.127], 0.012, ivory)
  f.box(x + 0.132, 1.18, z + 0.127, 0.052, 0.026, 0.037, red)
  for (let j = 0; j < 3; j++)
    f.box(x - 0.313 + 0.057 * j, 1.127, z + 0.273, 0.033, 0.013, 0.036, j === 0 ? pink : ivory)
  f.box(x + 0.316, 1.127, z + 0.188, 0.024, 0.016, 0.176, ink)
  f.box(x + 0.316, 1.14, z + 0.132, 0.064, 0.019, 0.028, steel)
}

function recordStore(f: Fixture) {
  bin(f, -1.576, 0)
  bin(f, 1.576, 4)
  f.box(0, 0.536, -0.57, 1.968, 0.85, 0.883, ink)
  f.face('mesh', 0, 0.53, -0.121, 1.914, 0.782, '#928490')
  f.box(0, 0.936, -0.501, 1.958, 0.084, 0.943, wood)
  f.face('listen', 0, 0.726, -0.117, 0.891, 0.208, ivory, art.lit)
  f.box(0, 0.393, -0.096, 0.794, 0.404, 0.055, ink)
  f.city.screens.add(['mix', 'rockSoul', 'adRecords'], 13.57, ...f.p(0, 0.393, -0.063), 0.751, 0.375, f.yaw)
  for (const s of [-1, 1]) f.face(null, s * 0.67, 0.472, -0.112, 0.392, 0.286, ivory, art.meter)
  deck(f, -0.476, '#ff4237')
  deck(f, 0.476, '#6ce1ff')
  // Headphones on a brass hook behind the turntables.
  f.post(0, 0.973, -0.783, 0.024, 0.637, brass)
  for (let i = 0; i < 12; i++) {
    const pt = (j: number): [number, number, number] => [
      0.164 * Math.cos((j * Math.PI) / 12),
      1.467 + 0.171 * Math.sin((j * Math.PI) / 12),
      -0.706,
    ]
    f.rod(pt(i), pt(i + 1), 0.022, ink, 6)
  }
  for (const s of [-1, 1]) {
    f.button(s * 0.168, 1.412, -0.779, 0.078, 0.107, coal)
    f.button(s * 0.168, 1.412, -0.669, 0.05, 0.017, brass)
    f.box(s * 1.563, 1.768, -0.957, 1.156, 0.048, 0.398, wood)
    for (let i = 0; i < 3; i++) {
      const x = s * 1.559 + (i - 1) * 0.381
      f.box(x, 1.986, -0.914, 0.367, 0.384, 0.049, ink)
      f.face(sleeves[(s > 0 ? 1 : 4) + i], x, 1.986, -0.886, 0.353, 0.353, '#fff0db', art.lit)
    }
    for (const end of [-1, 1]) f.box(s * 1.563 + end * 0.545, 2.205, -1.102, 0.026, 0.89, 0.039, brass)
  }
  for (const x of [-1.72, -0.68, 0.68, 1.72]) {
    f.post(x, 2.46, -0.502, 0.014, 0.26, ink)
    f.post(x, 2.356, -0.502, 0.092, 0.111, brass, 12, 0.043)
    f.post(x, 2.339, -0.502, 0.087, 0.019, ivory)
    f.lamp(x, 2.323, -0.404, 0.62, 0.54, '#ff9330')
  }
}

const games = [
  ['road', '#f53f77', '#531731'],
  ['beat', '#50eaff', '#113e61'],
  ['stars', '#faab30', '#432569'],
  ['pulse', '#4affb6', '#12445b'],
] as const
function game(f: Fixture, index: number) {
  const [key, hue, paint] = games[index]
  f.box(0, 0.189, 0, 0.974, 0.27, 0.839, ink)
  f.box(0, 0.643, -0.012, 0.909, 0.863, 0.771, paint)
  f.box(0, 0.679, 0.392, 0.804, 0.634, 0.05, ink)
  f.face('metal', 0, 0.646, 0.425, 0.755, 0.585, '#976f93')
  f.face('mesh', 0, 0.517, 0.429, 0.614, 0.211, '#9e9cce')
  for (const s of [-1, 1]) {
    f.box(s * 0.143, 0.83, 0.448, 0.166, 0.146, 0.054, coal)
    f.box(s * 0.143, 0.836, 0.479, 0.089, 0.068, 0.017, pink)
    f.box(s * 0.143, 0.836, 0.494, 0.057, 0.013, 0.026, ink)
    f.box(s * 0.466, 1.366, -0.206, 0.064, 1.726, 0.594, paint)
    f.box(s * 0.463, 1.562, 0.104, 0.018, 1.206, 0.019, hue)
    f.rod([s * 0.463, 1.101, 0.414], [s * 0.463, 1.981, 0.107], 0.019, hue)
    f.rod([s * 0.463, 1.982, 0.106], [s * 0.463, 2.252, 0.266], 0.017, hue)
  }
  f.box(0, 1.676, -0.155, 0.903, 1.179, 0.523, ink)
  f.box(0, 2.173, 0.047, 1, 0.249, 0.504, paint)
  f.face(key, 0, 2.172, 0.304, 0.916, 0.192, '#ffffff', art.lit)
  f.box(0, 2.022, 0.112, 0.941, 0.033, 0.393, hue)
  f.lamp(0, 2.112, 0.322, 1.43, 0.59, hue)
  const sloped = (w: number, h: number, depth: number, mode: number, shade: string) => {
    const at = (x: number, y: number): [number, number, number] => [
      (x * w) / 2,
      1.602 + (y * h) / 2,
      0.269 + depth - 0.137 * y,
    ]
    f.surface(null, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), shade, mode)
  }
  sloped(0.876, 0.772, 0, art.paint, coal)
  sloped(0.802, 0.694, 0.019, art.paint, ink)
  sloped(0.741, 0.604, 0.046, art[key], hue)
  f.box(0, 1.084, 0.356, 1, 0.12, 0.609, ink)
  f.box(0, 1.07, 0.669, 0.976, 0.02, 0.017, hue)
  f.top('metal', 0, 1.147, 0.487, 0.943, 0.331, '#bdadd3')
  f.post(-0.238, 1.152, 0.521, 0.066, 0.018, ink)
  f.post(-0.238, 1.168, 0.521, 0.014, 0.106, steel)
  f.post(-0.238, 1.25, 0.521, 0.034, 0.036, hue, 10, 0.057)
  f.post(-0.238, 1.286, 0.521, 0.057, 0.041, hue, 10, 0.027)
  for (let j = 0; j < 6; j++) {
    const x = 0.066 + (j % 3) * 0.121,
      z = 0.469 + Math.floor(j / 3) * 0.113 - 0.021 * Math.sin(j % 3)
    f.post(x, 1.147, z, 0.053, 0.017, ink)
    f.post(x, 1.164, z, 0.044, 0.024, j < 3 ? ivory : hue, 10, 0.039)
  }
  f.shade(0, 0.075, 0.171, 1.206, 1.313)
  f.lamp(0, 1.546, 0.517, 1.323, 1.334, hue)
}
function arcade(f: Fixture) {
  f.box(0, 2.427, -0.38, 0.559, 0.282, 0.148, ink)
  f.city.screens.add(['diver', 'adCalm', 'adShow'], 19.95, ...f.p(0, 2.427, -0.3), 0.514, 0.257, f.yaw)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 1.078
    game(new Fixture(f.city, 'retail', f.p(x, 0, -0.686), f.yaw), i)
  }
  for (let i = -2; i <= 2; i++) f.box(i * 1.08, 0.072, -1.086, 0.026, 0.013, 2.003, i % 2 ? pink : aqua)
}

function cashCounter(f: Fixture, x: number) {
  f.box(x, 1.079, -0.368, 0.609, 0.155, 0.427, coal)
  f.top('metal', x, 1.158, -0.361, 0.598, 0.412)
  for (const s of [-1, 1]) f.box(x + s * 0.267, 1.256, -0.413, 0.069, 0.257, 0.346, steel)
  for (let i = 0; i < 3; i++) {
    f.rod([x - 0.221, 1.256, -0.483 + i * 0.072], [x + 0.221, 1.256, -0.483 + i * 0.072], 0.032, ink, 10)
  }
  f.box(x, 1.191, -0.218, 0.363, 0.065, 0.149, ivory)
  f.top('cash', x, 1.226, -0.218, 0.356, 0.146)
  f.face('count', x, 1.092, -0.149, 0.412, 0.078, ivory, art.lit)
}
function exchange(f: Fixture) {
  f.box(0, 0.532, -0.519, 4.663, 0.943, 0.651, coal)
  f.box(0, 0.948, -0.467, 4.718, 0.092, 0.868, brass)
  f.top('metal', 0, 0.998, -0.46, 4.699, 0.848)
  f.face('metal', 0, 0.518, -0.187, 4.57, 0.745, '#97a3b7')
  for (const x of [-2.207, -1.255, 0.058, 1.369, 2.199]) {
    f.box(x, 1.351, -0.114, 0.051, 2.433, 0.074, ink)
    f.box(x, 1.421, -0.074, 0.014, 2.197, 0.024, brass)
  }
  f.box(-1.714, 1.682, -0.252, 0.929, 1.083, 0.121, coal)
  f.face('rates', -1.714, 1.682, -0.184, 0.862, 0.962, '#fff8ea', art.lit)
  f.box(-1.714, 2.262, -0.168, 0.923, 0.03, 0.19, ivory)
  f.face('window', -0.23, 2.321, -0.04, 1.836, 0.342, '#fff9e1', art.lit)
  f.box(-0.23, 2.321, -0.094, 1.884, 0.382, 0.091, ink)
  // Counters with pass-through trays, brass grille and talk-through ports.
  for (const x of [-0.595, 0.721]) {
    f.box(x, 0.995, 0.009, 0.807, 0.071, 0.421, steel)
    f.box(x, 1.036, 0.034, 0.579, 0.014, 0.242, ink)
    f.box(x, 1.046, 0.031, 0.515, 0.016, 0.222, coal)
    for (const s of [-1, 1]) f.box(x + s * 0.316, 1.059, 0.052, 0.038, 0.069, 0.316, brass)
    f.button(x, 1.719, -0.104, 0.134, 0.05, brass, 24)
    f.button(x, 1.719, -0.052, 0.11, 0.026, ink, 24)
    for (let i = -3; i <= 3; i++) f.box(x, 1.719 + i * 0.026, -0.023, 0.197 - 0.01 * i * i, 0.009, 0.01, steel)
    for (const side of [-1, 1])
      for (const dx of [0.414, 0.516]) f.post(x + side * dx, 1.024, -0.118, 0.012, 1.562, brass, 6)
    for (const y of [1.306, 2.096]) f.box(x, y, -0.108, 1.319, 0.026, 0.036, brass)
    f.box(x, 0.526, -0.16, 0.672, 0.281, 0.037, ink)
    f.face(x < 0 ? 'buy' : 'sell', x, 0.526, -0.137, 0.591, 0.218, '#cde8cf', art.lit)
  }
  f.box(-1.714, 0.538, -0.146, 0.784, 0.425, 0.09, ink)
  f.city.screens.add(['phone', 'adGalapagos', 'adNews'], 16.76, ...f.p(-1.714, 0.538, -0.097), 0.743, 0.372, f.yaw)
  cashCounter(f, -0.597)
  for (let i = 0; i < 5; i++) {
    const x = 0.565 + (i % 2) * 0.39,
      y = 1.031 + 0.07 * Math.floor(i / 2)
    f.box(x, y, -0.451, 0.349, 0.066, 0.191, '#adae83')
    f.top('cash', x, y + 0.034, -0.451, 0.349, 0.192)
    f.box(x, y, -0.449, 0.078, 0.071, 0.206, i % 2 ? red : brass)
  }
  for (let i = 0; i < 4; i++) f.post(0.978 + 0.078 * i, 1, -0.304, 0.034, 0.114 + 0.045 * Math.sin(i), brass, 12)
  f.lamp(-0.133, 2.21, 0.085, 3.78, 1.2, '#ff9616')
}

export function storefront(c: City, z: number, type: Shop) {
  const f = new Fixture(c, 'retail', [5.5, 0, z], -side)
  interior(f, type, type === 'records' ? '#ff8927' : type === 'arcade' ? pink : '#ffc53b')
  if (type === 'records') recordStore(f)
  if (type === 'arcade') arcade(f)
  if (type === 'change') exchange(f)
}
