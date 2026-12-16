import { Color } from 'three'
import { type City, type XYZ, type FixtureBatch, type fixtureKeys } from './build'
import sheet from './frontage.json'
import optics from './optics.json'

export const ink = '#0c1320',
  coal = '#222b38',
  steel = '#75869a',
  brass = '#ce8943',
  ivory = '#fff1c0',
  red = '#ae2631',
  aqua = '#49edff',
  pink = '#ff2861'
export const art = {
  paint: 0,
  print: 1,
  lit: 2,
  disc: 3,
  road: 4,
  beat: 5,
  stars: 6,
  pulse: 7,
  meter: 8,
  diode: 9,
  iris: 10,
  optics: 11,
  sign: 12,
} as const
const rects = { ...sheet.rects, ...optics.rects }
export type Motif = keyof typeof rects
type Stock = (typeof fixtureKeys)[number]
const tint = new Color()

export function bounds(key: Motif) {
  const [x, y, w, h] = rects[key]
  const { width, height } = key in optics.rects ? optics : sheet
  return [(x + 1) / width, 1 - (y + h - 1) / height, (x + w - 1) / width, 1 - (y + 1) / height] as const
}

// Local coordinates in metres. The observer stands on the positive z side.
export class Fixture {
  readonly city: City
  readonly batch: FixtureBatch
  readonly origin: XYZ
  readonly yaw: number
  private readonly cs: number
  private readonly sn: number
  constructor(city: City, stock: Stock, origin: XYZ, yaw = 0) {
    this.city = city
    this.batch = city[stock]
    this.origin = origin
    this.yaw = yaw
    this.cs = Math.cos(yaw)
    this.sn = Math.sin(yaw)
  }
  p(x: number, y: number, z: number): XYZ {
    return [this.origin[0] + x * this.cs + z * this.sn, this.origin[1] + y, this.origin[2] + z * this.cs - x * this.sn]
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: string, yaw = 0) {
    this.batch.box(...this.p(x, y, z), w, h, d, col, this.yaw + yaw)
  }
  rod(a: XYZ, b: XYZ, r: number, col: string, n = 6, end = r, caps = false) {
    this.batch.rod(this.p(...a), this.p(...b), r, col, n, end, caps)
  }
  post(x: number, y: number, z: number, r: number, h: number, col: string, n = 10, end = r) {
    this.rod([x, y, z], [x, y + h, z], r, col, n, end, true)
  }
  button(x: number, y: number, z: number, r: number, d: number, col: string, n = 12, end = r) {
    this.rod([x, y, z], [x, y, z + d], r, col, n, end, true)
  }
  // Preserve each face's own UVs on slopes, curved housings and emissive screens.
  surface(
    key: Motif | null,
    a: XYZ,
    b: XYZ,
    c: XYZ,
    d: XYZ,
    col = '#ffffff',
    mode: number = art.print,
    u0 = 0,
    u1 = 1,
  ) {
    const batch = this.batch
    batch.finishId = key && key in optics.rects ? art.optics : mode
    batch.quad(this.p(...a), this.p(...b), this.p(...c), this.p(...d), tint.set(col))
    if (key) {
      const [l, v, r, t] = bounds(key)
      batch.region(l + (r - l) * u0, v, l + (r - l) * u1, t)
    }
    batch.finishId = art.paint
  }
  face(
    key: Motif | null,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    col = '#ffffff',
    mode: number = art.print,
    yaw = 0,
  ) {
    const a = (Math.cos(yaw) * w) / 2,
      b = (-Math.sin(yaw) * w) / 2
    this.surface(
      key,
      [x - a, y - h / 2, z - b],
      [x + a, y - h / 2, z + b],
      [x + a, y + h / 2, z + b],
      [x - a, y + h / 2, z - b],
      col,
      mode,
    )
  }
  top(
    key: Motif | null,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    col = '#ffffff',
    mode: number = art.print,
  ) {
    this.surface(
      key,
      [x - w / 2, y, z + d / 2],
      [x + w / 2, y, z + d / 2],
      [x + w / 2, y, z - d / 2],
      [x - w / 2, y, z - d / 2],
      col,
      mode,
    )
  }
  // As for face(), y is the centre. Match adjacent rings even where a shaft tapers.
  wrap(
    key: Motif,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    arc = Math.PI,
    col = '#ffffff',
    n = 12,
    end = r,
  ) {
    const at = (j: number, v: number): XYZ => {
      const angle = (j / n - 0.5) * arc
      const radius = v === 0 ? r : end
      return [x + radius * Math.sin(angle), y + (v - 0.5) * h, z + radius * Math.cos(angle)]
    }
    for (let j = 0; j < n; j++)
      this.surface(key, at(j, 0), at(j + 1, 0), at(j + 1, 1), at(j, 1), col, art.print, j / n, (j + 1) / n)
  }
  lamp(x: number, y: number, z: number, w: number, h: number, col: string, yaw = 0) {
    this.city.lamp(...this.p(x, y, z), w, h, col, this.yaw + yaw)
  }
  shade(x: number, y: number, z: number, w: number, d: number) {
    this.city.contact.quad(
      this.p(x - w / 2, y, z + d / 2),
      this.p(x + w / 2, y, z + d / 2),
      this.p(x + w / 2, y, z - d / 2),
      this.p(x - w / 2, y, z - d / 2),
      tint.set('#fff'),
    )
  }
}
