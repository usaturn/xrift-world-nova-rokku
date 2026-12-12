import { Color } from 'three'
import { City, random, type XYZ } from './build'

// The old park sprawls east of the bridge. Leave a dark break in the skyline.
export function forest(c: City) {
  const { grove: b, rand } = c
  const jitter = random(7182)
  b.box(29, -1, 67, 115, 3, 52, '#102838')
  const green = ['#164755', '#175655', '#1e6273', '#214359', '#174339']
  function leaf(x: number, y: number, z: number, r: number, a: number, col: string) {
    const p = (t: number, h: number, w = 0): XYZ => [
      x + r * (t * Math.cos(a) - w * Math.sin(a)),
      y + r * h,
      z + r * (t * Math.sin(a) + w * Math.cos(a)),
    ]
    const bend = jitter() * 0.5 + 0.33,
      drop = jitter() * 0.48
    const tint = new Color(col).lerp(new Color('#c6fbf7'), 0.75)
    const cut = (t: number, s: number) => {
      const w = Math.sin(t * Math.PI) ** 0.76
      return p(
        t,
        (bend + 0.65 - 0.94 * t) * t - drop * t * t - 0.088 * w * Math.abs(s),
        s * w * 0.14 + 0.047 * t * t,
      )
    }
    const steps = z < 50 ? 5 : 2
    for (let j = 0; j < steps; j++) {
      const l = j / steps,
        h = (j + 1) / steps
      for (const s of [-1, 1]) {
        b.quad(cut(l, 0), cut(l, s), cut(h, s), cut(h, 0), tint)
        b.botany(2, 0.5, l, s < 0 ? 0 : 1, h)
      }
    }
  }
  for (let j = 0; j < 112; j++) {
    const x = j * 0.554 - 28,
      z = 39.7 + jitter() * 1.14
    b.rod([x, -1.9, z], [x, -0.57 + jitter() * 1.6, z], 1.34, '#0c3c42', 6, 0.47 + jitter() * 0.494)
    for (let i = 0; i < 3; i++) {
      const a: XYZ = [x + i * 0.24, 0.06, z + 0.32]
      b.rod(a, [x + 0.29 * i, -1.22, z - 0.32 - jitter() * 0.86], 0.092, '#193730', 4, 0.026, false)
    }
  }
  for (let k = 0; k < 76; k++) {
    const x = jitter() * 72 - 27,
      z = 39 + jitter() * 6,
      y = jitter() * 1.4
    for (let j = 0; j < 6; j++) leaf(x, y, z, 1 + jitter() * 4, j * 2.39, '#84aa6d')
    if (k % 4 === 0) c.air.card(x, y + 1.1, z - 4, 13, 5, Math.PI, undefined, '#285966')
  }
  for (let k = 0; k < 145; k++) {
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
    const jar = (j: number, t: number, r: number): XYZ => [
      x - t + Math.cos(j * 0.523599) * r,
      h * t,
      z + Math.sin(j * 0.523599) * r,
    ]
    const rim = [
      [0, 0.31],
      [0.38, 1],
      [0.69, 0.88],
      [0.89, 0.58],
      [1, 0.85],
      [1.045, 0.89],
      [1.02, 0.63],
      [0.77, 0.44],
    ]
    for (let j = 0; j < 12; j++) {
      for (let k = 1; k < rim.length; k++) {
        const [t, w] = rim[k - 1],
          [u, v] = rim[k]
        b.quad(
          jar(j, t, w),
          jar(j + 1, t, w),
          jar(j + 1, u, v),
          jar(j, u, v),
          new Color(k < 5 ? '#69abb8' : k === 7 ? '#270d19' : '#ff7357'),
        )
        b.botany(k < 5 ? 1 : 0, (j % 4) * 0.25, t * 0.92, ((j % 4) + 1) * 0.25, u * 0.92)
      }
    }
    b.rod([x - 1, h, z + 0.65], [x - 1, h + 1.23, z + 0.69], 0.093, '#267267')
    leaf(x - 1, h + 1.22, z + 0.73, 2.7, -1.57, '#78be62')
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
    const depth = x === -11 || x === 5 ? 0.46 : -0.22
    const p = (u: number, v: number, d: number): XYZ => [
      x + r * (u * Math.cos(tilt) - v * Math.sin(tilt)),
      y + r * (v * Math.cos(tilt) + u * Math.sin(tilt)),
      z + r * (d + depth * u),
    ]
    let root: XYZ = [x + 2, -1, z + 2]
    for (let j = 1; j <= 9; j++) {
      const tip: XYZ = [x + Math.sin(j * 0.7) * 1.6, ((y - r * 0.63) * j) / 9, z + 2 - j * 0.16]
      b.rod(root, tip, 0.51, '#176758', 7, 0.56)
      root = tip
      if (j < 7) leaf(...root, 4 + rand() * 4, j * 2.3, '#2b946c')
    }
    for (const s of [-1, 1]) {
      const flesh = (t: number, v: number) =>
        p(
          s * Math.sin(t) * (0.93 - 0.025 * s) * v,
          Math.cos(t) * 0.86 + Math.sin(t * 2) * 0.06 * v,
          -Math.sin(t) * (0.12 * v + 0.66 * v * v) + 0.18 * (1 - v),
        )
      const rim = (t: number) => flesh(t, 1)
      const count = 23
      for (let j = 0; j < count; j++) {
        const t = (Math.PI * j) / count,
          q = (Math.PI * (j + 1)) / count
        for (let k = 0; k < 5; k++) {
          const a = k / 5,
            f = (k + 1) / 5
          b.quad(
            flesh(t, a),
            flesh(t, f),
            flesh(q, f),
            flesh(q, a),
            new Color('#ffdeb1').multiplyScalar(0.32 + 0.71 * f),
          )
          b.botany(0, a, 1 - j / count, f, 1 - (j + 1) / count)
        }
        b.rod(rim(t), rim(q), 0.133, '#9cb962', 6, 0.151, false)
        const length = 0.23 + jitter() * 0.25
        const fang = (v: number) =>
          p(
            s * Math.sin(t) * (0.93 - 0.025 * s - length * v * v),
            Math.cos(t) * (0.86 + v * 0.06) + Math.sin(t * 2) * 0.06,
            -Math.sin(t) * (0.78 + length * v) - v * 0.13,
          )
        b.rod(rim(t), fang(0.55), 0.108, '#deac63', 4, 0.056, false)
        b.rod(fang(0.55), fang(1), 0.056, '#e3ffb7', 4, 0.003, false)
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
    c.lamp(x, y, z - r, 1.84 * r, r * 1.19, '#8c2033', Math.PI)
  }
}
