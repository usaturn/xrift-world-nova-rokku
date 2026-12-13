import { type City, side, type XYZ } from './build'
import { Fixture, art, ink, coal, brass, steel, ivory, aqua, type Motif } from './fixtures'

const amber = '#ffaf45',
  silver = '#989ea8'

// Keep the span wires in world space. Equipment on the near face turns towards the road.
export function powerPole(c: City, s: number, index: number, x: number, z: number) {
  const f = new Fixture(c, 'utilities', [x, 0, z], -s * side)
  const r = (h: number) => 0.144 - 0.0078 * h
  const tau = Math.PI * 2
  f.post(0, 0, 0, 0.198, 0.17, coal, 12, 0.177)
  f.shade(0, 0.011, 0, 0.68, 0.68)
  // Match the concrete taper on both sides of each steel splice.
  for (const [y, top] of [
    [0.15, 1.29],
    [1.29, 3.54],
    [3.54, 6.62],
    [6.62, 9.35],
  ]) {
    f.wrap('concrete', 0, (top + y) / 2, 0, r(y), top - y, tau, '#b7bcc7', 12, r(top))
    f.post(0, y - 0.024, 0, r(y) + 0.017, 0.056, steel, 12)
  }
  f.post(0, 9.32, 0, 0.102, 0.085, coal, 12, 0.075)
  f.post(0, 0.18, 0, 0.157, 0.874, ink, 12)
  for (const y of [0.285, 0.52, 0.845, 0.967]) f.post(0, y, 0, 0.16, 0.064, y > 0.6 ? amber : steel, 12)
  for (const x of [-0.071, 0.071]) f.box(x, 0.55, 0.146, 0.018, 0.55, 0.031, steel)
  f.box(0, 1.683, 0.145, 0.209, 0.36, 0.054, ink)
  f.face(('pole' + (s < 0 ? index : 3 + index)) as Motif, 0, 1.683, 0.174, 0.196, 0.338, '#f8f5ec', art.lit)
  for (const h of [1.55, 1.81, 2.27, 3.5, 4.42, 4.7, 5.06, 6.18, 8.19]) {
    f.post(0, h, 0, r(h) + 0.021, 0.039, steel, 10)
    f.box(-r(h) - 0.021, h + 0.019, 0, 0.108, 0.047, 0.116, silver)
  }
  for (const j of [-1, 1]) {
    f.rod([-0.169, 0.1, j * 0.039], [-0.125, 5.13, j * 0.039], j < 0 ? 0.024 : 0.018, j < 0 ? steel : ink)
    f.rod([-0.14, 3.34, j * 0.038], [-0.14, 3.61, 0.246 + j * 0.033], 0.016, ink)
  }
  // Distribution cabinet with a folded drip cap, clamps and cable glands.
  f.box(0, 3.94, 0.213, 0.465, 0.7, 0.26, '#304257')
  f.box(0, 4.31, 0.21, 0.523, 0.061, 0.36, steel)
  f.box(0, 3.94, 0.349, 0.437, 0.618, 0.025, ink)
  f.face('box', 0, 3.94, 0.364, 0.418, 0.604)
  for (const dx of [-0.14, 0, 0.14]) {
    f.post(dx, 3.548, 0.242, 0.038, 0.065, brass, 6)
    f.rod([dx, 3.578, 0.242], [dx, 3.349, 0.196], 0.02, ink)
    f.rod([dx, 3.349, 0.196], [-0.134, 3.235, 0.07], 0.02, ink)
  }
  // Slack loops secured to a bracket under the box.
  f.box(0.19, 3.21, 0.047, 0.387, 0.052, 0.068, steel)
  for (const d of [0.081, 0.122]) {
    const point = (j: number): XYZ => [
      0.282 + 0.211 * Math.cos((j * Math.PI) / 8),
      3.015 + 0.25 * Math.sin((j * Math.PI) / 8),
      d,
    ]
    for (let j = 0; j < 16; j++) f.rod(point(j), point(j + 1), 0.021, ink, 5)
  }
  for (const j of [-1, 1]) f.box(0.282, 3.015 + 0.25 * j, 0.1, 0.034, 0.06, 0.112, amber)
  for (const h of [6.7, 8.7]) {
    f.box(0, h, 0, 0.119, 0.105, 1.39, steel)
    for (const j of [-1, 1]) f.rod([0, h - 0.51, 0], [0, h - 0.044, 0.55 * j], 0.032, coal, 5)
    for (const d of [-0.55, -0.17, 0.17, 0.55]) {
      f.post(0, h + 0.05, d, 0.033, 0.188, ink, 6)
      for (const v of [0.069, 0.13, 0.192]) f.post(0, h + v, d, 0.068, 0.037, '#a9ced1', 7, 0.049)
    }
  }
  f.rod([0, 4.724, 0], [0, 5.32, 0.841], 0.043, steel)
  f.rod([0, 5.08, 0], [0, 5.32, 0.68], 0.022, coal)
  f.box(0, 5.321, 0.998, 0.366, 0.147, 0.867, coal)
  f.box(0, 5.239, 1.034, 0.31, 0.047, 0.712, amber)
  for (let j = 0; j < 6; j++) f.box(0, 5.208, 0.74 + 0.118 * j, 0.296, 0.02, 0.094, ivory)
  for (const j of [-1, 1]) f.lamp(j * 0.19, 5.162, 1.03, 3.44, 2.05, '#ff9b58', j * side)
}

