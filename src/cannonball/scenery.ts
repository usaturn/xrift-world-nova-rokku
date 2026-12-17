// Scenery along the route, one builder per section. Everything is placed in road terms
// (s along the centerline, x across it, height above the road) through the Builder.
import { Color } from 'three'
import type { XYZ } from '../build'
import { SEA, checkpoints as checkpoints_, course, events, guideSigns, hideout, length, marks, road, searchlightTower, searchlightTowers } from './course'
import { Builder, S1, dim, gantry, groundAt, inside } from './road'
import type { SignSet } from './signArt'

const L = length
const RIGHT = -Math.PI / 2,
  LEFT = Math.PI / 2


/** VIVA Haraiso's AR Ferris wheel over the Kisara rooftops (the ring turns in Beacons.tsx) */
export const wheel = { s: 470, x: -26, up: 66, radius: 30 }

const pick = <T>(b: Builder, list: readonly T[]) => list[Math.floor(b.rand() * list.length)]
const neon = ['#3ff6ff', '#ff2bd6', '#ffcc33', '#b46bff', '#ff4f6e', '#7dff8a', '#ff7a1a']

function beacon(b: Builder, s: number, p: XYZ, size = 1.1) {
  b.at('blink', s).card(p[0], p[1], p[2], size, size, b.yaw(s), undefined, '#ff2a1e')
}

/** Lit facade made of ~12 m window tiles on a vertical plane at lateral x */
function facade(b: Builder, art: SignSet, s0: number, s1: number, x: number, up0: number, up1: number, warm = true) {
  const nx = Math.max(1, Math.round((s1 - s0) / 12)),
    ny = Math.max(1, Math.round((up1 - up0) / 12))
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const sa = s0 + ((s1 - s0) * i) / nx,
        sb = s0 + ((s1 - s0) * (i + 1)) / nx
      const ua = up0 + ((up1 - up0) * j) / ny,
        ub = up0 + ((up1 - up0) * (j + 1)) / ny
      const uv = art.facade[Math.floor(b.rand() * 3) + (warm ? 0 : 3)]
      b.quad('sign', sa, b.p(sa, x, ua), b.p(sb, x, ua), b.p(sb, x, ub), b.p(sa, x, ub), '#b4b4b4', uv)
    }
}

/** A city block: box plus a lit facade toward the road. side -1 = left of the road. */
function building(b: Builder, art: SignSet, s0: number, w: number, side: number, setback: number, depth: number, h: number, base = 0) {
  const sm = s0 + w / 2
  const inner = side * setback
  const shade = pick(b, ['#151821', '#1a1c25', '#12151c', '#1c1a22'])
  b.box('solid', sm, side * (setback + depth / 2), base, depth, h, w, shade)
  facade(b, art, s0 + 0.6, s0 + w - 0.6, inner - side * 0.06, base + 3.2, base + h - 1, b.rand() < 0.75)
  // Ground floor: a few lit shop windows between dark shutters
  for (let k = s0 + 1; k + 3 < s0 + w; k += 4.5) {
    if (b.rand() < 0.45) continue
    const x = inner - side * 0.08
    b.quad('glow', sm, b.p(k, x, base + 0.3), b.p(k + 3.4, x, base + 0.3), b.p(k + 3.4, x, base + 2.6), b.p(k, x, base + 2.6), dim(pick(b, ['#ffcf8a', '#ffe2b0', '#ffb070', '#9fe8ff', '#ff9fd8']), 0.22 + b.rand() * 0.2))
  }
  // Neon trim on the roof line
  if (b.rand() < 0.45) b.wall('glow', s0, s0 + w, inner - side * 0.1, base + h - 0.5, base + h - 0.25, pick(b, neon), w)
  if (h > 26 && b.rand() < 0.6) beacon(b, sm, b.p(sm, side * (setback + depth / 2), base + h + 2.5), 0.8)
}

function verticalSign(b: Builder, art: SignSet, s: number, x: number, up: number) {
  const k = Math.floor(b.rand() * art.vertical.length)
  b.box('solid', s + 0.3, x, up - 2.6, 0.2, 5.2, 0.2, '#22252d')
  b.card('sign', s, x, up, 1.3, 4.6, '#ffffff', art.vertical[k])
  b.card('halo', s - 0.2, x, up, 4.2, 7.5, dim(neon[k % neon.length], 0.5))
}

// ---------------------------------------------------------------------------

function garage(b: Builder, art: SignSet) {
  const { back, front, left: l, right: r, height: h, terminal } = hideout
  const wall = '#26232a'
  b.wall('solid', back, front, l, 0, h, wall, 5)
  b.wall('solid', back, front, r, 0, h, wall, 5)
  b.strip('solid', back, front, l, h, r, h, '#1c1a20', 5)
  b.quad('solid', back, b.p(back, l, 0), b.p(back, r, 0), b.p(back, r, h), b.p(back, l, h), '#1e1b22')
  // Lintel over the shutter (the shutter itself moves, see Hideout.tsx), and the outside face
  b.quad('solid', front, b.p(front, l, 5.5), b.p(front, r, 5.5), b.p(front, r, h), b.p(front, l, h), '#2a262e')
  for (const x of [l - 0.5, r + 0.5]) b.box('solid', front, x, 0, 1, h + 0.4, 1, '#34303a')
  b.box('solid', front + 0.3, (l + r) / 2, h, r - l + 2, 0.5, 0.8, '#34303a')
  // Floor markings: the car's bay and the spot for the return terminal
  const g = course.garage
  for (const dx of [-1.6, 1.6]) b.strip('paint', g.s - 3, g.s + 3, g.x + dx - 0.07, 0.02, g.x + dx + 0.07, 0.02, '#c9a640', 3)
  b.flat('paint', terminal.s, terminal.x, 0.02, 2.4, 2.4, '#1e4a5a')
  b.box('glow', terminal.s, terminal.x, h - 0.5, 1.6, 0.12, 1.6, '#bfefff')
  b.flat('halo', terminal.s, terminal.x, 0.05, 6, 6, '#24424e')
  // The gang's sign over the door, read from the car
  b.card('sign', front - 0.5, (l + r) / 2, 6.25, 7.4, 1.4, '#ffffff', art.garage)
  b.card('halo', front - 0.7, (l + r) / 2, 6.25, 13, 3.6, '#5a2a0a')
  // How to drive, floating between the car and the shutter (AR)
  b.card('arSign', -15, g.x - 1.5, 2.3, 5.6, 1.97, '#ffffff', art.controls)
  // Work lights, a graffiti tag, tyres and tool chests
  for (let s = back + 5; s < front; s += 8)
    for (const x of [-6.5, 0, 4.5]) {
      b.box('glow', s, x, h - 0.4, 0.3, 0.12, 2.6, '#e9f4ff')
      b.flat('halo', s, x, 0.05, 9, 9, '#2c3440')
    }
  b.card('sign', -36, l + 0.06, 3.2, 7, 2.9, '#ffffff', art.tag, LEFT)
  for (let i = 0; i < 6; i++) b.box('solid', -46 + i * 1.1, l + 0.8, 0, 1.1, 0.6 + (i % 3) * 0.6, 1.1, '#121214')
  for (const s of [-46, -38, -22]) b.box('solid', s, r - 0.8, 0, 1.2, 1.4, 2.6, '#7a1c1c')
  b.box('glow', -30, r - 0.15, 2.5, 0.05, 0.4, 6, '#ff7a1a')
  // Start gate at s = 40: the three lamps are animated in Hideout.tsx
  const sg = 40,
    gl = road.left - 0.8,
    gr = road.median
  for (const x of [gl, gr]) b.box('solid', sg, x, 0, 0.6, 8.2, 0.6, '#1d1a22')
  b.box('solid', sg, (gl + gr) / 2, 7.4, gr - gl + 0.6, 1.2, 0.8, '#1d1a22')
  b.card('sign', sg - 0.45, (gl + gr) / 2, 9.0, 7.2, 1.6, '#ffffff', art.start)
  b.box('solid', sg + 0.3, (gl + gr) / 2, 8.1, 7.6, 1.8, 0.2, '#16141a')
}

