import { rig } from './venue'
import { backroom, fittings } from './workshop'
import { walls } from './layout'
import { crowd } from './performers'
import { forest } from './forest'

import { City, side, type XYZ, type Tile } from './build'
import { skyline, uptown } from './skyline'
import { venue, market } from './shops'

const metal = '#202940',
  black = '#0a1021',
  teal = '#37edff',
  amber = '#ffad52'
const fronts: Tile[][] = [
  ['cafe', 'station', 'chips', 'shop', 'ramen', 'eye', 'soup'],
  ['soup', 'food', 'stream', 'records', 'change', 'arcade', 'cafe'],
]
const hanging: Tile[][] = [
  ['bar', 'live', 'parts', 'dance', 'game', 'inn', 'drugs'],
  ['repair', 'noodle', 'rokku', 'recordsV', 'bar', 'pawn', 'jazz'],
]
const paint = ['#27385a', '#30213d', '#282e45', '#1b3952', '#4a2545', '#1f2a48', '#122a40']
const windowLight = ['#ff9151', '#9066ff', '#3085a5', '#60c1dd', '#495482', '#d15775', '#51edff']
function facade(c: City, s: number, i: number) {
  const { solid: b, rand } = c
  const dir = s < 0 ? 0 : 1,
    z = 10 - i * 6,
    ang = -s * side
  const color = paint[(i + dir * 2) % 7],
    w = 5.98,
    h = [15, 24, 17, 28, 14, 29, 19][(i + dir * 3) % 7]
  const warm = (i + dir) % 2 === 0,
    col = warm ? '#ff6853' : teal
  const wall = (a: number, y: number, dz: number, depth: number, height: number, length: number, t: string) =>
    b.box(s * a, y, z + dz, depth, height, length, t)
  if (i === 2) {
    const clearance = s < 0 ? 7.8 : 4
    wall(11, (h + clearance) / 2, 0, 9.8, h - clearance, w, color)
  } else {
    wall(11, (h + 3.15) / 2, 0, 9.8, h - 3.15, w, color)
    wall(11.9, 1.58, 0, 8, 3.16, w, black)
    for (const j of [-1, 1]) wall(6.81, 1.56, j * 2.81, 2.2, 3.12, 0.32, color)
  }
  for (let j = 0; j < h - 4; j += 3) {
    if (i === 2 && j < 6) continue
    for (const k of [-1, 1])
      c.rain.panel(
        (k + i + j) % 3 ? 'wall' : 'riser',
        s * 6.085,
        j + 4.57,
        z + 1.48 * k,
        2.95,
        2.99,
        ang,
        '#898694',
        k > 0,
      )
  }
  if (i !== 2) {
    for (const j of [-1, 1]) {
      c.rain.panel('wall', s * 5.169, 1.42, z + 2.5 * j, 0.385, 2.78, ang, '#b6c0d7')
      c.rain.panel('riser', s * 5.62, 3.28, z + j * 1.36, 2.67, 1.52, ang, '#b8ab98')
    }
  }
  wall(10, h + 0.88, 0, 5, 1.8, 4, metal)
  wall(8, h + 1.8, 0.8, 0.12, 4.3, 0.12, black)
  wall(8, h + 4, 0.8, 0.17, 0.2, 0.17, '#ff3550')

  // Framed upper windows, balconies, cladding and pipe risers
  for (let y = s < 0 && i === 2 ? 7.8 : 4; y < h - 2; y += 2.9) {
    wall(6.04, y, 0, 0.22, 0.19, w, color)
    wall(6.02, y - 0.14, 0, 0.21, 0.12, w, black)
    for (let j = -2; j <= 2; j++) {
      wall(6.06, y + 1.38, j * 1.06, 0.18, 1.94, 0.99, black)
      const shade = rand() > 0.52 ? windowLight[Math.floor(rand() * 7)] : '#18233c'
      wall(5.95, y + 1.35, j * 1.06, 0.1, 1.69, 0.82, black)
      c.detail.panel(
        (i + j + dir + Math.floor(y)) % 3 ? 'blinds' : 'home',
        s * 5.89,
        y + 1.38,
        z + j * 1.06,
        0.91,
        1.76,
        ang,
        shade === '#18233c' ? '#435876' : '#fff8f1',
        j > 0,
      )
      wall(5.89, y + 1.69, j * 1.06, 0.06, 0.08, 0.9, metal)
      if (rand() > 0.68) wall(5.88, y + 1.9, j * 1.06, 0.07, 0.62, 0.87, color)
    }
    if (rand() < 0.48) {
      wall(5.6, y + 0.08, 0, 1, 0.2, 5.4, metal)
      for (let j = -5; j <= 5; j++) wall(5.12, y + 0.57, j * 0.52, 0.055, 1, 0.06, black)
      wall(5.12, y + 1.04, 0, 0.09, 0.07, 5.33, color)
      wall(5.08, y + 0.04, 0, 0.04, 0.048, 4.92, col)
    }
    if (rand() < 0.57) {
      wall(5.63, y + 0.87, 1.59, 0.55, 0.95, 1.48, '#485471')
      for (let k = 0; k < 6; k++) wall(5.32, y + 0.61 + k * 0.104, 1.32, 0.07, 0.054, 0.69, black)
      b.rod([s * 5.31, y + 0.87, z + 2], [s * 5.25, y + 0.87, z + 2], 0.28, metal, 10)
    }
  }
  for (let k = 0; k < 3; k++) {
    const a = s * (5.8 - k * 0.15)
    b.rod([a, 0, z - 2.79], [a, h - 1, z - 2.79], k === 0 ? 0.12 : 0.06, k === 1 ? '#995553' : metal)
    for (let y = 1; y < h; y += 3) wall(Math.abs(a), y, -2.79, 0.26, 0.09, 0.26, black)
  }
  if (i === 0) {
    c.rain.panel('riser', s * 5.32, 4.89, z + 1.58, 1.64, 2.64, ang)
    c.rain.panel('riser', s * 5.32, 4.89, z - 1.61, 1.64, 2.64, ang)
  }
  // Layers of glass, mullions, open shelves, reflected ceiling lamps
  const vacant = s === -1 && i === 3
  if (i === 2) {
    if (s === -1) c.panel('park', -5.55, 5.5, z, 4.91, 1.06, ang, teal)
  } else if (vacant) {
    for (let k = 0; k < 24; k++) wall(5.94, 0.08 + k * 0.13, 0, 0.13, 0.114, 5.28, '#4b455b')
    for (const k of [-1, 1])
      c.detail.panel('shutter', -5.865, 1.56, z + k * 1.32, 2.64, 3.1, ang, '#acaec5', k < 0)
    c.panel('rent', -5.84, 1.7, z, 2.05, 0.64, ang)
    c.web.card(-5.74, 1.5, z, 5.25, 2.97, ang, undefined, '#1d0832')
    c.ads.card(-5.63, 2.51, z, 3.95, 1, ang, 'shop')
    c.aura.card(-5.18, 1.4, z, 6, 3.6, ang, undefined, '#ff1695')
  } else {
    backroom(c, s, i, z, fronts[dir][i], warm)
    c.lamp(5.24 * s, 2.22, z, 6.46, 2.26, col, ang)
  }
  if (i !== 2 && i !== 1) {
    wall(5.37, 2.92, 0, 1.69, 0.16, 5.72, metal)
    wall(4.55, 2.83, 0, 0.16, 0.3, 5.73, color)
    wall(4.46, 2.94, 0, 0.05, 0.08, 5.7, col)
  }
  if (!vacant && i !== 2 && i !== 1) c.panel(fronts[dir][i], s * 5.53, 3.64, z, 5.24, 1.16, ang, col)
  for (const dz of [-2.5, 2.5]) wall(5.48, 1.4, dz, 0.6, 2.8, 0.38, metal)
  // Blade signs, braces, framing bulbs
  const blade = hanging[dir][i]
  const size = i % 3 === 1 ? 4.8 : 4
  const zz = z - (s === 1 && i === 1 ? -0.48 : 2.23),
    xx = (i === 1 && s === 1 ? 5.33 : 4.33) * s,
    y = 3.36 + size * 0.5
  if (!(i === 1 && s === 1)) {
    for (const off of [-1, 1]) wall(5.05, y + off * size * 0.39, zz - z - 0.11, 1.94, 0.09, 0.12, black)
    c.panel(blade, xx, y, zz, 1.12, size, 0, col)
    c.signs.card(xx, y, zz - 0.195, 1.12, size, Math.PI, blade)
    if (i % 2 === 0) {
      wall(3.72, y, -2.32, 0.07, size, 0.2, col)
      for (let k = 0; k < 12; k++)
        wall(3.62, y - size * 0.46 + (k * size) / 12, -2.32, 0.085, 0.075, 0.07, '#ffefac')
    }
  }
  if (i === 2 && s === 1) {
    const yaw = -0.68
    b.box(5.16, 7.52, -2.58, 4.84, 7.41, 0.32, metal, yaw)
    c.posters.card(5.04, 7.52, -2.43, 4.6, 7.12, yaw)
    c.lamp(4.9, 7.52, -2.18, 9.2, 13, '#f73722', yaw)
    for (const dy of [-3.68, 3.68]) b.box(4.96, 7.52 + dy, -2.37, 4.9, 0.118, 0.11, '#ff6e28', yaw)
  } else {
    c.panel(
      (['chips', 'news', 'dots', 'sss', 'cme', 'news', 'chips'] as Tile[])[i],
      5.06 * s,
      10.32,
      z,
      4.8,
      1.68,
      ang,
    )
  }
}
const cream = '#ffefb0'
function gate(c: City) {
  const { solid: b } = c
  const z = -4.98
  for (const s of [-1, 1]) {
    b.box(s * 3.78, 2.95, z, 0.36, 5.9, 0.51, black)
    b.box(s * 3.78, 1.05, z, 0.55, 2.1, 0.64, metal)
    b.box(s * 3.78, 3.78, z + 0.27, 0.11, 3.18, 0.08, '#ff6148')
    for (let i = 0; i < 4; i++) b.box(s * 3.78, 0.56 + i * 0.13, z + 0.33, 0.48, 0.062, 0.07, amber)
    b.rod([s * 3.78, 3.16, z], [s * 2.66, 4.41, z], 0.1, black)
    b.rod([s * 3.8, 4.1, z], [s * 5.74, 5.4, z], 0.085, metal)
    c.lamp(s * 3.78, 3.83, z + 0.33, 1, 4.52, '#ff1c4d')
  }
  for (let i = 0; i < 3; i++)
    b.box(0, 5.86 + i * 0.12, z, 8.68 - i * 0.42, 0.1, 0.74, i === 1 ? '#ff5a39' : black)
  b.box(0, 4.16, z, 8.13, 0.25, 0.76, black)
  b.box(0, 4.05, z + 0.4, 7.7, 0.082, 0.087, '#ff8a4c')
  c.panel('gate', 0, 5, z + 0.33, 7.94, 1.6, 0, '#ff2344')
  c.panel('toward', 0, 4.98, z - 0.36, 5.5, 1.44, Math.PI, teal)
  c.lamp(0, 4.12, z + 0.48, 11, 2, '#ff4635')
  for (let k = -8; k <= 8; k++) b.box(k * 0.43, 3.99, z, 0.16, 0.094, 0.18, cream)
}

