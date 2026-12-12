import { City, side, type XYZ } from './build'

const facades = ['#141932', '#12243e', '#292042', '#102943', '#141631']
const lit = ['#ffad67', '#55d7ff', '#50a5d4', '#ffeabd', '#5664ba', '#ff6272']
export function skyline(city: City) {
  const { solid: b, rand } = city
  // Silhouettes on both banks, including the towers beyond the promenade.
  for (let k = 0; k < 104; k++) {
    const angle = k * 2.4,
      dist = 63 + rand() * 128
    const x = dist * Math.cos(angle),
      z = dist * Math.sin(angle)
    if ((Math.abs(x) < 15 && z < -35) || (x < -20 && Math.abs(z) < 10) || (z > 28 && Math.abs(x) < z * 1.2))
      continue
    const w = 5 + rand() * 15,
      h = 7 + rand() ** 1.7 * 68,
      d = 6 + rand() * 12
    b.box(x, h / 2 - 2, z, w, h + 4, d, facades[k % 5])
    b.box(x, h + 0.85, z, w * 0.65, 1.7, d * 0.7, '#162035')
    b.rod([x, h, z], [x, h + 6, z], 0.12, '#192337')
    b.box(x, h + 6, z, 0.45, 0.4, 0.45, '#ff3665')
    const row = rand() > 0.52
    for (let j = 2; j < h - 1; j += 2.15) {
      for (let i = -w * 0.4; i < w * 0.42; i += row ? w : 1.55) {
        if (rand() < 0.43) continue
        b.card(
          x + (row ? 0 : i),
          j,
          z - Math.sign(z) * (d / 2 + 0.03),
          row ? w * 0.85 : 0.91,
          0.23 + rand() * 0.6,
          z < 0 ? 0 : Math.PI,
          undefined,
          lit[Math.floor(rand() * 6)],
        )
      }
    }
    const dir = -Math.sign(x)
    for (let j = 3; j < h; j += 3.5)
      b.card(x + dir * (w / 2 + 0.02), j, z, d * 0.84, 0.22, dir * side, undefined, lit[k % 6])
    if (k % 3 === 0) b.box(x + w * 0.46, h / 2, z - Math.sign(z) * (d / 2 + 0.05), 0.2, h, 0.14, lit[k % 6])
  }
  tower(city)
  // Low road bridge west of the district. No elevated rail.
  b.box(-33, 3.2, 42, 7, 1.4, 62, '#182038')
  for (let i = 20; i < 72; i += 10) {
    b.box(-33, -1, i, 2, 8, 2, '#212941')
    b.box(-29.46, 3.65, i, 0.1, 0.17, 9.4, '#ff8456')
    b.rod([-30, 3.9, i], [-30, 7, i], 0.08, '#151b38')
    city.lamp(-29.8, 7, i, 4, 3, '#ff9841', side)
  }
  // Five-storey silhouette west of the street.
  for (let n = 0; n < 5; n++) {
    const y = 6 + n * 3.7,
      w = 12 - n * 1.4
    b.box(-39, y, -2, w * 0.6, 3.7, w * 0.6, '#892043')
    b.box(-39, y + 1.2, -2, w, 0.32, w, '#ff9f52')
    b.box(-39, y + 1.55, -2, w + 0.45, 0.44, w + 0.45, '#14182f')
    b.rod([-39, y + 1.7, -2], [-39, y + 4, -2], w * 0.66, '#1a2033', 4, w * 0.29)
  }
  b.rod([-39, 24, -2], [-39, 31, -2], 0.28, '#d85a42')
}
function tower({ solid: b }: City) {
  // Northeastern landmark. Perspective and scale compressed to the street.
  const x = 4,
    z = -104
  for (let i = 0; i < 8; i++) {
    const point = (j: number, y: number): XYZ => [
      x + Math.cos((j * Math.PI) / 4) * (7 - y * 0.115),
      y,
      z + Math.sin((j * Math.PI) / 4) * (7 - y * 0.115),
    ]
    b.rod(point(i, 0), point(i, 49), 0.21, '#67bbeb')
    for (let y = 0; y < 48; y += 6) b.rod(point(i, y), point(i + 1, y + 6), 0.12, '#82fff5')
  }
  b.rod([x, 0, z], [x, 59, z], 1.6, '#175791', 12, 0.86)
  for (const [y, r] of [
    [46, 5.7],
    [55, 3.9],
  ]) {
    b.rod([x, y - 3, z], [x, y, z], r * 0.51, '#3678c5', 16, r)
    b.rod([x, y, z], [x, y + 1.8, z], r, '#122344', 16)
    for (let j = 0; j < 3; j++)
      b.rod([x, y + j * 0.93, z], [x, y + j * 0.93 + 0.31, z], r + 0.13, j === 1 ? '#ff7cb9' : '#abffff', 16)
  }
  for (let y = 57; y < 80; y += 2)
    b.rod([x, y, z], [x, y + 2, z], (87 - y) * 0.05, y % 4 === 1 ? '#fff5eb' : '#f85272')
}