function kisara(b: Builder, art: SignSet) {
  const from = -260,
    to = 1460
  // Blocks on both sides; taller toward the middle of the district
  for (const side of [-1, 1]) {
    const setback = side < 0 ? 16.5 : 32
    // Narrow neon shop buildings (GLB) stand in gaps kept in the street front
    const slots = (side < 0 ? [70, 330, 610, 880, 1180] : [210, 520, 1000]).map((c) => [c - 4, c + 4])
    for (const [a] of slots) b.prop('shop', a + 4, side * (setback + 3.4), side < 0 ? -Math.PI / 2 : Math.PI / 2)
    let s = from
    while (s < to) {
      let w = 10 + b.rand() * 16
      const slot = slots.find(([a, c]) => s < c && s + w > a)
      if (slot) {
        w = slot[0] - s
        if (w < 5) {
          s = slot[1] + 1
          continue
        }
      }
      const mid = 1 - Math.abs((s - 500) / 900)
      const h = 9 + b.rand() * 18 + Math.max(0, mid) * 26 * b.rand()
      if (!(side < 0 && s > -40 && s < 10)) building(b, art, s, w, side, setback + b.rand() * 3, 14 + b.rand() * 12, h, -0.1)
      // A second, taller row behind
      if (b.rand() < 0.6) building(b, art, s + 2, w * 0.8, side, setback + 30 + b.rand() * 10, 16, h + 10 + b.rand() * 30, -0.1)
      if (b.rand() < 0.55) verticalSign(b, art, s + w * 0.3, side * (setback - 0.9), 7 + b.rand() * 5)
      if (b.rand() < 0.35) {
        const k = Math.floor(b.rand() * art.banner.length)
        b.card('sign', s + w / 2, side * (setback - 0.2), 4.6, 6.4, 1.6, '#ffffff', art.banner[k], side < 0 ? LEFT : RIGHT)
      }
      s += w + 1 + b.rand() * 3
      if (slot) s = slot[1] + 1
    }
  }
  // Neon sign towers on the right pavement and wooden poles along the left
  for (const s of [150, 470, 800, 1140]) b.prop('holo', s, 29.4, Math.PI / 2)
  for (const s of [40, 260, 470, 690, 940, 1210]) b.prop('pole', s, -15.2, -Math.PI / 2)
  // The foundry the district is named after, smoking behind the blocks
  b.prop('factory', 760, -300, -Math.PI / 2 + 0.3, 1.2)
  // Holographic billboards over the rooftops
  const holos: [number, number, number, number][] = [
    [120, -34, 30, 0],
    [420, 48, 34, 1],
    [760, -40, 38, 2],
    [1100, 52, 30, 4],
    [1320, -30, 26, 1],
  ]
  holos.push([wheel.s - 40, -46, 34, 5])
  for (const [s, x, up, k] of holos) {
    b.card('holo', s, x, up, 20, 11.25, '#ffffff', art.holo[k])
    b.box('solid', s + 0.4, x, 0, 0.8, up - 5.6, 0.8, '#1b1e25')
  }
  // Night market stalls along the left pavement
  let stall = 0
  for (let s = 24; s < 1380; s += 9 + b.rand() * 7) {
    if (stall++ % 9 === 4) {
      // A proper yatai (GLB) every few stalls, still under the bulb string
      b.prop('yatai', s, -12.4, -Math.PI / 2)
      for (let i = 0; i < 5; i++) b.card('glow', s + 2 + i * 1.3, -10.1, 2.9 - Math.sin((i / 4) * Math.PI) * 0.35, 0.12, 0.12, pick(b, neon))
      continue
    }
    const tarp = dim(pick(b, ['#c0283c', '#2860c0', '#2fa050', '#c09028', '#8c38c0', '#28a0a0']), 0.42)
    b.box('solid', s, -12.6, 0, 2.2, 0.9, 3, pick(b, ['#2a2124', '#232831', '#30291f']))
    b.quad('solid', s, b.p(s - 1.9, -10.3, 2.7), b.p(s + 1.9, -10.3, 2.7), b.p(s + 1.9, -14.6, 2.3), b.p(s - 1.9, -14.6, 2.3), tarp)
    for (let i = 0; i < 4; i++) b.box('solid', s - 1 + i * 0.6, -12.4, 0.9, 0.5, 0.25 + b.rand() * 0.3, 0.45, dim(pick(b, neon), 0.5))
    const bulb = pick(b, ['#ffd08a', '#ffb070', '#bfefff'])
    b.box('glow', s, -11.4, 2.2, 0.25, 0.25, 0.25, bulb)
    b.card('halo', s, -11.4, 2.1, 3.4, 2.4, dim(bulb, 0.8))
    b.flat('halo', s, -12, 0.05, 6, 6, dim(bulb, 0.35))
    // String of small bulbs to the next stall
    for (let i = 0; i < 5; i++) b.card('glow', s + 2 + i * 1.3, -10.1, 2.9 - Math.sin((i / 4) * Math.PI) * 0.35, 0.12, 0.12, pick(b, neon))
    if (b.rand() < 0.2) verticalSign(b, art, s + 1, -10.4, 4.4)
  }
}

