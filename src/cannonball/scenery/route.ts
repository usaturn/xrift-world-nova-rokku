// Things along the whole route: guide boards, speed signs, the Ghost Gates, the roadblock gantries and the
// searchlight towers. Placed from course.ts (guideSigns, checkpoints, events), never from fixed s values.
import { checkpoints as checkpoints_, events, guideSigns, length, road, searchlightTower, searchlightTowers } from '../course'
import { Builder, gantry, groundAt, isCovered } from '../road'
import type { SignSet } from '../signArt'
import { beacon } from './kit'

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
  for (let s = 1700; s < length; s += 1450) {
    if (isCovered(s)) continue
    b.box('solid', s, road.left - 0.5, 0, 0.12, 2.4, 0.12, '#7a808a')
    b.card('sign', s - 0.1, road.left - 0.5, 2.9, 1.1, 1.1, '#ffffff', art.speed)
  }
}

/** Ghost Gates: an AR wire arch over our four lanes with a big "+42s". Gone with the signal. */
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
    for (const side of [-1, 1]) {
      const color = side < 0 ? '#36ff8a' : '#ff3148'
      b.flat('ar', s, side * 4, 0.06, 8, 1.2, color)
      b.card('ar', s - 0.2, side * 4, 6.84, 8, 0.38, color)
      for (let k = 0; k < 4; k++) b.flat('ar', s - 12 - k * 9, side * 4, 0.05, 7.5, 1, color)
    }
    // Chequered line across our lanes
    for (let k = 0; k < 12; k++)
      for (let j = 0; j < 2; j++) b.flat('paint', s + 0.6 * (j ? 1 : -1), -6.6 + k * 1.2, 0.025, 1.2, 1.2, (k + j) % 2 ? '#e8e8e8' : '#141414')
  })
}

/** Roadblock gantries (検問) over all our lanes; core puts the barricade boards under them */
function roadblocks(b: Builder, art: SignSet) {
  const blocks = events.filter((e) => e.kind === 'roadblock')
  // One board per roadblock: a missing one would leave its uv undefined and show another sign's picture
  if (import.meta.env?.DEV) console.assert(art.roadblock.length >= blocks.length, `course: ${blocks.length} roadblocks but ${art.roadblock.length} boards`)
  blocks.forEach(({ end: s }, i) => {
    const l = road.left - 1,
      r = road.median
    for (const x of [l, r]) {
      b.box('solid', s, x, 0, 0.7, 8.6, 0.7, '#3a3e46')
      b.box('glow', s - 0.36, x, 2, 0.5, 0.25, 0.05, '#ffcc00')
    }
    b.box('solid', s, (l + r) / 2, 7.8, r - l + 0.7, 1.2, 1.2, '#3a3e46')
    b.card('sign', s - 0.65, (l + r) / 2, 6.5, 9.6, 2.4, '#ffffff', art.roadblock[i % art.roadblock.length])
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

export function build(b: Builder, art: SignSet) {
  guide(b, art)
  checkpoints(b, art)
  roadblocks(b, art)
  searchlights(b)
}
