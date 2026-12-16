import { columnFoot, powerPole } from './utilities'
import { storefront } from './retail'
import { cyberEye } from './optics'
import { instrumentShop } from './guitars'
import { eatery } from './eateries'
import { rig } from './venue'
import { backroom, fittings } from './workshop'
import { hasAwning, isVirtualShop, poles, shelves, shopCenter, walls } from './layout'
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
  ['cafe', 'station', 'temple', 'shop', 'ramen', 'eye', 'soup'],
  ['guitars', 'food', 'stream', 'records', 'change', 'arcade', 'udo'],
]
const hanging = [
  ['mirage', 'neuro', 'nezu', 'repair', 'sushi', 'tailor', 'meat'],
  ['guitarV', null, 'bar', 'rockV', 'kawato', 'gameV', 'mokaV'],
] as const
const wallAds = [
  [
    ['mocha', 'adMorning', 'adBun'],
    ['adWork', 'adGalapagos', 'adTerra'],
    ['adUniversity', 'adNews', 'quiz'],
    ['adClean', 'adLips', 'adKiss'],
    ['adSushi', 'delivery', 'adCFC'],
    ['adBios', 'adSprite', 'adImpulse'],
    ['adMorning', 'adCat', 'adCar'],
  ],
  [
    ['adCFC', 'adSushi', 'adMorning'],
    ['adCar', 'adCat', 'adSprite'],
    null,
    ['adRecords', 'mix', 'rockSoul'],
    ['adNews', 'adMarionette', 'adUniversity'],
    ['adShow', 'diver', 'adCalm'],
    ['adBun', 'burger', 'mocha'],
  ],
] as const
const neon = [
  ['#c759f4', '#25fdeb', '#96dec8', '#ff207d', '#ff6080', '#5995ed', '#ff4629'],
  [amber, amber, '#ec2683', '#ff294b', '#f04646', '#bf5efa', '#ffc76e'],
]
const paint = ['#27385a', '#30213d', '#282e45', '#1b3952', '#4a2545', '#1f2a48', '#122a40']
const windowLight = ['#ff9151', '#9066ff', '#3085a5', '#60c1dd', '#495482', '#d15775', '#51edff']
function facade(c: City, s: number, i: number) {
  const { solid: b, rand } = c
  const dir = s < 0 ? 0 : 1,
    z = shopCenter(i),
    ang = -s * side
  const color = paint[(i + dir * 2) % 7],
    w = 5.98,
    h = [15, 24, 17, 28, 14, 29, 19][(i + dir * 3) % 7]
  const warm = (i + dir) % 2 === 0,
    col = fronts[dir][i] === 'guitars' ? amber : warm ? '#ff6853' : teal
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
    for (const k of [-1, 1]) c.rain.panel('wall', s * 6.085, j + 4.57, z + 1.48 * k, 2.95, 2.99, ang, '#898694', k > 0)
  }
  if (i !== 2) {
    for (const j of [-1, 1]) {
      c.rain.panel('wall', s * 5.169, 1.42, z + 2.5 * j, 0.385, 2.78, ang, '#b6c0d7')
      c.rain.panel('grille', s * 5.62, 3.28, z + j * 1.36, 2.67, 1.52, ang, '#b8ab98')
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
    const behindPoster = i === 2 && s === 1 && y < 11.3
    if (rand() < 0.48 && !behindPoster) {
      wall(5.6, y + 0.08, 0, 1, 0.2, 5.4, metal)
      for (let j = -5; j <= 5; j++) wall(5.12, y + 0.57, j * 0.52, 0.055, 1, 0.06, black)
      wall(5.12, y + 1.04, 0, 0.09, 0.07, 5.33, color)
      wall(5.08, y + 0.04, 0, 0.04, 0.048, 4.92, col)
    }
    if (rand() < 0.57 && !behindPoster) {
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
  // Layers of glass, mullions, open shelves, reflected ceiling lamps
  const vacant = isVirtualShop(s, i)
  const raised = hasAwning(i)
  if (i === 2) {
    if (s === -1) c.panel('temple', -5.55, 5.5, z, 4.91, 1.06, ang, teal)
  } else if (vacant) {
    for (let k = 0; k < 24; k++) wall(5.94, 0.08 + k * 0.13, 0, 0.13, 0.114, 5.28, '#4b455b')
    for (const k of [-1, 1]) c.detail.panel('shutter', -5.865, 1.56, z + k * 1.32, 2.64, 3.1, ang, '#acaec5', k < 0)
    c.panel('rent', -5.84, 1.7, z, 2.05, 0.64, ang)
    c.web.card(-5.74, 1.5, z, 5.25, 2.97, ang, undefined, '#1d0832')
    // Only the hologram sits above the awning. The shutter and rental notice stay behind it.
    c.ads.card(-4.43, 3.64, z, 4.785, 1.16, ang, 'shop')
    c.aura.card(-4.39, 3.64, z, 7.2, 2.64, ang, undefined, '#ff1695')
    c.aura.card(-5.18, 1.4, z, 6, 3.6, ang, undefined, '#ff1695')
  } else {
    const shop = fronts[dir][i]
    if (shop === 'cafe' || shop === 'udo' || shop === 'soup' || shop === 'ramen') {
      eatery(c, s, z, shop)
    } else if (shop === 'records' || shop === 'arcade' || shop === 'change') {
      storefront(c, z, shop)
    } else if (shop === 'eye') {
      cyberEye(c, z)
    } else if (shop === 'guitars') {
      instrumentShop(c)
    } else if (shop === 'food') {
      // The sweets cart is freestanding, with a closed delivery shutter behind it.
      for (const j of [-1, 1]) c.detail.panel('shutter', 5.86, 1.56, z + j * 1.32, 2.64, 3.1, ang, '#756760', j < 0)
    } else {
      backroom(c, s, i, z, shop, warm)
      c.lamp(5.24 * s, 2.22, z, 6.46, 2.26, col, ang)
    }
  }
  if (raised) {
    wall(5.37, 2.92, 0, 1.69, 0.16, 5.72, metal)
    wall(4.55, 2.83, 0, 0.16, 0.3, 5.73, color)
    wall(4.46, 2.94, 0, 0.05, 0.08, 5.7, col)
  }
  if (raised && !vacant) {
    // Lightboxes sit on the awning, ahead of the wall fixtures.
    wall(5.26, 3.64, 0, 0.91, 1.26, 5.32, black)
    c.panel(fronts[dir][i], s * 4.64, 3.64, z, 5.24, 1.16, ang, col)
    if (shelves.some(([sx, bay]) => sx === s && bay === i)) wall(5.57, 4.49, -1.12, 0.78, 0.1, 1.48, metal)
  }
  for (const dz of [-2.5, 2.5]) {
    wall(5.48, 1.4, dz, 0.6, 2.8, 0.38, metal)
    columnFoot(c, s, z + dz)
  }
  // Blade signs, braces, framing bulbs
  const blade = hanging[dir][i]
  if (blade) {
    const size = i % 3 === 1 ? 5 : 4.36
    const zz = z - (raised ? 2.82 : blade === 'bar' ? 2.37 : 2.23),
      xx = 4.51 * s,
      y = 3.36 + size * 0.5
    const animated = blade !== 'rockV' && blade !== 'gameV' && blade !== 'mokaV' && blade !== 'guitarV'
    const width = animated ? size / 5 : size * 0.24
    const hue = neon[dir][i]
    const offset = 2.12 * i + 3.43 * dir
    for (const off of [-1, 1]) wall(5.05, y + off * size * 0.39, zz - z - 0.11, 1.94, 0.09, 0.12, black)
    if (animated) {
      const pair = [`${blade}A`, `${blade}B`] as const
      c.panel(pair, xx, y, zz, width, size, 0, hue, offset)
      c.screens.add([pair[1], pair[0]], offset, xx, y, zz - 0.195, width, size, Math.PI)
    } else {
      c.panel(blade, xx, y, zz, width, size, 0, hue)
      c.signs.card(xx, y, zz - 0.195, width, size, Math.PI, blade)
    }
    if (i % 2 === 0) {
      const rail = zz - z - 0.09
      const edge = Math.abs(xx) - width / 2 - 0.09
      wall(edge, y, rail, 0.07, size, 0.2, hue)
      for (let k = 0; k < 12; k++)
        wall(edge - 0.07, y - size * 0.46 + (k * size) / 12, rail, 0.085, 0.075, 0.07, '#ffefac')
    }
  }
  if (i === 2 && s === 1) {
    // Mount the programme above STREAM, outside the sightline to the district gate.
    const yaw = -1.29
    b.box(5.02, 8.17, -2.32, 4.15, 6.39, 0.32, metal, yaw)
    c.posters.card(4.84, 8.17, -2.27, 3.98, 6.16, yaw)
    c.lamp(4.62, 8.17, -2.2, 8, 11, '#f73722', yaw)
    for (const dy of [-3.17, 3.17]) b.box(4.81, 8.17 + dy, -2.26, 4.18, 0.118, 0.11, '#ff6e28', yaw)
  } else {
    const reel = wallAds[dir][i]
    // Stand the frame clear of the illuminated balcony rail at 5.06 m.
    if (reel) c.panel(reel, 4.85 * s, 10.32, z, 4.8, 2.4, ang, undefined, 3.73 * i + 1.83 * dir)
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
  for (let i = 0; i < 3; i++) b.box(0, 5.86 + i * 0.12, z, 8.68 - i * 0.42, 0.1, 0.74, i === 1 ? '#ff5a39' : black)
  b.box(0, 4.16, z, 8.13, 0.25, 0.76, black)
  b.box(0, 4.05, z + 0.4, 7.7, 0.082, 0.087, '#ff8a4c')
  c.panel('gate', 0, 5.04, z + 0.425, 7.72, 1.52, 0, '#ff2344')
  c.panel('toward', 0, 5.04, z - 0.41, 5.5, 1.44, Math.PI, teal)
  c.lamp(0, 4.12, z + 0.48, 11, 2, '#ff4635')
  for (let k = -8; k <= 8; k++) b.box(k * 0.43, 3.99, z, 0.16, 0.094, 0.18, cream)
}

function utility(c: City) {
  const { solid: b, rand } = c
  for (const s of [-1, 1])
    for (const [index, [x, z]] of poles[s < 0 ? 0 : 1].entries()) {
      const previous = poles[s < 0 ? 0 : 1][index - 1]
      powerPole(c, s, index, x, z)
      // The last east pole stands against the wall. Take its lower lines
      // over the gate crossarm instead of through the two projecting signs.
      const aboveGate = s === 1 && z === 0
      if (aboveGate) {
        b.box(3.24, 6.71, -4.88, 1.42, 0.085, 0.092, metal)
        b.box(3.78, 6.42, -4.88, 0.096, 0.612, 0.102, metal)
      }
      for (const y of [6.7, 8.7]) {
        for (const i of [-0.55, -0.17, 0.17, 0.55]) {
          if (!previous) continue
          const start: XYZ = [x + i, y + 0.2, z]
          const end: XYZ = [previous[0] + i, y + 0.2, previous[1]]
          const drop = 0.4 + rand() * 1.3
          if (aboveGate && y === 6.7) {
            const anchor: XYZ = [3.24 + i, 6.9, -4.88]
            b.rod([anchor[0], 6.72, anchor[2]], anchor, 0.044, '#8595a6')
            cable(b, start, anchor, drop * 0.26, 0.022)
            cable(b, anchor, end, drop * 0.64, 0.022)
          } else cable(b, start, end, drop, 0.022)
        }
      }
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
  for (const [x, y, z, w, h, d] of walls) {
    if (y <= 0 || y > h / 2 || w > 4 || d > 7) continue
    c.contact.contact(x, z, w * 0.73 + 0.58, d * 0.73 + 0.58)
  }
  return c.finish()
}