function elevated(b: Builder, art: SignSet) {
  const [a, c] = marks.elevated
  const l = -12.8,
    r = 29.8,
    low = 12,
    top = 13.6
  b.strip('solid', a, c, l, low, r, low, '#121419', 8)
  b.strip('solid', a, c, l, top + 1.1, r, top + 1.1, '#15171c', 8)
  for (const x of [l, r]) {
    b.wall('solid', a, c, x, low, top + 1.1, '#262a32', 8)
    for (let s = a; s < c; s += 6) b.card('glow', s, x - Math.sign(x) * 0.05, top + 0.6, 0.22, 0.22, '#ffb347')
  }
  // Deck ends, so the deck reads as a slab from far away
  for (const s of [a, c]) b.quad('solid', s, b.p(s, l, low), b.p(s, r, low), b.p(s, r, top + 1.1), b.p(s, l, top + 1.1), '#22252c')
  let n = 0
  for (let s = a + 10; s < c; s += 36, n++) {
    for (const [x, w] of [
      [-11.6, 1.6],
      [road.median, 2],
      [28.6, 1.6],
    ] as const)
      b.box('solid', s, x, 0, w, low, w, '#2c3038')
    b.box('solid', s, (l + r) / 2, low - 1.5, r - l, 1.5, 2.2, '#24272e')
    if (n % 2 === 0) verticalSign(b, art, s - 1.3, road.median, 6.5)
    if (n % 5 === 2) b.card('sign', s - 1.2, -2, low - 0.75, 7.6, 1.9, '#ffffff', art.banner[n % art.banner.length])
  }
  // Fluorescent tubes under the deck light the lanes below
  for (let s = a + 28; s < c; s += 18)
    for (const x of [-3.6, 3.6, 13.8, 21]) {
      b.box('glow', s, x, low - 0.3, 0.7, 0.1, 2.4, '#cfe9ff')
      b.flat('halo', s, x, 0.05, 11, 13, '#3a4a5c')
    }
}

function guide(b: Builder, art: SignSet) {
  guideSigns.forEach(({ at }, i) => {
    gantry(b, at)
    b.card('sign', at - 0.4, -2.2, 5.6, 7.4, 2.9, '#ffffff', art.distance[i])
    for (const x of [-4.6, 0.2]) {
      b.box('glow', at - 0.8, x, 7.3, 0.6, 0.12, 0.3, '#f4f7ff')
      b.card('halo', at - 0.9, x, 6.9, 2.4, 1.2, '#30363c')
    }
  })
  // Speed limit signs the gang never reads
  for (let s = 1700; s < L; s += 1450) {
    if (inside(s, marks.tunnel) || inside(s, marks.bridge)) continue
    b.box('solid', s, road.left - 0.5, 0, 0.12, 2.4, 0.12, '#7a808a')
    b.card('sign', s - 0.1, road.left - 0.5, 2.9, 1.1, 1.1, '#ffffff', art.speed)
  }
}

/** DAK gates: an AR wire arch over our four lanes with a big "+42s". Gone with the signal. */
function checkpoints(b: Builder, art: SignSet) {
  checkpoints_.forEach(({ s }, i) => {
    const l = -8.4,
      r = 7.6,
      top = 7.6
    for (const [x0, x1, u0, u1] of [
      [l, l + 0.12, 0, top],
      [r - 0.12, r, 0, top],
      [l, r, top - 0.12, top],
      [l + 0.8, l + 0.9, 0, top - 0.8],
      [r - 0.9, r - 0.8, 0, top - 0.8],
      [l + 0.8, r - 0.8, top - 0.9, top - 0.8],
    ] as const)
      b.quad('ar', s, b.p(s, x0, u0), b.p(s, x1, u0), b.p(s, x1, u1), b.p(s, x0, u1), '#2fe8ff')
    // Chevrons along the posts
    for (let k = 0; k < 6; k++)
      for (const x of [l + 0.45, r - 0.45]) b.card('ar', s - 0.05, x, 0.8 + k * 1.1, 0.5, 0.18, k % 2 ? '#ff2bd6' : '#2fe8ff')
    b.card('arSign', s - 0.1, -0.4, 5.1, 7.6, 2.2, '#ffffff', art.checkpoint[i])
    b.flat('ar', s, -0.4, 0.06, 16, 1.2, '#1a6a80')
    // Chequered line across our lanes
    for (let k = 0; k < 12; k++)
      for (let j = 0; j < 2; j++) b.flat('paint', s + 0.6 * (j ? 1 : -1), -6.6 + k * 1.2, 0.025, 1.2, 1.2, (k + j) % 2 ? '#e8e8e8' : '#141414')
  })
}

/** Roadblock gantries (検問) over all our lanes; core puts the barricade boards under them */
function roadblocks(b: Builder, art: SignSet) {
  events
    .filter((e) => e.kind === 'roadblock')
    .forEach(({ end: s }, i) => {
      const l = road.left - 1,
        r = road.median
      for (const x of [l, r]) {
        b.box('solid', s, x, 0, 0.7, 8.6, 0.7, '#3a3e46')
        b.box('glow', s - 0.36, x, 2, 0.5, 0.25, 0.05, '#ffcc00')
      }
      b.box('solid', s, (l + r) / 2, 7.8, r - l + 0.7, 1.2, 1.2, '#3a3e46')
      b.card('sign', s - 0.65, (l + r) / 2, 6.5, 9.6, 2.4, '#ffffff', art.roadblock[i])
      for (let k = 0; k < 8; k++) {
        const x = l + 1.2 + (k * (r - l - 2.4)) / 7
        b.box(k % 2 ? 'blink' : 'glow', s - 0.7, x, 8.9, 0.5, 0.35, 0.35, k % 2 ? '#ff2020' : '#2050ff')
      }
      for (const x of [-5.4, -1.8, 1.8, 5.4]) {
        b.box('glow', s - 0.4, x, 7.6, 1.2, 0.15, 0.8, '#f4fbff')
        b.flat('halo', s - 6, x, 0.06, 7, 16, '#4a5868')
      }
      b.card('halo', s - 0.8, (l + r) / 2, 6.5, 22, 7, '#3a1010')
    })
}

