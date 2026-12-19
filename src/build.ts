import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'
import atlas from './signs.json'

export type Tile = keyof typeof atlas.rects
export type Reel = readonly [Tile, Tile] | readonly [Tile, Tile, Tile]
function corners(tile: Tile) {
  const [x, y, w, h] = atlas.rects[tile]
  const l = (x + 1) / atlas.width,
    r = (x + w - 1) / atlas.width
  const t = 1 - (y + 1) / atlas.height,
    b = 1 - (y + h - 1) / atlas.height
  return [l, b, r, b, r, t, l, t]
}
export type XYZ = [number, number, number]
export const side = Math.PI / 2
// Each sheet is a 3x3 grid. The receiving batch chooses market.webp or rain.webp.
export const panels = {
  bar: 0,
  parts: 1,
  vinyl: 2,
  flyers: 4,
  shutter: 5,
  home: 6,
  blinds: 7,
  steel: 8,
  wood: 0,
  tarp: 1,
  scanner: 2,
  grille: 4,
  asphalt: 5,
  kitchen: 6,
  nylon: 7,
  wall: 8,
}
export type Panel = keyof typeof panels
const white = new Color()
const base = new Color()

// Combine static surfaces by material. Sign and glow cards share a UV convention.
export class Batch {
  private pos: number[] = []
  private rgb: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, color: Color, tile?: Tile | number[]) {
    const i = this.pos.length / 3
    this.pos.push(...a, ...b, ...c, ...d)
    for (let k = 0; k < 4; k++) this.rgb.push(color.r, color.g, color.b)
    this.indices.push(i, i + 1, i + 2)
    if (c !== d) this.indices.push(i, i + 2, i + 3)
    if (tile) this.uv.push(...(typeof tile === 'string' ? corners(tile) : tile))
    else this.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
  }
  card(x: number, y: number, z: number, w: number, h: number, yaw = 0, key?: Tile, col = '#ffffff') {
    const a = (Math.cos(yaw) * w) / 2,
      b = (-Math.sin(yaw) * w) / 2
    this.quad(
      [x - a, y - h / 2, z - b],
      [x + a, y - h / 2, z + b],
      [x + a, y + h / 2, z + b],
      [x - a, y + h / 2, z - b],
      base.set(col),
      key,
    )
  }
  // Shift U by 2 so the foliage shader can distinguish textured leaves
  // from trunks with world-space bark. Only update the last emitted face.
  botany(cell: number, u: number, v: number, r: number, t: number) {
    const x = 2 + (cell % 2) * 0.5 + 0.011,
      y = (1 - Math.floor(cell / 2)) * 0.5 + 0.011
    const a = x + u * 0.478,
      f = y + v * 0.478,
      k = x + r * 0.478,
      j = y + t * 0.478
    this.region(a, f, k, j)
  }
  region(left: number, bottom: number, right: number, top: number) {
    this.uv.splice(this.uv.length - 8, 8, left, bottom, right, bottom, right, top, left, top)
  }
  panel(key: Panel, x: number, y: number, z: number, w: number, h: number, yaw = 0, tint = '#ffffff', flip = false) {
    this.card(x, y, z, w, h, yaw, undefined, tint)
    const cell = panels[key],
      u = cell % 3,
      v = 2 - Math.floor(cell / 3)
    const l = (u + (flip ? 0.968 : 0.032)) / 3,
      r = (u + (flip ? 0.032 : 0.968)) / 3
    const top = (v + 0.968) / 3,
      bottom = (v + 0.032) / 3
    this.region(l, bottom, r, top)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, yaw = 0) {
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw)
    const p = (i: number, j: number, k: number): XYZ => [
      x + (i * w * cs + k * d * sn) / 2,
      y + (j * h) / 2,
      z + (k * d * cs - i * w * sn) / 2,
    ]
    const a = p(-1, -1, 1),
      b = p(1, -1, 1),
      c = p(1, 1, 1),
      e = p(-1, 1, 1)
    const f = p(-1, -1, -1),
      g = p(1, -1, -1),
      j = p(1, 1, -1),
      k = p(-1, 1, -1)
    const shade = (s: number) => base.set(color).multiplyScalar(s)
    this.quad(a, b, c, e, shade(1))
    this.quad(g, f, k, j, shade(0.78))
    this.quad(f, a, e, k, shade(0.84))
    this.quad(b, g, j, c, shade(0.62))
    this.quad(e, c, j, k, shade(1.24))
    this.quad(b, a, f, g, shade(0.36))
  }
  rod(a: XYZ, b: XYZ, r: number, col: string, n = 6, r2 = r, caps = true) {
    const A = new Vector3(...a),
      B = new Vector3(...b)
    const dir = B.clone().sub(A).normalize()
    const u = new Vector3(...(Math.abs(dir.y) > 0.95 ? [0, 0, 1] : [0, 1, 0])).cross(dir).normalize()
    const v = dir.clone().cross(u)
    const edge = (i: number, p: Vector3, radius: number): XYZ =>
      p
        .clone()
        .addScaledVector(u, Math.cos(i) * radius)
        .addScaledVector(v, Math.sin(i) * radius)
        .toArray()
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n,
        q = ((i + 1) * 2 * Math.PI) / n
      const l = edge(t, A, r),
        m = edge(q, A, r),
        h = edge(q, B, r2),
        k = edge(t, B, r2)
      this.quad(l, m, h, k, base.set(col).multiplyScalar(0.73 + 0.26 * Math.cos(t)))
      if (!caps) continue
      this.quad(k, h, b, b, base.set(col))
      this.quad(m, l, a, a, base.multiplyScalar(0.55))
    }
  }
  contact(x: number, z: number, w: number, d: number) {
    this.quad([x - w, 0.019, z + d], [x + w, 0.019, z + d], [x + w, 0.019, z - d], [x - w, 0.019, z - d], white)
  }
  floor(x: number, z: number, size: number, tile: Tile) {
    const s = size / 2
    this.quad([x - s, 0.013, z + s], [x + s, 0.013, z + s], [x + s, 0.013, z - s], [x - s, 0.013, z - s], white, tile)
  }
  finish() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setIndex(this.indices)
    return geo
  }
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Keep the original wall texture and add ink UVs only to the tagged faces.
// No overlay geometry: the paint shares the panel's depth, tint and reflection.
class RainBatch extends Batch {
  private ink: number[] = []
  override quad(...args: Parameters<Batch['quad']>) {
    super.quad(...args)
    for (let i = 0; i < 4; i++) this.ink.push(-1, -1)
  }
  graffiti(surface: 'pillar' | 'station') {
    // scripts/graffiti.mjs packs the pillar clockwise across the top of the sheet.
    const v = 1 - 176 / 1024
    const uv = surface === 'pillar' ? [0, 1, 0, v, 1, v, 1, 1] : [0, 0, 1, 0, 1, v, 0, v]
    this.ink.splice(-8, 8, ...uv)
  }
  override finish() {
    const geo = super.finish()
    geo.setAttribute('ink', new Float32BufferAttribute(this.ink, 2))
    return geo
  }
}

