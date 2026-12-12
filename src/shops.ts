import { counter, subway } from './workshop'
import { machines, media } from './assets'

import { City, side, type Tile } from './build'

const steel = '#2b3751',
  black = '#0b1123',
  cyan = '#39efff',
  red = '#ff345f',
  gold = '#ffaf4d'
function lantern(c: City, x: number, y: number, z: number) {
  const b = c.solid
  b.rod([x, y - 0.38, z], [x, y + 0.38, z], 0.116, black, 10)
  for (let k = -4; k <= 4; k++) {
    const h = y + 0.064 * k
    b.rod(
      [x, h - 0.03, z],
      [x, h + 0.03, z],
      0.154 - k * k * 0.0027,
      Math.abs(k) > 2 ? '#cb4c1a' : '#ffac48',
      16,
    )
  }
  for (const h of [-0.312, 0.312]) b.rod([x, y + h - 0.03, z], [x, y + h + 0.03, z], 0.141, '#281513', 12)
  for (const a of [0, 1.61, 3.14, 4.69]) {
    const xx = x + 0.154 * Math.cos(a),
      zz = z + 0.154 * Math.sin(a)
    b.rod([xx, y - 0.205, zz], [xx, y + 0.205, zz], 0.007, '#631f0f', 4)
  }
  c.lamp(x, y, z + 0.23, 1.7, 1.7, '#ff541e')
  c.lamp(x - 0.24, y, z, 1.7, 1.7, '#ff541e', side)
}
function stall(c: City) {
  const b = c.solid
  b.box(4.18, 0.5, 3.65, 1.6, 1, 3.68, '#712d31')
  b.box(4.15, 1.05, 3.65, 1.86, 0.13, 3.86, '#df7641')
  for (const x of [3.39, 4.91]) for (const z of [1.89, 5.42]) b.box(x, 1.53, z, 0.09, 2.86, 0.09, '#7a3931')
  for (let k = 0; k < 14; k++) {
    const z = 1.68 + k * 0.3
    b.box(4.14, 2.68, z, 2.39, 0.16, 0.3, k % 2 ? '#ba2832' : '#7c182c')
    b.box(2.98, 2.48, z, 0.08, 0.44, 0.297, k % 2 ? '#fc5d26' : '#b5232a')
    b.box(3.14, 2.44, z, 0.055, 0.05, 0.3, '#ffc056')
  }
  c.panel('food', 4.14, 2.63, 5.81, 2.34, 0.58, 0, gold)
  c.panel('food', 2.76, 2.66, 3.65, 3.74, 0.55, -side, gold)
  for (const z of [2.12, 3.04, 4.26, 5.18]) lantern(c, 3.23, 1.8, z)
  c.lamp(3.09, 1.45, 3.74, 4.3, 2.55, '#ff7e2b', -side)
  b.box(3.95, 1.14, 3.3, 1, 0.06, 2.36, black)
  for (let j = 0; j < 8; j++)
    for (let k = 0; k < 3; k++) {
      const x = 3.63 + k * 0.3,
        z = 2.3 + j * 0.28
      b.rod([x, 1.15, z], [x, 1.25, z], 0.12, '#e1843b', 10, 0.095)
    }
  // Counter service droid
  c.rain.panel('scanner', 4.415, 1.494, 3.7, 0.59, 0.54, -side)
  c.rain.panel('grille', 4.65, 1.914, 4.051, 0.54, 0.433)
  c.rain.panel('grille', 4.65, 1.914, 3.349, 0.54, 0.433, Math.PI)
  b.box(4.7, 1.49, 3.7, 0.55, 0.58, 0.62, steel)
  b.box(4.65, 1.92, 3.7, 0.54, 0.45, 0.68, '#5d5050')
  for (const k of [-1, 1]) {
    const z = 3.7 + k * 0.37
    b.rod([4.65, 1.95, z], [4.65, 1.95, z + 0.036 * k], 0.134, steel, 12)
    b.rod([4.65, 1.95, z + 0.036 * k], [4.65, 1.95, z + 0.044 * k], 0.086, gold, 12)
    b.rod([4.19, 1.42, z], [4.19, 1.29, z], 0.071, black)
    b.rod([4.19, 1.29, z], [4.012, 1.23, z], 0.014, steel)
    b.box(4.03, 1.239, z, 0.141, 0.021, 0.08, steel)
  }
  b.rod([4.65, 2.14, 3.7], [4.65, 2.173, 3.7], 0.282, '#342020', 16)
  b.box(4.36, 1.95, 3.7, 0.06, 0.25, 0.57, black)
  for (const j of [-1, 1]) {
    b.box(4.31, 1.95, 3.7 + j * 0.13, 0.06, 0.135, 0.051, cyan)
    b.rod([4.73, 1.56, 3.7 + j * 0.32], [4.17, 1.41, 3.7 + j * 0.39], 0.074, '#8683a1')
  }
}
function passage(c: City) {
  const b = c.solid
  // Below grade. The gate at the head of the steps is closed.
  for (let j = 0; j < 16; j++) b.box(-4.27, -0.15 - j * 0.2, 5.86 - j * 0.295, 2.13, 0.25, 0.31, '#455875')
  for (const s of [-1, 1]) {
    const x = -4.27 + s * 1.08
    b.box(x, -1.4, 3.54, 0.15, 4.6, 5.16, steel)
    b.box(x, 0.92, 3.54, 0.19, 0.1, 5.16, cyan)
    for (const z of [1, 5.94]) b.box(x, 1.5, z, 0.15, 3, 0.22, steel)
  }
  b.box(-4.26, -1, 1, 2.2, 4.5, 0.12, black)
  b.box(-4.26, 2.91, 3.51, 2.5, 0.2, 5.47, steel)
  for (const z of [1.7, 3.85, 5.73]) b.box(-4.26, 2.79, z, 1.68, 0.09, 0.21, '#c7ffff')
  c.panel('station', -4.06, 2.28, 6.5, 2.14, 0.63, 0, cyan)
  for (let j = 0; j < 3; j++) {
    const x = -5.17 + j * 0.89
    b.box(x, 0.57, 6, 0.18, 1.14, 0.5, steel)
    b.box(x, 1.16, 6, 0.2, 0.05, 0.45, cyan)
    if (j < 2) b.box(x + 0.45, 0.77, 6, 0.76, 0.35, 0.09, '#185181')
  }
  c.lamp(-4.24, 1.68, 5.74, 3.7, 4, cyan)
}
function vending(c: City, x: number, z: number) {
  const b = c.solid,
    dir = -Math.sign(x)
  b.box(x, 1.05, z, 0.94, 2.1, 1.64, '#651f33')
  for (const k of [-1, 1]) {
    c.rain.panel('wall', x, 1.05, z + k * 0.822, 0.929, 2.09, k > 0 ? 0 : Math.PI, '#cb5347')
    c.signs.card(x, 1.57, z + k * 0.83, 0.58, 0.81, k > 0 ? 0 : Math.PI, 'fuel')
    c.rain.panel('grille', x, 0.272, z + k * 0.83, 0.719, 0.319, k > 0 ? 0 : Math.PI, '#6c5162')
  }
  c.rain.panel('scanner', x + 0.481 * dir, 0.508, z, 1.52, 0.925, dir * side)
  for (const k of [-1, 1]) b.box(x + dir * 0.487, 1.39, z + 0.766 * k, 0.139, 1.35, 0.048, steel)
  b.box(x + 0.53 * dir, 2.025, z, 0.11, 0.071, 1.539, '#ecfeff')
  b.box(x + 0.49 * dir, 1.52, z, 0.08, 0.87, 1.48, '#8ef4ff')
  for (let j = 0; j < 7; j++)
    for (let k = 0; k < 3; k++) {
      const h = 1.17 + k * 0.28,
        a = x + 0.55 * dir,
        d = z - 0.6 + j * 0.2
      b.rod([a, h, d], [a, h + 0.18, d], 0.068, ['#931932', '#137992', steel, '#ab560c'][(j + k) % 4], 10)
      for (const y of [h + 0.02, h + 0.136]) b.rod([a, y, d], [a, y + 0.016, d], 0.069, '#d3d9b4', 8)
      b.box(a + 0.067 * dir, h - 0.038, d, 0.054, 0.02, 0.106, k % 2 ? red : cyan)
      b.box(a, h - 0.04, d, 0.18, 0.047, 0.2, black)
    }
  b.box(x + 0.51 * dir, 0.36, z, 0.08, 0.25, 0.92, black)
  b.box(x + 0.51 * dir, 0.81, z - 0.53, 0.1, 0.18, 0.21, gold)
  c.lamp(x + 0.72 * dir, 1.52, z, 2.4, 2.4, cyan, dir * side)
}
export function market(c: City) {
  const { solid: b } = c
  stall(c)
  counter(c)
  subway(c)
  passage(c)
  if (!media.vending) for (const [x, z] of machines) vending(c, x, z)
  for (let j = 0; j < 12; j++)
    for (const s of [-1, 1]) {
      c.signs.floor(s * 2.27, 5 - j * 2.62, 1.02, ('star' + ((j + (s + 1)) % 4)) as Tile)
    }
  // A clear sightline west through a passage towards the temple.
  for (const s of [-1, 1]) b.box(-14, 1.86, -2 + s * 2.68, 16, 4, 0.24, steel)
  for (let k = 0; k < 8; k++) {
    for (const s of [-1, 1]) lantern(c, -6.4 - k * 1.85, 2.52, -2 + s * 2.39)
  }
  for (let i = 0; i < 3; i++) b.box(-11, 0.77 + i * 0.19, -2, 0.14, 0.075, 5.35, i === 2 ? gold : steel)
  for (const z of [-4.46, -2, 0.46]) b.box(-11, 0.6, z, 0.17, 1.2, 0.17, steel)

  for (let i = 0; i < 13; i++)
    for (const s of [-1, 1]) {
      b.box(-6 - i * 0.72, 1.8, -2 + s * 2.45, 0.092, 3.6, 0.09, '#922935')
      b.box(-6 - i * 0.72, 0.27, -2 + s * 2.41, 0.19, 0.54, 0.15, black)
    }
  for (const s of [-1, 1]) {
    b.box(-12, 0.61, -2 + s * 2.36, 12, 0.1, 0.12, '#eb6641')
    b.box(-23, 2.6, -2 + s * 2.4, 0.56, 5.2, 0.57, '#cc2832')
    b.box(-23, 4.88, -2, 1, 0.56, 8.6, '#ec4130')
    b.box(-23, 5.34, -2, 1.33, 0.37, 9.18, black)
    b.box(-23, 3.77, -2, 1, 0.32, 7.6, '#d34035')
    b.box(-25, 1.72, -2 + s * 7, 9, 3.5, 9, '#421e37')
    c.lamp(-22.61, 3.22, -2 + s * 2.4, 3.5, 6, '#ff442f', side)
  }
  for (let j = 0; j < 9; j++)
    b.rod([-22, 1.98 + j * 0.17, -2], [-22, 2.14 + j * 0.17, -2], 0.82 - 0.017 * (j - 4) ** 2, '#f02422', 16)
  b.rod([-22, 3.51, -2], [-22, 3.78, -2], 0.47, black)
  c.panel('park', -10.92, 0.84, -2, 2.4, 0.74, side)
  // Promenade
  b.box(0, -0.77, 16.74, 128, 1.48, 0.5, steel)
  for (let j = -12; j <= 12; j++) {
    b.box(j * 2, 0.64, 16.57, 0.13, 1.32, 0.14, steel)
    b.box(j * 2, 1.28, 16.57, 0.15, 0.09, 0.16, cyan)
  }
  for (const y of [0.34, 0.73, 1.16]) b.box(0, y, 16.57, 50, 0.08, 0.1, steel)
  for (const s of [-1, 1]) {
    b.box(s * 10, 1, 14.8, 0.36, 2, 4.4, steel)
    for (let i = 0; i < 4; i++) b.box(s * 9.8, 1.82, 13.4 + i * 0.89, 0.14, 0.1, 0.61, gold)
    b.box(s * 5, 2.19, 15.85, 0.15, 4.4, 0.15, black)
    b.box(s * 5, 4.31, 15.85, 0.62, 0.16, 0.67, '#ffc486')
    c.lamp(s * 5, 4.25, 15.5, 3.8, 3, gold, Math.PI)
  }
  c.panel('river', -2.97, 1.04, 16.43, 2.5, 0.75, Math.PI)
  c.panel('forest', 2.96, 1.04, 16.43, 2.6, 0.75, Math.PI)
  // End of the festival pedestrian zone, with a view to the north.
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.02
    b.box(x, 0.47, -28, 0.27, 0.94, 0.33, steel)
    b.box(x, 0.75, -28, 0.28, 0.12, 0.35, gold)
    b.box(x, 1.01, -28, 1.026, 0.11, 0.14, '#f57334')
  }
  b.box(0, -0.13, -43, 31, 0.24, 30, steel)
  c.panel('north', 0, 4.1, -28, 6.1, 1.49, 0, cyan)
  for (const x of [-3, 3]) b.box(x, 2.52, -28, 0.16, 5, 0.21, steel)
  c.panel('cme', 7.8, 7, -46, 6.2, 2.1)
  b.box(8, 10, -50, 9, 20, 7, steel)
  // Small wheel in the amusement district northwest of the record office.
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      t = a + Math.PI / 12
    b.rod(
      [-9 + Math.cos(a) * 8, 9 + Math.sin(a) * 8, -42],
      [-9 + Math.cos(t) * 8, 9 + Math.sin(t) * 8, -42],
      0.13,
      red,
    )
    b.rod([-9, 9, -42], [-9 + Math.cos(a) * 8, 9 + Math.sin(a) * 8, -42], 0.063, cyan)
    if (i % 2 === 0) b.box(-9 + Math.cos(a) * 8, 8.7 + Math.sin(a) * 8, -42, 1.25, 1, 1.3, gold)
  }
  b.rod([-9, 0, -42], [-9, 9, -42], 0.63, steel)
}
export function venue(c: City) {
  const { solid: b } = c
  for (const s of [-1, 1]) {
    b.box(10, 2, -2 + s * 2.8, 9.2, 4.1, 0.34, black)
    for (let x = 6; x <= 14; x++) {
      b.box(x, 2, -2 + s * 2.54, 0.031, 3.94, 0.044, x % 2 === 0 ? cyan : red)
      b.box(x, 3.94, -2, 0.032, 0.12, 5.08, x % 2 === 0 ? cyan : red)
    }
    const z = -2 + s * 1.85
    b.box(12.9, 1.44, z, 1, 2.88, 1.27, steel)
    for (const y of [0.77, 2.08]) {
      b.rod([12.4, y, z], [12.29, y, z], 0.52, black, 18)
      b.rod([12.29, y, z], [12.25, y, z], 0.37, '#39405d', 18)
      b.rod([12.25, y, z], [12.18, y, z], 0.23, black, 18)
    }
    c.lamp(11.9, 2, z, 2.9, 4, s > 0 ? cyan : red, -side)
    c.posters.card(8.6, 1.9, -2 + s * 2.57, 1.58, 2.4, s > 0 ? Math.PI : 0)
    b.box(5.65, 1.5, -2 + s * 2.51, 0.24, 3.1, 0.22, '#6cfbff')
  }
  b.box(10, 4.1, -2, 9, 0.25, 6, black)
  b.box(14.3, 2, -2, 0.2, 4, 5.81, black)
  b.box(13.22, 0.27, -2, 1.98, 0.54, 5.38, steel)
  b.box(12.19, 0.37, -2, 0.082, 0.15, 5.41, '#ff196a')
  c.panel('stream', 5.39, 3.52, -2, 5.18, 1.13, -side, cyan)
  c.panel('web', 5.37, 1.97, 0.25, 1.25, 0.45, -side)
  c.ads.card(11.81, 3.43, -2, 3.17, 0.67, -side, 'ghost')
  c.panel('walk', -3.47, 2.65, -4.6, 1.85, 0.49)
  c.panel('line', 3.47, 2.65, -4.6, 1.85, 0.49)
}