/** Searchlight towers on the left verge; the beams themselves are drawn by core */
function searchlights(b: Builder) {
  const { x, up } = searchlightTower
  for (const s of searchlightTowers()) {
    const g = groundAt(s, x, b.y(s)) - b.y(s)
    for (const [ds, dx] of [
      [-1.4, -1.4],
      [1.4, -1.4],
      [1.4, 1.4],
      [-1.4, 1.4],
    ])
      b.rod('solid', s, b.p(s + ds, x + dx, g - 0.3), b.p(s + ds * 0.5, x + dx * 0.5, up - 1.4), 0.12, '#4a515c', 3)
    b.box('solid', s, x, up - 1.6, 2.4, 0.3, 2.4, '#2c3038')
    b.box('solid', s, x, up - 1.3, 1.4, 1.4, 1.6, '#3a3f48')
    b.box('glow', s, x + 0.72, up - 0.6, 0.06, 1.0, 1.0, '#f2f8ff')
    b.card('halo', s, x + 1, up - 0.6, 4, 4, '#3c4656')
    beacon(b, s, b.p(s, x, up + 0.6), 0.6)
  }
}

function pylons(b: Builder, from: number, to: number, x: number) {
  const towers: { s: number; arms: XYZ[] }[] = []
  for (let s = from; s < to; s += 340) {
    const ground = groundAt(s, x, b.y(s)) - 0.5
    const yaw = b.yaw(s)
    const [cx, , cz] = b.p(s, x, 0)
    const at = (dx: number, dz: number, y: number): XYZ => [cx + Math.cos(yaw) * dx + Math.sin(yaw) * dz, y, cz - Math.sin(yaw) * dx + Math.cos(yaw) * dz]
    const top = ground + 46
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      b.rod('solid', s, at(dx * 4.2, dz * 4.2, ground), at(dx * 1.1, dz * 1.1, top), 0.22, '#3a4150', 3)
    const arms: XYZ[] = []
    for (const [y, w] of [
      [32, 8],
      [38, 7],
      [44, 6],
    ]) {
      b.rod('solid', s, at(-w, 0, ground + y), at(w, 0, ground + y), 0.2, '#3a4150', 3)
      arms.push(at(-w, 0, ground + y - 1.2), at(w, 0, ground + y - 1.2))
    }
    beacon(b, s, at(0, 0, top + 0.8), 1.4)
    const prev = towers[towers.length - 1]
    if (prev)
      prev.arms.forEach((a, k) => {
        const c = arms[k]
        let last = a
        for (let i = 1; i <= 6; i++) {
          const t = i / 6
          const p: XYZ = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 7 * Math.sin(Math.PI * t), a[2] + (c[2] - a[2]) * t]
          b.rod('solid', s - 170, last, p, 0.08, '#4a5466', 3)
          last = p
        }
      })
    towers.push({ s, arms })
  }
}

function ships(b: Builder, from: number, to: number) {
  for (let s = from; s < to; s += 280 + b.rand() * 260) {
    if (inside(s, [marks.float[0] - 100, marks.float[1] + 100])) continue
    const x = 200 + b.rand() * 260
    if (s > 8800) continue
    const len = 30 + b.rand() * 60
    b.boxAt('solid', s, x, SEA - 1.2, 9, 4.5, len, '#0d1016')
    if (b.rand() < 0.45) {
      // Squid boat: a row of bright lamps over the deck
      for (let i = 0; i < 9; i++) {
        const p = b.pa(s - len / 2 + 4 + (i * (len - 8)) / 8, x, SEA + 7)
        b.at('glow', s).card(p[0], p[1], p[2], 0.9, 0.9, b.yaw(s), undefined, '#f4ffe8')
        b.at('halo', s).card(p[0], p[1], p[2], 9, 9, b.yaw(s), undefined, '#24301c')
      }
    } else {
      b.boxAt('solid', s - len * 0.3, x, SEA + 3.3, 7, 6, 9, '#1a1e26')
      b.boxAt('glow', s - len * 0.3 - 4.6, x, SEA + 6, 6, 0.5, 0.05, '#ffe2a8')
      const mast = b.pa(s, x, SEA + 16)
      b.at('glow', s).card(mast[0], mast[1], mast[2], 0.7, 0.7, b.yaw(s), undefined, '#ffffff')
      for (const [dx, col] of [
        [-4.6, '#ff3030'],
        [4.6, '#30ff70'],
      ] as const) {
        const p = b.pa(s, x + dx, SEA + 5)
        b.at('glow', s).card(p[0], p[1], p[2], 0.6, 0.6, b.yaw(s), undefined, col)
      }
      b.card('halo', s, x, SEA + 6 - b.y(s), 30, 10, '#1c2230')
    }
  }
}

/** Hillside billboard facing the driver, lit from below */
function billboard(b: Builder, art: SignSet, s: number, x: number, k: number) {
  const g = groundAt(s, x, b.y(s)) - b.y(s)
  const up = g + 9
  for (const dx of [-5, 5]) b.box('solid', s + 0.6, x + dx, g - 0.5, 0.5, 9.5, 0.5, '#2a2e36')
  b.box('solid', s + 0.35, x, up - 0.2, 15, 8.8, 0.3, '#14161c')
  if (k % 2) b.card('holo', s, x, up + 4.2, 14, 7.9, '#ffffff', art.holo[k % art.holo.length])
  else b.card('sign', s, x, up + 4.2, 14, 3.5, '#ffffff', art.banner[k % art.banner.length])
  for (const dx of [-4, 0, 4]) b.box('glow', s - 0.8, x + dx, up - 0.4, 0.8, 0.3, 0.4, '#fff1d6')
  b.card('halo', s - 0.2, x, up + 3.4, 22, 12, '#2a2a24')
}