function utility(c: City) {
  const { solid: b, rand } = c
  for (const s of [-1, 1])
    for (let z = -24; z <= 8; z += 12) {
      const x = (s === 1 && z === 0 ? 5.38 : 3.38) * s
      b.rod([x, 0, z], [x, 9.35, z], 0.09, '#162035', 8, 0.057)
      for (const y of [6.7, 8.7]) {
        b.box(x, y, z, 1.34, 0.12, 0.12, black)
        for (const i of [-0.55, -0.17, 0.17, 0.55]) {
          b.box(x + i, y + 0.13, z, 0.09, 0.23, 0.12, metal)
          if (z > -24)
            cable(
              b,
              [x + i, y + 0.2, z],
              [(s === 1 && z === 12 ? 5.38 : 3.38) * s + i, y + 0.2, z - 12],
              0.4 + rand() * 1.3,
              0.022,
            )
        }
      }
      b.rod([x, 4.7, z], [x - s * 1, 5.3, z], 0.057, metal)
      b.box(x - s * 1, 5.3, z, 0.68, 0.17, 0.31, metal)
      b.box(x - s * 1, 5.21, z, 0.66, 0.06, 0.29, cream)
      c.lamp(x - s * 1, 5.17, z + 0.18, 3.7, 2.24, '#ff995e')
      c.lamp(x - s * 1, 5.17, z - 0.18, 3.7, 2.24, '#ff995e', Math.PI)
      for (let j = 0; j < 3; j++) b.box(x, 1 + j * 0.12, z, 0.23, 0.06, 0.22, amber)
      if (s === -1)
        for (let i = 0; i < 4; i++)
          cable(b, [x, 8.8, z], [4, 8.4 + i * 0.33, z - 3 + i * 0.46], 0.7 + rand() * 2, 0.025)
    }
}
function cable(b: City['solid'], start: XYZ, end: XYZ, sag: number, r: number) {
  let a = start
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    const p: XYZ = [
      start[0] + (end[0] - start[0]) * t,
      start[1] + (end[1] - start[1]) * t - 4 * sag * t * (1 - t),
      start[2] + (end[2] - start[2]) * t,
    ]
    b.rod(a, p, r, '#070b19', 3, r, false)
    a = p
  }
}
export function district() {
  const c = new City()
  skyline(c)
  forest(c)
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) facade(c, s, i)
  gate(c)
  utility(c)
  market(c)
  venue(c)
  rig(c)
  crowd(c)
  fittings(c)
  uptown(c)
  for (const [x, y, z, w, , d] of walls) {
    if (y <= 0 || w > 4 || d > 7) continue
    c.contact.contact(x, z, w * 0.73 + 0.58, d * 0.73 + 0.58)
  }
  return c.finish()
}
