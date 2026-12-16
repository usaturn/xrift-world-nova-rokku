import { Color } from 'three'
import type { XYZ } from './build'
import type { Fixture } from './fixtures'
import sheet from './boutique.json'

const gold = '#ffc35c',
  ink = '#24122b',
  cord = '#ff4761',
  ivory = '#fff0cd'

// Project a single cut of silk across the sleeves and body. UVs follow the
// undeformed cloth so the embroidered flowers don't slide during projection.
export function kimono(f: Fixture) {
  const [x, y, w, h] = sheet.rects.silk
  const white = new Color()
  const uv = ([a, b]: XYZ) => [
    (x + w * (0.5 + a / 1.78)) / sheet.width,
    1 - (y + (h * (2.11 - b)) / 1.78) / sheet.height,
  ]
  function silk(a: XYZ, b: XYZ, c: XYZ, d: XYZ) {
    f.batch.finishId = 1
    f.batch.quad(f.p(...a), f.p(...b), f.p(...c), f.p(...d), white, [...uv(a), ...uv(b), ...uv(c), ...uv(d)])
    f.batch.finishId = 0
  }
  const seam = (a: XYZ, b: XYZ, color: string, r = 0.006) => f.rod(a, b, r, color, 5)

  // The robe gathers into the obi and fans out towards the back at the hem.
  const levels = [
    [0.44, 0.361, 0.27, 0.026],
    [0.52, 0.331, 0.253, 0.025],
    [0.89, 0.243, 0.181, 0.014],
    [1.23, 0.221, 0.168, 0.008],
    [1.36, 0.189, 0.134, 0.006],
    [1.59, 0.19, 0.141, 0.003],
    [1.79, 0.239, 0.191, 0.007],
    [1.942, 0.267, 0.144, 0.006],
    [1.988, 0.173, 0.107, 0.003],
    [2.013, 0.089, 0.078, 0],
  ]
  const body = (i: number, j: number): XYZ => {
    const a = (i * Math.PI) / 16
    const [height, rx, rz, gather] = levels[j]
    const fold = gather * Math.cos(a * 10 + height * 2.3)
    return [(rx + fold) * Math.sin(a), height + gather * Math.cos(3 * a), (rz + fold) * Math.cos(a) - gather * 2]
  }
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < levels.length - 1; j++) silk(body(i, j), body(i + 1, j), body(i + 1, j + 1), body(i, j + 1))
    seam(body(i, 0), body(i + 1, 0), gold, 0.011)
  }

  // Long furisode sleeves: a soft rounded outside corner, a lined cuff,
  // and a pair of pleated panels joined around the lower edge.
  for (const s of [-1, 1]) {
    const sleeve = (i: number, j: number, front: number): XYZ => {
      const u = i / 12,
        v = j / 6
      const drop = 1.16 - 0.18 * u ** 6 - 0.19 * (1 - u) ** 4
      const pleat = Math.sin(5 * Math.PI * u + v) * (0.014 + 0.021 * v)
      return [
        s * (0.168 + 0.648 * u + v * (0.113 - 0.162 * u)),
        1.986 - 0.077 * u - 0.109 * u ** 2 - v * drop + pleat * v,
        0.051 * u - 0.106 * v + pleat + front * (0.019 + (1 - v) ** 3 * (0.127 - 0.056 * u)),
      ]
    }
    for (let i = 0; i < 12; i++) {
      for (const t of [-1, 1])
        for (let j = 0; j < 6; j++)
          silk(sleeve(i, j + 1, t), sleeve(i + 1, j + 1, t), sleeve(i + 1, j, t), sleeve(i, j, t))
      for (const j of [0, 6]) silk(sleeve(i, j, -1), sleeve(i + 1, j, -1), sleeve(i + 1, j, 1), sleeve(i, j, 1))
      seam(sleeve(i, 6, 1), sleeve(i + 1, 6, 1), gold, 0.009)
    }
    for (let j = 0; j < 6; j++) {
      for (const i of [0, 12]) {
        const a = sleeve(i, j, 1),
          b = sleeve(i, j + 1, 1)
        f.surface(null, a, b, sleeve(i, j + 1, -1), sleeve(i, j, -1), ink, 0)
        seam(a, b, j <= 1 ? gold : cord)
      }
    }
  }

  // Layer the collars left over right. Carry the silk under a lacquered sash.
  f.post(0, 1.94, 0, 0.09, 0.159, ink, 20, 0.071)
  f.post(0, 2.099, 0, 0.074, 0.012, gold, 20)
  f.post(0, 2.111, 0, 0.046, 0.051, gold, 8, 0.005)
  const neckline = f.p(0, 1.77, 0.198)
  f.batch.quad(f.p(-0.104, 2.011, 0.089), f.p(0.104, 2.011, 0.089), neckline, neckline, new Color(ink))
  for (const s of [-1, 1]) {
    const line: XYZ[] = [
      [0.071 * s, 2.048, -0.021],
      [0.09 * s, 2.022, 0.097],
      [0.076 * s, 1.969, 0.14],
      [0.04 * s, 1.869, 0.2],
      [-0.015 * s, 1.78, 0.215],
    ]
    if (s === 1) line.push([-0.092, 1.664, 0.174], [-0.156, 1.572, 0.122])
    for (let i = 0; i < line.length - 1; i++) {
      const edge = (j: number, d: number): XYZ => {
        const [a, b, c] = line[j]
        return [a + d * s, b, c + s * 0.009 - d * 0.18]
      }
      for (const [j, col] of [ivory, ink, gold].entries()) {
        const l = [-0.025, -0.005, 0.043, 0.052]
        f.surface(null, edge(i, l[j]), edge(i + 1, l[j]), edge(i + 1, l[j + 1]), edge(i, l[j + 1]), col, 0)
      }
    }
  }
  f.post(0, 1.335, 0, 0.218, 0.255, ink, 32)
  for (const [height, color] of [
    [0, gold],
    [0.025, cord],
    [0.045, gold],
    [0.119, ivory],
    [0.191, gold],
    [0.216, cord],
    [0.242, gold],
  ] as const) {
    f.post(0, 1.335 + height, 0, 0.221, 0.013, color, 32)
  }
  for (const s of [-1, 1]) {
    seam([0, 1.46, 0.224], [s * 0.085, 1.492, 0.217], gold, 0.012)
    seam([s * 0.085, 1.492, 0.217], [s * 0.064, 1.433, 0.217], gold, 0.012)
    seam([s * 0.064, 1.433, 0.217], [0, 1.46, 0.224], gold, 0.012)
    const end: XYZ = [s * 0.141, 1.239 + s * 0.037, 0.212]
    seam([0, 1.46, 0.224], end, cord, 0.01)
    f.post(end[0], end[1] - 0.084, end[2], 0.026, 0.084, gold, 8, 0.009)
  }
  f.button(0, 1.46, 0.218, 0.045, 0.024, gold, 8)
  f.button(0, 1.46, 0.242, 0.031, 0.017, '#4dfdeb', 8, 0.014)
}