function midnight(b: Builder, art: SignSet) {
  pylons(b, 1560, 5350, -78)
  ships(b, 1500, 9000)
  let k = 0
  for (const s of [1900, 2700, 3350, 4550, 5100, 8650, 9550, 10250]) billboard(b, art, s, s > 8000 ? -32 : -26, k++)
  b.prop('billboard', 2150, -34, Math.PI + 0.35)
  b.prop('billboard-b', 4380, -30, Math.PI + 0.35)
  b.prop('billboard-b', 9150, -36, Math.PI + 0.3)
  // Farmhouses and shrines up on the hill
  for (let s = 1600; s < 5300; s += 180 + b.rand() * 260) {
    if (inside(s, [marks.tunnel[0] - 120, marks.tunnel[1] + 120])) continue
    const x = -40 - b.rand() * 110
    const g = groundAt(s, x, b.y(s))
    b.boxAt('solid', s, x, g - 0.5, 9, 5, 7, '#14161c')
    b.boxAt('glow', s - 3.6, x + 1, g + 1.2, 2.4, 1.1, 0.05, dim(pick(b, ['#ffcf8a', '#ffe0b0', '#ffb070']), 0.8))
    b.card('halo', s - 3.8, x + 1, g + 1.8 - b.y(s), 7, 4, '#2a2014')
  }
}

function tunnel(b: Builder, art: SignSet) {
  const [a, c] = marks.tunnel
  const top = 7.2
  const tubes = [
    [-10.4, 7.9],
    [9.5, 27.2],
  ] as const
  for (const [l, r] of tubes) {
    b.wall('solid', a, c, l, 0, top, '#3c414a', 8)
    b.wall('solid', a, c, r, r < 9 ? 0.9 : 0, top, '#3c414a', 8)
    b.strip('solid', a, c, l, top, r, top, '#202329', 8)
  }
  b.wall('solid', a, c, -10.38, 0.9, 3.4, '#474c56', 8)
  b.wall('solid', a, c, 7.88, 0.9, 3.4, '#474c56', 8)
  // Sodium lamps on both walls of our tube, and dimmer ones in the other
  for (let s = a + 2; s < c; s += 4) {
    for (const x of [-10.3, 7.8]) {
      b.box('glow', s, x, 5.5, 0.15, 0.2, 1.7, '#ffa43a')
      b.card('halo', s, x, 5.5, 2.6, 1.6, '#55300c', undefined, x < 0 ? LEFT : RIGHT)
    }
    if (Math.round((s - a) / 4) % 3 === 0) b.flat('halo', s, -1.2, 0.05, 20, 14, '#3a2208')
    if (Math.round((s - a) / 4) % 2 === 0) b.box('glow', s, 27.1, 5.5, 0.15, 0.2, 1.7, '#ffa43a')
  }
  for (let s = a + 50; s < c; s += 50) {
    b.box('glow', s, -10.3, 1.4, 0.1, 0.5, 1.1, '#32ff7a')
    b.box('solid', s + 20, -1.8, top - 1.6, 1.6, 1.4, 3.4, '#2b2f36')
  }
  // Portals cut into the hill, and the hill over the tubes
  const face = '#474c56'
  for (const s of [a, c]) {
    const quad = (x0: number, x1: number, u0: number, u1: number) => b.quad('solid', s, b.p(s, x0, u0), b.p(s, x1, u0), b.p(s, x1, u1), b.p(s, x0, u1), face)
    quad(-20, -10.4, 0, 12)
    quad(27.2, 36, 0, 12)
    quad(7.9, 9.5, 0.9, top)
    quad(-10.4, 27.2, top, 12)
    b.box('glow', s - 0.1, (-10.4 + 7.9) / 2, top + 0.1, 18.3, 0.12, 0.1, '#ffa43a')
  }
  b.card('sign', a - 0.2, -1.2, 9.4, 7.2, 1.8, '#ffffff', art.tunnel)
  b.strip('solid', a - 4, c + 4, -24, 12, 42, 12, '#07090c', 25)
  // The lighthouse on the headland, beyond the tunnel
  const s = (a + c) / 2 + 60,
    x = 72
  b.prop('lighthouse', s, x, Math.PI / 2)
  const g = groundAt(s, x, b.y(s))
  b.card('halo', s, x, g + 21 - b.y(s), 16, 16, '#4a3a18')
}