export function columnFoot(c: City, s: number, z: number) {
  const f = new Fixture(c, 'utilities', [s * 5.18, 0, z], -s * side)
  f.box(0, 0.11, -0.224, 0.477, 0.215, 0.667, coal)
  f.box(0, 0.375, -0.23, 0.415, 0.391, 0.595, '#43485b')
  f.box(0, 0.583, -0.225, 0.446, 0.051, 0.641, steel)
  f.face('metal', 0, 0.383, 0.069, 0.35, 0.325, '#808497')
  for (const j of [-1, 1]) {
    f.box(0.182 * j, 1.685, 0.023, 0.026, 2.17, 0.057, steel)
    f.box(0.184 * j, 0.367, 0.067, 0.039, 0.404, 0.036, coal)
    for (const h of [0.253, 0.496]) f.button(0.129 * j, h, 0.07, 0.021, 0.014, brass, 6)
  }
  f.box(0, 0.651, 0.029, 0.324, 0.018, 0.032, brass)
  f.shade(0, 0.011, 0.053, 0.81, 0.546)
}

export function riverHatch(c: City) {
  const f = new Fixture(c, 'utilities', [-6.17, 0, 13.06])
  f.box(-0.104, 1.239, 0.036, 1.126, 2.394, 0.08, coal)
  f.face('metal', -0.104, 1.239, 0.08, 1.05, 2.29, '#717d99')
  for (const j of [-1, 1]) {
    f.box(-0.104 + 0.533 * j, 1.239, 0.092, 0.038, 2.358, 0.039, steel)
    for (const h of [0.22, 2.26]) f.button(-0.104 + 0.461 * j, h, 0.087, 0.026, 0.019, steel, 6)
  }
  f.face('mesh', -0.104, 0.487, 0.092, 0.898, 0.406)
  for (let j = 0; j < 6; j++) f.box(-0.104, 0.322 + j * 0.068, 0.114, 0.936, 0.024, 0.071, coal)
  for (const x of [0.545, 0.65]) {
    f.post(x, 0, 0.061, 0.029, 2.492, x > 0.6 ? steel : brass)
    for (const h of [0.3, 1.21, 2.16]) f.box(x, h, 0.048, 0.092, 0.035, 0.133, steel)
  }
  for (const y of [0.896, 1.16]) f.button(0.277, y, 0.086, 0.027, 0.086, steel)
  f.post(0.277, 0.881, 0.168, 0.024, 0.296, brass)
  f.box(-0.104, 2.136, 0.13, 0.65, 0.073, 0.11, ink)
  f.box(-0.104, 2.116, 0.188, 0.557, 0.021, 0.024, aqua)
  f.lamp(-0.104, 2.104, 0.219, 1.42, 0.618, aqua)
}
