import { vending } from './VendingMachine'
import { parkEntrance } from './park'
import { stall } from './stall'
import { subway } from './workshop'
import { media } from './assets'
import { kiosks, machines } from './layout'

import { City, side, starTiles } from './build'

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
    b.rod([x, h - 0.03, z], [x, h + 0.03, z], 0.154 - k * k * 0.0027, Math.abs(k) > 2 ? '#cb4c1a' : '#ffac48', 16)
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
  c.signs.card(-4.06, 2.28, 6.305, 2.14, 0.63, Math.PI, 'station')
  for (let j = 0; j < 3; j++) {
    const x = -5.17 + j * 0.89
    b.box(x, 0.57, 6, 0.18, 1.14, 0.5, steel)
    b.box(x, 1.16, 6, 0.2, 0.05, 0.45, cyan)
    if (j < 2) b.box(x + 0.45, 0.77, 6, 0.76, 0.35, 0.09, '#185181')
  }
  c.lamp(-4.24, 1.68, 5.74, 3.7, 4, cyan)
}
export function market(c: City) {
  const { solid: b } = c
  stall(c)
  subway(c)
  passage(c)
  if (!media.vending) machines.forEach(([x, z], i) => vending(c, x, z, i))
  // Start the opposite pavement halfway through the series.
  for (let j = 0; j < 12; j++) {
    const z = 5 - j * 2.62
    c.signs.floor(-2.27, z, 1.02, starTiles[j % starTiles.length])
    c.signs.floor(2.27, z, 1.02, starTiles[(j + Math.floor(starTiles.length / 2)) % starTiles.length])
  }
  // A clear sightline west through a passage towards the temple.
  for (const s of [-1, 1]) {
    b.box(-10.36, 1.86, -2 + s * 2.68, 8.9, 4, 0.24, steel)
    const z = -2 + s * 2.42
    b.box(-17.91, 0.28, z, 6.46, 0.56, 0.29, '#392c40')
    b.box(-17.91, 0.93, z, 6.46, 0.117, 0.13, '#ab3320')
    b.box(-17.91, 3.12, z, 6.46, 0.115, 0.14, '#9d3026')
    for (const x of [-14.89, -16.74, -18.59, -20.44]) {
      b.box(x, 1.56, z, 0.116, 3.12, 0.116, '#91302e')
      b.box(x, 1.15, z, 0.184, 0.07, 0.184, gold)
      b.box(x, 0.4, z, 0.239, 0.8, 0.239, steel)
    }
  }
  for (let k = 0; k < 8; k++) {
    for (const s of [-1, 1]) {
      const x = -6.4 - k * 1.85,
        z = -2 + s * 2.34
      lantern(c, x, 2.52, z)
      b.rod([x, 2.9, z], [x, 3.12, z], 0.014, black)
    }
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
    c.lamp(-21.14, 3.75, -2 + s * 1.79, 4.35, 2.5, '#b83136', side)
    for (let j = 0; j < 6; j++) {
      const xx = -24.9 - j * 2.45
      b.box(xx, 1.11, -2 + s * 2.7, 2.37, 2.22, 2.18, j % 2 ? '#88302f' : '#34304b')
      b.box(xx, 2.28, -2 + s * 2.52, 2.46, 0.21, 2.65, '#111932')
      b.box(xx, 2.1, -2 + s * 1.38, 2.29, 0.11, 0.12, j % 2 ? '#ee4e29' : '#fdaf54')
      lantern(c, xx + 0.71, 1.73, -2 + s * 1.32)
    }
  }
  c.lamp(-21.82, 2.62, -2, 3.48, 3.74, '#ff4327', side)
  b.box(-44, -0.24, -2, 48, 0.42, 25, '#27243a')
  c.panel('park', -10.81, 0.84, -2, 2.4, 0.74, side)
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
  // Mount the wayfinding board on the rail to preserve the view of the park.
  c.panel('north', 0, 0.565, -27.77, 3.84, 0.944, 0, cyan)
  parkEntrance(c)
  c.panel('cme', 7.8, 7, -46, 6.2, 2.1)
  b.box(8, 10, -50, 9, 20, 7, steel)
}
export function venue(c: City) {
  const { solid: b } = c
  // Legs of the listening station, and the brackets of its two wayfinding signs.
  for (const s of [-1, 1]) {
    const z = kiosks.band[2] + s * 0.71
    b.box(5.12, 0.63, z, 0.15, 1.26, 0.12, steel)
    b.box(5.12, 0.07, z, 0.57, 0.14, 0.24, black)
    b.box(5.035, 0.41, z, 0.03, 0.49, 0.034, s === 1 ? cyan : red)
    b.box(s * 1.26, 3.79, -4.71, 0.08, 0.6, 0.09, steel)
  }
  b.box(-1.93, 1.8, 4.53, 0.16, 0.6, 0.1, steel)
  for (const s of [-1, 1]) {
    b.box(10, 2, -2 + s * 2.8, 9.2, 4.1, 0.34, black)
    for (let x = 6; x <= 14; x++) {
      b.box(x, 2, -2 + s * 2.54, 0.031, 3.94, 0.044, x % 2 === 0 ? cyan : red)
      b.box(x, 3.94, -2, 0.032, 0.12, 5.08, x % 2 === 0 ? cyan : red)
    }
    const z = -2 + s * 1.85
    c.lamp(11.9, 2, z, 2.9, 4, s > 0 ? cyan : red, -side)
    c.posters.card(11.2, 1.88, -2 + s * 2.493, 1.54, 2.34, s > 0 ? Math.PI : 0)
    b.box(5.65, 1.5, -2 + s * 2.51, 0.24, 3.1, 0.22, '#6cfbff')
  }
  b.box(10, 4.1, -2, 9, 0.25, 6, black)
  b.box(14.3, 2, -2, 0.2, 4, 5.81, black)
  b.box(13.22, 0.27, -2, 1.98, 0.54, 5.38, steel)
  b.box(12.19, 0.37, -2, 0.082, 0.15, 5.41, '#ff196a')
  c.panel('stream', 5.34, 3.52, -2.38, 4.02, 0.88, -side, cyan)
  c.panel('web', 5.02, 2.71, 0.13, 1.24, 0.45, -side)
  c.ads.card(11.81, 3.43, -2, 3.17, 0.67, -side, 'ghost')
  // Mount a panel on each side of the thick gate posts.
  for (const [z, yaw] of [[-4.6, 0], [-5.36, Math.PI]]) {
    c.panel('walk', -3.47, 2.65, z, 1.85, 0.49, yaw)
    c.panel('line', 3.47, 2.65, z, 1.85, 0.49, yaw)
  }
}