function gate(b: Builder, art: SignSet) {
  const wallX = 150,
    from = 5500,
    to = 6950,
    H = 26
  const gs = marks.gate
  for (let s = from; s < to; s += 20) {
    if (Math.abs(s + 10 - gs) < 32) continue
    b.box('solid', s + 10, wallX + 4, -0.1, 8, H, 20, '#262931')
    for (let k = 0; k < 20; k += 5) b.box('solid', s + k + 1.5, wallX + 0.8, H - 0.1, 1.6, 2.2, 2.6, '#2c3039')
    b.card('glow', s + 10, wallX - 0.05, 17.4, 20, 0.35, '#ffcf6a', undefined, RIGHT)
    b.card('glow', s + 10, wallX - 0.05, H - 0.3, 18, 0.2, '#3ff6ff', undefined, RIGHT)
  }
  for (let s = from; s < to; s += 40) {
    if (Math.abs(s - gs) < 40) continue
    b.box('solid', s, wallX - 1, -0.1, 2.2, H + 2, 3, '#30343e')
    b.card('halo', s, wallX - 2.6, 8, 6, 20, '#22324a', undefined, RIGHT)
    b.card('glow', s, wallX - 2.2, H + 1.6, 0.5, 0.5, '#ffe7a0', undefined, RIGHT)
  }
  // Towers along the wall
  for (let s = from + 100; s < to; s += 200) {
    if (Math.abs(s - gs) < 80) continue
    b.box('solid', s, wallX + 4, -0.1, 16, 46, 16, '#2a2d36')
    facade(b, art, s - 7, s + 7, wallX - 4.06, 30, 44, true)
    b.box('glow', s, wallX + 4, 45.4, 16.4, 0.5, 16.4, '#d8ecff')
    b.box('glow', s - 8.2, wallX + 4, 40, 3, 1.2, 0.3, '#eef6ff')
    b.flat('halo', s - 20, wallX - 30, 0.08, 40, 50, '#1c2838')
    beacon(b, s, b.p(s, wallX + 4, 48.5), 1.4)
  }
  // The main gate (GLB, 90 m wide): armoured towers and a glowing doorway; the crest floats above it
  b.prop('gate', gs, wallX + 4, Math.PI / 2, 1.5, 0)
  for (const ds of [-24, 24]) beacon(b, gs + ds, b.p(gs + ds, wallX - 2, 66), 1.6)
  b.card('halo', gs, wallX - 14, 16, 70, 40, '#0c2a36', undefined, RIGHT)
  b.card('sign', gs, wallX - 11.5, 46, 13, 13, '#ffffff', art.crest, RIGHT)
  b.card('halo', gs, wallX - 11.7, 46, 26, 26, '#3a2a08', undefined, RIGHT)
  b.card('holo', gs - 60, wallX - 6, 34, 22, 12.4, '#ffffff', art.holo[3])
  // Branch road to the gate with the checkpoint (検問) lights
  const bw = 12
  b.quad('solid', gs, b.p(gs - bw, road.right, 0.01), b.p(gs - bw, wallX, -0.05), b.p(gs + bw, wallX, -0.05), b.p(gs + bw, road.right, 0.01), '#1b1e25')
  b.quad('paint', gs, b.p(gs - 0.15, road.right, 0.03), b.p(gs - 0.15, wallX, -0.03), b.p(gs + 0.15, wallX, -0.03), b.p(gs + 0.15, road.right, 0.03), '#c9b25a')
  // The checkpoint booths (GLB) across the branch road
  b.prop('toll', gs, 112, Math.PI / 2, 1, 0)
  for (const x of [106, 118]) b.flat('halo', gs, x, 0.05, 16, 26, '#3a4656')
  for (const [ds, x] of [
    [-16, 92],
    [16, 92],
    [-16, 132],
    [16, 132],
  ]) {
    b.box('solid', gs + ds, x, 0, 0.5, 18, 0.5, '#4a4f59')
    b.box('glow', gs + ds, x, 17.6, 3, 0.8, 1.2, '#f2f8ff')
    b.card('halo', gs + ds, x, 17.6, 10, 6, '#4a5260')
    b.flat('halo', gs + ds, x, 0.06, 34, 34, '#2c3644')
  }
  // Spires of the principality behind the wall
  for (let i = 0; i < 11; i++) {
    const s = 5600 + i * 125 + b.rand() * 60,
      x = 210 + b.rand() * 200,
      w = 14 + b.rand() * 14,
      h = 60 + b.rand() * 90
    b.box('solid', s, x + w / 2, -0.1, w, h, w, '#1a1c25')
    facade(b, art, s - w / 2, s + w / 2, x - 0.06, 20, h - 2, b.rand() < 0.5)
    b.box('glow', s, x + w / 2, h - 0.2, w + 0.4, 0.4, w + 0.4, pick(b, ['#ffcf6a', '#3ff6ff', '#ff7ae0']))
    beacon(b, s, b.p(s, x + w / 2, h + 3), 1.6)
  }
  // Scattered lights on the lowland to the left
  for (let s = 5450; s < 6950; s += 120 + b.rand() * 160) {
    const x = -50 - b.rand() * 140
    const g = groundAt(s, x, b.y(s))
    b.boxAt('solid', s, x, g - 0.3, 10, 4, 8, '#13151a')
    b.boxAt('glow', s - 4.1, x, g + 1.2, 3, 1.2, 0.05, '#ffd99a')
  }
}

function bridge(b: Builder) {
  const [a, c] = marks.bridge
  const l = -10.8,
    r = 27.8
  b.wall('solid', a, c, l, -2.8, 0, '#2c3038', 8)
  b.wall('solid', a, c, r, -2.8, 0, '#2c3038', 8)
  b.strip('solid', a, c, l, -2.8, r, -2.8, '#16181d', 8)
  b.wall('glow', a, c, l - 0.03, -0.7, -0.5, '#2f7dff', 8)
  b.wall('glow', a, c, r + 0.03, -0.7, -0.5, '#2f7dff', 8)
  for (let s = a + 50; s < c; s += 100) {
    if (Math.abs(s - marks.pylon) < 40) continue
    const top = b.y(s) - 2.8
    for (const x of [-2, 19]) b.boxAt('solid', s, x, SEA - 1, 3, top - SEA + 1, 4, '#262a31')
    b.boxAt('solid', s, 8.5, top - 1.6, 26, 1.6, 4.4, '#2a2e35')
  }
  // Cable-stayed tower in the middle of the span
  const ps = marks.pylon,
    deck = b.y(ps),
    head = deck + 74
  for (const x of [-14, 31]) {
    b.boxAt('solid', ps, x, SEA - 1, 3.4, head - SEA + 1, 4.6, '#3a404b')
    b.card('halo', ps - 3, x, 40, 7, 70, '#1e3046')
    beacon(b, ps, b.pa(ps, x, head + 1.4), 1.8)
  }
  b.boxAt('solid', ps, 8.5, deck - 5, 45, 2.2, 4, '#3a404b')
  b.boxAt('solid', ps, 8.5, deck + 58, 45, 2.4, 4, '#3a404b')
  for (const x of [-14, 31]) {
    const edge = x < 0 ? l + 0.4 : r - 0.4
    for (let i = 0; i < 12; i++)
      for (const dir of [-1, 1]) {
        const s = ps + dir * (26 + i * 22)
        b.rod('glow', ps + dir * 100, b.pa(ps, x, head - 4 - i * 2.4), b.p(s, edge, 1.2), 0.07, '#6f9bc4', 3)
      }
  }
}

function temple(b: Builder, art: SignSet) {
  const [a, c] = marks.float
  // The megafloat (GLB, 300 m along the road and 267 m across), its near side 300 m offshore
  const ts = (a + c) / 2 + 40,
    near = 300
  b.prop('float', ts, near + 134, Math.PI / 2, 1, SEA - 24)
  b.card('halo', ts, near - 4, 40 - b.y(ts), 300, 80, '#0a2a30', undefined, RIGHT)
  b.card('halo', ts + 20, near + 120, 120 - b.y(ts), 120, 120, '#3a1a10', undefined, RIGHT)
  // Neon torii on the water in front of it, and its name
  const gx = near - 20,
    deck = SEA
  for (const ds of [-16, 16]) b.boxAt('glow', ts + ds, gx, deck, 2.2, 34, 2.2, '#ff4a2a')
  b.boxAt('glow', ts, gx, deck + 34, 3, 1.8, 46, '#ff4a2a')
  b.boxAt('glow', ts, gx, deck + 27, 2.2, 1.4, 38, '#ff4a2a')
  b.card('halo', ts, gx - 2, deck + 18 - b.y(ts), 60, 50, '#4a1408', undefined, RIGHT)
  b.card('sign', ts - 110, near - 2, SEA + 40 - b.y(ts - 110), 40, 10, '#ffffff', art.temple, RIGHT)
  // Buoys between the road and the float
  for (let s = a; s < c; s += 160) {
    const p = b.pa(s, 160, SEA + 1.4)
    b.at('blink', s).card(p[0], p[1], p[2], 0.8, 0.8, b.yaw(s), undefined, s % 320 ? '#30ff60' : '#ff3030')
  }
  // Palms on the shore before the bridge
  const palms = ['palm', 'palm-curved', 'palm-young'] as const
  for (let i = 0; i < 7; i++) {
    const s = 7030 + i * 48 + b.rand() * 16
    b.prop(palms[i % 3], s, 31 + b.rand() * 6, b.rand() * 6.28, 0.9 + b.rand() * 0.25)
  }
}

