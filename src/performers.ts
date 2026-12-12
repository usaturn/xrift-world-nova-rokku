import { City, type XYZ } from './build'

// A street set and a scattered audience of virtual visitors. The physical
// amplifier and chalk marks remain after the IANUS feed is disconnected.
export function crowd(c: City) {
  const b = c.web
  for (const [x, z, yaw, s, hue] of [
    [-2.9, -9.67, 0.81, 1.09, '#ff3269'],
    [-1.34, -8.32, -2.43, 0.97, '#52f5ff'],
    [-1.61, -10.39, -1.15, 1.03, '#ffb43c'],
    [2.76, -14.27, -1.33, 1.07, '#e093ff'],
    [2.07, -13.02, 2.51, 1.11, '#ff7455'],
    [-3.34, -20.04, 1.79, 0.98, '#63fffc'],
    [3.37, -20.79, 1.45, 1.04, '#fa57af'],
    [3.74, -21.55, 1.65, 0.92, '#8ce9ff'],
    [-2.92, -0.44, 1.69, 1.06, '#6bfeff'],
    [3.87, -3.73, -1.41, 1.0, '#ff6585'],
  ] as const) {
    const p = (a: number, y: number, d: number): XYZ => [
      x + s * (a * Math.cos(yaw) + d * Math.sin(yaw)),
      y * s,
      z + s * (d * Math.cos(yaw) - a * Math.sin(yaw)),
    ]
    const coat = '#172541',
      denim = '#161637'
    for (const i of [-1, 1]) {
      const foot = p(i * 0.19, 0.116, i * 0.12),
        knee = p(i * 0.146, 0.54, 0.07 + i * 0.04)
      b.rod(p(i * 0.095, 0.93, 0), knee, 0.113, denim, 7, 0.082)
      b.rod(knee, foot, 0.09, coat, 7, 0.065)
      b.box(...p(i * 0.19, 0.094, i * 0.12 + 0.051), 0.153, 0.127, 0.28, denim, yaw)
      b.box(...p(i * 0.19, 0.04, i * 0.12 + 0.051), 0.164, 0.034, 0.29, hue, yaw)
      b.rod(p(i * 0.206, 1.39, 0), p(i * 0.32, 1.08, 0), 0.104, coat, 7, 0.081)
      b.rod(p(i * 0.32, 1.12, 0), p(i * 0.19, 1.03, 0.22), 0.073, '#41609a')
      b.rod(p(i * 0.22, 1.35, 0), p(i * 0.24, 1.3, 0), 0.111, hue)
    }
    b.rod(p(0, 0.75, 0), p(0, 1.4, 0), 0.245, coat, 9, 0.267)
    b.rod(p(0, 0.77, 0), p(0, 0.81, 0), 0.25, hue, 9)
    b.rod(p(0, 1.34, 0), p(0, 1.51, 0), 0.294, '#36406a', 9, 0.16)
    b.rod(p(0, 1.46, 0.02), p(0, 1.75, 0.02), 0.151, denim, 10, 0.183)
    b.rod(p(0, 1.74, 0.02), p(0, 1.82, 0.02), 0.187, '#385481', 10, 0.12)
    b.box(...p(0, 1.634, 0.18), 0.238, 0.055, 0.041, hue, yaw)
    b.box(...p(0, 1.1, -0.259), 0.056, 0.39, 0.028, hue, yaw)
    if (x === -2.9) {
      b.rod(p(-0.12, 0.97, 0.28), p(-0.12, 0.97, 0.38), 0.226, hue, 9)
      b.rod(p(-0.12, 0.97, 0.39), p(0.78, 1.54, 0.32), 0.049, '#fff492')
      b.rod(p(0.78, 1.54, 0.32), p(0.94, 1.64, 0.32), 0.087, hue)
      b.rod(p(0, 0, 0.55), p(0, 1.52, 0.55), 0.018, '#d0dcfc')
      b.rod(p(0, 1.52, 0.55), p(0, 1.57, 0.28), 0.044, '#596eaf')
    } else if (z < -6) {
      b.rod(p(0.27, 1, 0.19), p(0.27, 2.29, 0.19), 0.012, '#97adce')
      b.rod(p(0, 1.98, 0), p(0, 2.26, 0), 0.694, '#282850', 10, 0.19)
      b.rod(p(0, 1.96, 0), p(0, 1.995, 0), 0.7, hue, 10)
    }
    c.aura.card(x, 1.16, z + 0.3, 1.15, 3.1, 0, undefined, hue)
  }
  c.solid.box(-3.53, 0.32, -8.86, 0.67, 0.64, 0.57, '#121628')
  c.solid.rod([-3.53, 0.31, -8.6], [-3.53, 0.31, -8.54], 0.21, '#546275', 12)
  c.signs.card(-3.52, 0.48, -8.52, 0.46, 0.14, 0, 'cme')
  for (let i = 0; i < 8; i++) {
    const x = (i % 2 ? 1 : -1) * 2.9,
      z = -9 - i * 2.3
    c.ads.card(
      x,
      2.9 + (i % 3) * 0.34,
      z,
      1.72,
      0.5,
      0,
      (['news', 'cme', 'chips', 'sss', 'shop', 'dots', 'eye', 'change'] as const)[i],
    )
  }
}