// Each display has its own schedule. All displays in one layer share one atlas and one draw call.
export class Screens {
  private surface = new Batch()
  private second: number[] = []
  private third: number[] = []
  private schedule: number[] = []
  add(reel: Reel, offset: number, x: number, y: number, z: number, w: number, h: number, yaw = 0) {
    this.surface.card(x, y, z, w, h, yaw, reel[0])
    this.second.push(...corners(reel[1]))
    this.third.push(...corners(reel[2] ?? reel[0]))
    for (let i = 0; i < 4; i++) this.schedule.push(offset, reel.length)
  }
  finish() {
    const geo = this.surface.finish()
    geo.setAttribute('second', new Float32BufferAttribute(this.second, 2))
    geo.setAttribute('third', new Float32BufferAttribute(this.third, 2))
    geo.setAttribute('schedule', new Float32BufferAttribute(this.schedule, 2))
    return geo
  }
}

// Directly lit machinery, artwork and animated displays share a vertex format.
export class FixtureBatch extends Batch {
  private finishes: number[] = []
  finishId = 0
  override quad(...args: Parameters<Batch['quad']>) {
    super.quad(...args)
    for (let i = 0; i < 4; i++) this.finishes.push(this.finishId)
  }
  override finish() {
    const geo = super.finish()
    geo.setAttribute('finishId', new Float32BufferAttribute(this.finishes, 1))
    return geo
  }
}

export const fixtureKeys = ['retail', 'guitars', 'optics', 'utilities', 'auditorium', 'entrance'] as const
export class City {
  boutique = new FixtureBatch()
  shutter = new Batch()
  lease = new Batch()
  retail = new FixtureBatch()
  guitars = new FixtureBatch()
  optics = new FixtureBatch()
  utilities = new FixtureBatch()
  auditorium = new FixtureBatch()
  entrance = new FixtureBatch()
  dining = new Batch()
  rain = new RainBatch()
  detail = new Batch()
  air = new Batch()
  grove = new Batch()
  solid = new Batch()
  signs = new Batch()
  labels = new Batch()
  glass = new Batch()
  posters = new Batch()
  light = new Batch()
  contact = new Batch()
  web = new Batch()
  ads = new Batch()
  dak = new Batch()
  screens = new Screens()
  ar = new Screens()
  aura = new Batch()
  rand = random(6021)
  // Light spill just in front of the emitter, independently of camera exposure.
  lamp(x: number, y: number, z: number, w: number, h: number, col: string, yaw = 0) {
    this.light.card(x, y, z, w, h, yaw, undefined, col)
  }
  panel(key: Tile | Reel, x: number, y: number, z: number, w: number, h: number, yaw = 0, tint?: string, offset = 0) {
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw)
    this.solid.box(x - 0.1 * dx, y, z - 0.1 * dz, w + 0.14, h + 0.14, 0.18, '#243249', yaw)
    if (typeof key === 'string') this.signs.card(x, y, z, w, h, yaw, key)
    else this.screens.add(key, offset, x, y, z, w, h, yaw)
    if (tint) this.lamp(x + 0.04 * dx, y, z + 0.04 * dz, w * 1.95, h * 2.3, tint, yaw)
  }
  finish() {
    return {
      boutique: this.boutique.finish(),
      shutter: this.shutter.finish(),
      lease: this.lease.finish(),
      retail: this.retail.finish(),
      guitars: this.guitars.finish(),
      optics: this.optics.finish(),
      utilities: this.utilities.finish(),
      auditorium: this.auditorium.finish(),
      entrance: this.entrance.finish(),
      dining: this.dining.finish(),
      rain: this.rain.finish(),
      detail: this.detail.finish(),
      air: this.air.finish(),
      grove: this.grove.finish(),
      solid: this.solid.finish(),
      signs: this.signs.finish(),
      labels: this.labels.finish(),
      glass: this.glass.finish(),
      posters: this.posters.finish(),
      light: this.light.finish(),
      contact: this.contact.finish(),
      web: this.web.finish(),
      ads: this.ads.finish(),
      dak: this.dak.finish(),
      screens: this.screens.finish(),
      ar: this.ar.finish(),
      aura: this.aura.finish(),
    }
  }
}