function base(b: Builder, art: SignSet) {
  b.prop('radar', 9560, 118, Math.PI / 2, 1.2)
  for (const [s, x, turn] of [
    [9130, 52, 0.2],
    [9142, 58, 0.15],
    [9990, 50, Math.PI - 0.2],
  ])
    b.prop('apc', s, x, turn)
  const [a, c] = marks.base
  const fx = 31.6
  for (let s = a; s < c; s += 5) {
    b.rod('solid', s, b.p(s, fx, -0.1), b.p(s, fx, 3), 0.06, '#59606b', 3)
    b.rod('solid', s, b.p(s, fx, 3), b.p(s, fx - 0.6, 3.6), 0.04, '#59606b', 3)
  }
  for (let s = a; s < c; s += 20)
    for (const up of [0.9, 1.9, 2.9, 3.5]) b.rod('solid', s, b.p(s, up > 3 ? fx - 0.45 : fx, up), b.p(Math.min(s + 20, c), up > 3 ? fx - 0.45 : fx, up), 0.025, '#6b737f', 3)
  for (let s = a + 40; s < c; s += 110) b.card('sign', s, fx - 0.1, 1.7, 1.8, 0.9, '#ffffff', art.warning, RIGHT)
  // Watch towers (searchlights are animated in CourseScene)
  for (const s of baseTowers) {
    for (const [ds, dx] of [
      [-1.8, -1.8],
      [1.8, -1.8],
      [1.8, 1.8],
      [-1.8, 1.8],
    ])
      b.rod('solid', s, b.p(s + ds, 36 + dx, 0), b.p(s + ds * 0.6, 36 + dx * 0.6, 12), 0.15, '#4a515c', 3)
    b.box('solid', s, 36, 12, 4.2, 3, 4.2, '#2c3038')
    b.box('glow', s - 2.12, 36, 13, 3.4, 1, 0.04, '#9fd7ff')
    b.box('solid', s, 36, 15, 5, 0.4, 5, '#1d2026')
  }
  // Hangars, control tower, radar mast, fuel tanks and yard lights
  for (let s = a + 120; s < c - 60; s += 230) {
    const x = 110 + b.rand() * 40
    b.box('solid', s, x, -0.1, 50, 16, 40, '#262a30')
    b.quad('solid', s, b.p(s - 20, x - 25, 15.9), b.p(s + 20, x - 25, 15.9), b.p(s + 20, x, 22), b.p(s - 20, x, 22), '#2f343c')
    b.quad('solid', s, b.p(s - 20, x + 25, 15.9), b.p(s + 20, x + 25, 15.9), b.p(s + 20, x, 22), b.p(s - 20, x, 22), '#2a2e35')
    b.quad('glow', s, b.p(s - 14, x - 25.06, 0), b.p(s + 14, x - 25.06, 0), b.p(s + 14, x - 25.06, 3.2), b.p(s - 14, x - 25.06, 3.2), '#8a6a3a')
    b.flat('halo', s, x - 34, 0.05, 30, 40, '#3a2a12')
    for (let k = 0; k < 3; k++) b.box('solid', s - 10 + k * 9, x - 40, 0, 3, 2.6, 6.5, '#2c3326')
  }
  const ct = 9700
  b.box('solid', ct, 125, -0.1, 10, 30, 10, '#2d3139')
  b.box('glow', ct, 125, 30, 12, 5, 12, '#7fd4ff')
  b.box('solid', ct, 125, 35, 13, 0.8, 13, '#1d2026')
  beacon(b, ct, b.p(ct, 125, 38), 1.4)
  const rs = radar.s
  for (const [ds, dx] of [
    [-2.5, -2.5],
    [2.5, -2.5],
    [2.5, 2.5],
    [-2.5, 2.5],
  ])
    b.rod('solid', rs, b.p(rs + ds, radar.x + dx, 0), b.p(rs + ds * 0.4, radar.x + dx * 0.4, radar.up), 0.25, '#4a515c', 3)
  for (const [ds, dx] of [
    [-9, 0],
    [9, 0],
  ])
    b.at('solid', ct + ds).rod(b.p(ct + 120 + ds, 170 + dx, -0.1), b.p(ct + 120 + ds, 170 + dx, 10), 8, '#3a3f47', 12)
  for (let s = a + 60; s < c; s += 200) {
    const x = 62
    b.box('solid', s, x, 0, 0.6, 26, 0.6, '#4a4f59')
    b.box('glow', s, x, 25.6, 4, 0.8, 1.4, '#ffb050')
    b.card('halo', s, x, 25.8, 12, 7, '#4a2c0c')
    b.flat('halo', s, x, 0.06, 60, 60, '#2e1e0a')
  }
}
export const baseTowers = [9050, 9430, 9810, 10190]
export const radar = { s: 9320, x: 90, up: 24 }

const containerColors = ['#8c2b22', '#2b5c8c', '#2e7a46', '#c07a24', '#6a6f78', '#8a8f2a', '#5a2a7a', '#9a9a92', '#1f3f6a', '#a0461e']
function containers(b: Builder, from: number, to: number, x0: number, x1: number) {
  for (let s = from; s < to; s += 14) {
    if ((Math.floor((s - from) / 14) + 1) % 7 === 0) continue
    for (let x = x0; x < x1; x += 2.9) {
      if (Math.floor((x - x0) / 2.9) % 6 === 5) continue
      const n = Math.floor(b.rand() * 5.2)
      if (!n) continue
      b.box('solid', s + 6.5, x, -0.1, 2.5, n * 2.6, 12.2, dim(pick(b, containerColors), 0.42))
    }
  }
}

