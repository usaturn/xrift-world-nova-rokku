import { Color } from 'three'
import { City, type XYZ } from './build'

// The old park sprawls east of the bridge. Leave a dark break in the skyline.
export function forest(c: City) {
  const { grove: b, rand } = c
  b.box(29, -1, 67, 115, 3, 52, '#102838')
  const green = ['#164755', '#175655', '#1e6273', '#214359', '#174339']
  function leaf(x: number, y: number, z: number, r: number, a: number, col: string) {
    const p = (t: number, h: number, w = 0): XYZ => [
      x + r * (t * Math.cos(a) - w * Math.sin(a)),
      y + r * h,
      z + r * (t * Math.sin(a) + w * Math.cos(a)),
    ]
    const tip = p(1, 0.32),
      mid = p(0.57, 0.54),
      stem = p(0, 0)
    for (const s of [-1, 1]) {
      const edge = p(0.48, 0.39, s * 0.21)
      b.quad(stem, edge, tip, mid, new Color(col).multiplyScalar(s < 0 ? 0.66 : 1.3))
    }
  }
  for (let k = 0; k < 235; k++) {
    const x = rand() * 97 - 27,
      z = 41 + rand() * 29,
      h = rand() * (z - 36) * 0.65
    b.rod([x, -1, z], [x, h, z], 1, '#12353c', 5, 0.34)
    for (let j = 0; j < 9; j++) leaf(x, h, z, 2 + rand() * 5, j * 2.4, green[k % 5])
  }
  for (let k = 0; k < 86; k++) {
    const x = rand() * 70 - 25,
      y = 0.25 + rand() * 6,
      z = 37 + rand() * 3
    const color = k % 3 ? '#67ffba' : '#ff8074'
    b.box(x, y, z, 0.085, 0.085, 0.085, color)
    c.lamp(x, y, z - 0.05, 1.4, 1.4, color, Math.PI)
  }
  for (let k = 0; k < 22; k++) {
    const x = k * 4 - 25,
      z = 40 + rand() * 8,
      h = 4 + rand() * 5
    for (let j = 0; j < 12; j++) leaf(x, 0, z, 2 + rand() * 5, j * 1.57, green[j % 5])
    // Pitcher plants and their overhanging lids.
    b.rod([x, 0, z], [x - 1, h, z], 0.5, '#358979', 8, 1.35)
    b.rod([x - 1, h, z], [x - 1, h + 0.32, z], 1.45, '#d97963', 10)
    b.rod([x - 1, h + 0.33, z], [x - 1, h + 0.36, z], 1.2, '#351434', 10)
    b.rod([x - 1, h, z + 1], [x - 1, h + 1.84, z + 1], 0.15, '#459676')
    b.rod([x - 1, h + 1.85, z + 1], [x - 1, h + 2.05, z + 0.64], 1.24, '#47ad80', 9)
  }
  // Paired concave lobes, serrated margins and cilia of each giant flytrap.
  for (const [x, y, z, r, tilt] of [
    [-19, 10, 44, 3.9, -0.31],
    [-11, 15, 46, 5, 0.36],
    [-3, 8.5, 41, 3.1, -0.25],
    [5, 12, 43, 4, -0.47],
    [15, 18, 48, 5.3, 0.14],
    [21, 9, 41, 3, 0.53],
    [30, 12, 48, 4, 0.35],
  ]) {
    const p = (u: number, v: number, d: number): XYZ => [
      x + r * (u * Math.cos(tilt) - v * Math.sin(tilt)),
      y + r * (v * Math.cos(tilt) + u * Math.sin(tilt)),
      z + r * d,
    ]
    let root: XYZ = [x + 2, -1, z + 2]
    for (let j = 1; j <= 9; j++) {
      const tip: XYZ = [x + Math.sin(j * 0.7) * 1.6, ((y - r * 0.63) * j) / 9, z + 2 - j * 0.16]
      b.rod(root, tip, 0.51, '#176758', 7, 0.56)
      root = tip
      if (j < 7) leaf(...root, 4 + rand() * 4, j * 2.3, '#2b946c')
    }
    for (const s of [-1, 1]) {
      const rim = (t: number): XYZ => p(s * Math.sin(t) * 0.82, Math.cos(t) * 0.88, -Math.sin(t) * 0.77)
      for (let j = 0; j < 15; j++) {
        const t = (Math.PI * j) / 15,
          q = (Math.PI * (j + 1)) / 15
        b.quad(
          p(0, Math.cos(t) * 0.88, 0),
          rim(t),
          rim(q),
          p(0, Math.cos(q) * 0.88, 0),
          new Color(j % 2 ? '#922350' : '#78233c'),
        )
        b.rod(rim(t), rim(q), 0.22, '#66da88', 5)
        b.rod(
          rim(t),
          p(s * Math.sin(t) * 0.52, Math.cos(t) * 0.93, -Math.sin(t) * 1.06 - 0.17),
          0.15,
          '#efffa5',
          4,
          0.009,
        )
      }
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4
      b.rod(
        p(0.34 * Math.sin(a), 0.61 * Math.cos(a), -0.39),
        p(0.32 * Math.sin(a), 0.61 * Math.cos(a), -0.47),
        0.07,
        '#ff9879',
        4,
        0.032,
      )
    }
    c.lamp(x, y, z - r, 2 * r, r * 1.6, '#ff344c', Math.PI)
  }
}
