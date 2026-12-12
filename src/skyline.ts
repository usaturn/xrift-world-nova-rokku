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

export function uptown(c: City) {
  const b = c.solid
  b.box(0, -0.69, -80, 118, 1, 62, '#162230')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = -34 - 7 * i,
        x = s * (10 + (i % 3) * 2.7)
      const h = i === 1 && s === -1 ? 4 : 13 + ((i * 11 + (s + 1) * 3) % 17)
      b.box(x, h * 0.5, z, 7.89, h, 6.9, '#111b27')
      for (let j = 0; j < h - 2; j += 3) {
        c.detail.panel(
          j === 0 ? 'bar' : (i + j) % 2 ? 'home' : 'blinds',
          x,
          j + 1.46,
          z + 3.465,
          6.71,
          2.66,
          0,
          j === 0 ? '#fffaf0' : '#9aafb9',
        )
        c.detail.panel(i % 2 ? 'home' : 'blinds', x - s * 3.97, j + 1.45, z, 6.78, 2.58, -s * side)
      }
      b.box(x - s * 4, 4.23, z, 0.22, 0.16, 6.91, i % 2 ? '#ff6655' : '#55ddff')
      b.rod([s * 4.6, 0, z], [s * 4.6, 5.64, z], 0.078, '#262036')
      c.lamp(s * 4.6, 5.62, z, 3, 3, '#ffb066')
    }
    for (let i = 0; i < 5; i++) {
      const x = s * (11.5 + i * 9.3),
        z = -78 - i * 5
      const h = 46 + Math.sin(i * 3.83 + s * 2.8) * 24
      b.box(x, h * 0.5, z, 9, h, 13, '#111729')
      for (let j = 0; j < h - 1; j += 2.3) {
        for (let k = 0; k < 6; k++)
          if (c.rand() > 0.53)
            b.card(
              x - 3.59 + k * 1.4,
              j + 1,
              z + 6.51,
              0.85,
              0.68,
              0,
              undefined,
              c.rand() < 0.53 ? '#83bfd2' : '#ffb36e',
            )
      }
      b.box(x + 2.77, h * 0.56, z + 6.6, 0.18, h * 0.84, 0.15, i % 2 ? '#ff2747' : '#5588ff')
    }
    for (let i = 0; i < 10; i++) {
      const z = -30 - i * 2.06,
        x = s * (1.56 + c.rand() * 1.385)
      b.rod([x, 0, z], [x, 1.38, z], 0.191, '#1a1730', 6, 0.305)
      b.rod([x, 1.37, z], [x, 1.71, z], 0.173, '#372536', 8)
      if (i % 2) b.rod([x, 1.76, z], [x, 2.13, z], 0.757, '#303554', 12, 0.09)
    }
  }
  b.box(0, 4.2, -57, 17, 8.4, 6, '#203849')
  for (const i of [-1, 0, 1]) c.detail.panel('blinds', i * 4.36, 3.6, -53.94, 4.29, 6.21)
  c.panel('cme', 0, 6.8, -53.8, 7, 1.68, 0, '#2fcadd')
  for (const s of [-1, 1]) {
    c.air.card(s * 3, 3.55, -32, 12, 8, 0, undefined, '#5d858f')
    c.air.card(s * 4, 29, -68, 29, 27, 0, undefined, '#7797a7')
  }
}