function port(b: Builder, art: SignSet) {
  const a = 10550,
    end = S1
  containers(b, a, L + 440, -78, -16)
  containers(b, a + 30, L + 440, 33, 46)
  // Ship-to-shore cranes on the quay (GLB, booms over the water) and gantries over the yard and the road
  for (const s of [10800, 11080, 11360, 11900, 12180]) {
    b.prop('crane', s, 70, 0)
    beacon(b, s, b.p(s, 100.5, 33), 1.3)
    beacon(b, s, b.p(s, 64, 45.5), 1.3)
    for (const x of [80, 94]) {
      b.box('glow', s, x, 30.6, 1.2, 0.3, 1.2, '#fff2d8')
      b.card('halo', s, x, 29.5, 8, 6, '#3c3626')
    }
  }
  b.prop('crane-b', 11620, 0, 0)
  for (const x of [-4, 6, 16]) b.flat('halo', 11620, x, 0.06, 14, 18, '#3a2a12')
  beacon(b, 11620, b.p(11620, -14, 45.5), 1.3)
  b.prop('crane-b', 11180, -47, 0)
  // Container ships alongside (GLB, 200 m)
  for (const s of [10950, 11780]) {
    b.prop('ship', s, 106, Math.PI / 2, 1, SEA - 4.6)
    beacon(b, s, b.pa(s + 92, 106, SEA + 38), 1.2)
    b.card('halo', s, 92, SEA + 14 - b.y(s), 200, 26, '#16202c', undefined, RIGHT)
  }
  // A lighthouse on the breakwater by the goal, and palms in front of the ferry terminal
  b.prop('lighthouse', L + 150, 150, Math.PI / 2, 1.1, SEA)
  const palms = ['palm', 'palm-curved', 'palm-young'] as const
  for (let i = 0; i < 6; i++) b.prop(palms[i % 3], L - 140 + i * 22, -14.5 - (i % 2) * 2.5, i * 1.9, 0.95)
  // High-mast yard lights
  for (let s = a + 80; s < end; s += 160)
    for (const x of [-12.8, 29]) {
      b.box('solid', s, x, 0, 0.8, 32, 0.8, '#4a4f59')
      b.box('glow', s, x, 31.6, 5, 1, 2.6, '#fff1d6')
      b.card('halo', s, x, 31.6, 16, 9, '#3c3a30')
      b.flat('halo', s, x, 0.06, 64, 64, '#262418')
    }
  b.card('sign', a + 180, road.left - 1.5, 4.2, 9, 2.25, '#ffffff', art.port)
  b.box('solid', a + 180.3, road.left - 1.5, 0, 0.3, 3.1, 0.3, '#5a606a')
}

function goal(b: Builder, art: SignSet) {
  const s = L,
    l = road.left - 1.4,
    r = road.median + 0.2
  // The port gate: two posts and a beam; the "XYZ" banner hanging under it is AR
  for (const x of [l, r]) {
    b.box('solid', s, x, 0, 1.8, 13, 1.8, '#151219')
    for (const dx of [-0.92, 0.92]) b.box('glow', s - 0.5, x + dx, 0.3, 0.1, 12.4, 0.1, '#ffcc33')
    b.card('halo', s - 1, x, 6, 6, 15, '#4a3810')
  }
  b.box('solid', s, (l + r) / 2, 10.6, r - l + 1.8, 2.4, 1.8, '#151219')
  b.card('arSign', s - 0.95, (l + r) / 2, 7.6, 18, 4.5, '#ffffff', art.goal)
  for (const [x0, x1, u0, u1] of [
    [l + 1.2, r - 1.2, 10.2, 10.35],
    [l + 1.2, r - 1.2, 5.0, 5.15],
  ] as const)
    b.quad('ar', s - 0.95, b.p(s - 0.95, x0, u0), b.p(s - 0.95, x1, u0), b.p(s - 0.95, x1, u1), b.p(s - 0.95, x0, u1), '#ffcc33')
  b.card('halo', s - 1.2, (l + r) / 2, 8.3, 32, 12, '#3a2a08')
  for (let k = 0; k < 24; k++) b.card('blink', s - 0.95, l + (k * (r - l)) / 23, 12.1, 0.35, 0.35, k % 2 ? '#ffcc33' : '#3ff6ff')
  for (let k = 0; k < 14; k++)
    for (let j = 0; j < 3; j++) b.flat('paint', s - 1.2 + j * 1.2, -7.8 + k * 1.2, 0.025, 1.2, 1.2, (k + j) % 2 ? '#f0f0f0' : '#121212')
  // Entrance of the undersea tunnel at the end of the run-out
  const t = L + 480,
    top = 7.4
  const face = '#3e434c'
  const quad = (x0: number, x1: number, u0: number, u1: number, col = face) => b.quad('solid', t, b.p(t, x0, u0), b.p(t, x1, u0), b.p(t, x1, u1), b.p(t, x0, u1), col)
  quad(-40, -10.4, 0, 16)
  quad(27.2, 60, 0, 16)
  quad(7.9, 9.5, 0.9, top)
  quad(-10.4, 27.2, top, 16)
  for (const [l0, r0] of [
    [-10.4, 7.9],
    [9.5, 27.2],
  ]) {
    b.wall('solid', t, t + 60, l0, 0, top, '#2a2e35', 10)
    b.wall('solid', t, t + 60, r0, 0, top, '#2a2e35', 10)
    b.strip('solid', t, t + 60, l0, top, r0, top, '#17191e', 10)
    b.quad('solid', t + 60, b.p(t + 60, l0, 0), b.p(t + 60, r0, 0), b.p(t + 60, r0, top), b.p(t + 60, l0, top), '#05060a')
    for (let k = t + 3; k < t + 58; k += 4) for (const x of [l0 + 0.1, r0 - 0.1]) b.box('glow', k, x, 5.5, 0.12, 0.18, 1.6, '#ffa43a')
  }
  b.card('sign', t - 0.2, -1.2, 10.2, 9.6, 2.1, '#ffffff', art.undersea)
  b.strip('solid', t - 2, t + 70, -60, 16, 60, 16, '#0a0c10', 18)
}

export function buildScenery(b: Builder, art: SignSet) {
  garage(b, art)
  kisara(b, art)
  elevated(b, art)
  guide(b, art)
  checkpoints(b, art)
  roadblocks(b, art)
  searchlights(b)
  midnight(b, art)
  tunnel(b, art)
  gate(b, art)
  bridge(b)
  temple(b, art)
  base(b, art)
  port(b, art)
  goal(b, art)
}

export const moonColor = new Color('#e8eefc')
