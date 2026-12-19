import { Color } from 'three'
import { type Batch, City, type XYZ } from './build'
import { streetAmp } from './layout'
import type { Person } from './rumors/people'

// The visual batch and the interaction targets share the same placements.
export const streetCast = [
  [-2.9, -9.67, 0.81, 1.09, '#ff3269', 'guitarist'],
  // Face the guitarist from either side of the boutique, keeping the sign clear of umbrellas.
  [-1.34, -5.51, -2.78, 0.97, '#52f5ff', 'regular'],
  [-1.61, -11.36, -0.65, 1.03, '#ffb43c', 'fan'],
  [2.76, -14.27, -1.33, 1.07, '#e093ff', 'singer'],
  [2.07, -13.02, 2.51, 1.11, '#ff7455', 'bassist'],
  [-3.14, -17.35, -1.34, 0.98, '#63fffc', 'listener'],
  [3.37, -22.51, 1.45, 1.04, '#fa57af', 'reporter'],
  [3.74, -17.55, 1.65, 0.92, '#8ce9ff', 'keys'],
  [-2.92, -0.44, 1.69, 1.06, '#6bfeff', 'oldtimer'],
  [3.87, -3.73, -1.41, 1.0, '#ff6585', 'diner'],
] as const satisfies readonly [number, number, number, number, string, Person][]

// A street set and a scattered audience of virtual visitors. The physical
// amplifier and chalk marks remain after the IANUS feed is disconnected.
export function crowd(c: City) {
  const b = c.web
  for (const [x, z, yaw, s, hue, person] of streetCast) {
    const p = (a: number, y: number, d: number): XYZ => [
      x + s * (a * Math.cos(yaw) + d * Math.sin(yaw)),
      y * s,
      z + s * (d * Math.cos(yaw) - a * Math.sin(yaw)),
    ]
    const coat = s > 1.05 ? '#312832' : s < 0.99 ? '#253646' : '#15191e',
      denim = '#0f121a'
    for (const i of [-1, 1]) {
      const foot = p(i * 0.19, 0.116, i * 0.12),
        knee = p(i * 0.146, 0.54, 0.07 + i * 0.04)
      c.feet.contact(foot[0], foot[2], 0.315, 0.36)
      b.rod(p(i * 0.095, 0.93, 0), knee, 0.113, denim, 7, 0.082)
      b.rod(knee, foot, 0.09, coat, 7, 0.065)
      b.box(...p(i * 0.19, 0.094, i * 0.12 + 0.051), 0.153, 0.127, 0.28, denim, yaw)
      b.box(...p(i * 0.19, 0.04, i * 0.12 + 0.051), 0.164, 0.034, 0.29, hue, yaw)
      b.rod(p(i * 0.206, 1.39, 0), p(i * 0.32, 1.08, 0), 0.104, coat, 7, 0.081)
      if (x !== -2.9 || i < 0) b.rod(p(i * 0.32, 1.12, 0), p(i * 0.19, 1.03, 0.22), 0.073, coat, 7, 0.054)
      b.rod(p(i * 0.22, 1.35, 0), p(i * 0.24, 1.3, 0), 0.107, denim)
    }
    // A flared hem, cinched waist and raised hoods. Keep the holographic
    // visors as a continuous strip following the curvature of the faceplate.
    const ring = (j: number, level: number): XYZ => {
      const a = (j * Math.PI) / 8
      const [h, w, d, off] = profile[level]
      const fold = Math.sin(a * 5 + x + level * 0.77) * 0.009 + Math.sin(7 * a + z) * 0.006
      return p((w + fold) * Math.cos(a), h + (level === 0 ? 0.05 * Math.sin(a) : 0), off + (d + fold) * Math.sin(a))
    }
    const profile = [
      [s > 1 ? 0.606 : 0.74, 0.292, 0.237, -0.047],
      [0.9, 0.228, 0.17, -0.03],
      [1.06, 0.183, 0.134, 0],
      [1.11, 0.195, 0.149, 0.0],
      [1.24, 0.208, 0.169, 0.0],
      [1.39, 0.239, 0.148, 0.0],
      [1.435, 0.184, 0.131, 0],
      [1.458, 0.105, 0.085, 0.014],
      [1.482, 0.136, 0.127, 0.002],
      [1.508, 0.156, 0.19, -0.036],
      [1.615, 0.147, 0.162, -0.009],
      [1.69, 0.136, 0.156, 0.004],
      [1.766, 0.128, 0.147, 0.0],
      [1.82, 0.082, 0.098, -0.04],
      [1.841, 0.0, 0.0, -0.04],
    ]
    const cloth = new Color(coat),
      seam = new Color('#445266')
    for (let j = 0; j < 16; j++) {
      for (let h = 1; h < profile.length; h++) {
        b.quad(ring(j, h - 1), ring(j + 1, h - 1), ring(j + 1, h), ring(j, h), h === 3 || h === 8 ? seam : cloth)
      }
      b.rod(ring(j, 0), ring(j + 1, 0), 0.006, j % 4 === 0 ? hue : '#647182', 4, 0.006, false)
      if (j >= 1 && j < 7) {
        const lens = (t: number, y: number) =>
          p(0.157 * Math.cos((t * Math.PI) / 8), y, 0.168 * Math.sin((t * Math.PI) / 8) + 0.022)
        b.quad(lens(j, 1.58), lens(j + 1, 1.58), lens(j + 1, 1.702), lens(j, 1.702), new Color('#060815'))
        b.rod(lens(j, 1.64), lens(j + 1, 1.64), 0.008, hue, 4, 0.008, false)
      }
    }
    for (const k of [-1, 1]) {
      b.rod(p(k * 0.127, 1.638, 0), p(k * 0.17, 1.638, 0), 0.074, '#344354', 10)
      b.rod(p(k * 0.17, 1.638, 0), p(k * 0.179, 1.638, 0), 0.045, hue, 10)
      b.box(...p(k * 0.161, 1.021, 0.113), 0.087, 0.114, 0.071, denim, yaw)
      b.box(...p(k * 0.161, 1.035, 0.152), 0.072, 0.014, 0.024, '#b1a893', yaw)
      b.rod(p(k * 0.136, 1.413, 0.113), p(k * 0.115, 1.1, 0.167), 0.024, denim)
      b.rod(p(k * 0.279, 1.26, 0.062), p(k * 0.247, 1.37, 0.076), 0.01, hue)
      for (let j = 0; j < 3; j++) {
        const y = 0.25 + j * 0.093
        b.rod(p(k * 0.17, y, k * 0.121), p(k * 0.17, y + 0.027, k * 0.121), 0.085, '#343340', 6)
      }
    }
    b.box(...p(0.0, 1.229, -0.173), 0.303, 0.352, 0.136, denim, yaw)
    b.box(...p(0.0, 1.302, -0.241), 0.32, 0.102, 0.031, '#36414a', yaw)
    for (const k of [-1, 1]) b.box(...p(k * 0.109, 1.268, -0.264), 0.014, 0.134, 0.018, hue, yaw)
    if (person === 'guitarist') {
      b.rod(p(-0.12, 0.97, 0.26), p(-0.12, 0.97, 0.342), 0.213, '#882531', 18)
      b.rod(p(0.03, 1.055, 0.27), p(0.03, 1.055, 0.34), 0.157, '#7f2639', 16)
      b.rod(p(-0.072, 1, 0.352), p(0.67, 1.435, 0.352), 0.044, denim)
      for (let j = 0; j < 3; j++)
        b.rod(p(-0.208, 0.918 + j * 0.011, 0.391), p(0.675, 1.426 + j * 0.011, 0.391), 0.0035, '#ffe4ad', 4)
      b.rod(p(0.672, 1.437, 0.35), p(0.79, 1.52, 0.35), 0.057, hue, 7, 0.043)
      b.rod(p(0.316, 1.114, 0), p(0.446, 1.319, 0.346), 0.078, coat, 8, 0.047)
      b.rod(p(0, 0, 0.55), p(0, 1.52, 0.55), 0.012, '#b6c9cd')
      b.rod(p(0, 1.52, 0.55), p(0, 1.57, 0.28), 0.033, '#596eaf')
      b.rod(p(0, 1.57, 0.276), p(0, 1.58, 0.21), 0.048, '#788383', 9)
      for (let i = 0; i < 3; i++)
        b.rod(p(0, 0.17, 0.55), p(Math.cos(i * 2.1) * 0.27, 0.012, 0.55 + Math.sin(i * 2.1) * 0.27), 0.014, denim)
    } else if (z < -6) {
      umbrella(b, c.shield, p, hue)
    }
    c.aura.card(x, 1.4, z + 0.16, 0.78, 1.72, 0, undefined, hue)
  }
  const [ampX, , ampZ] = streetAmp
  c.solid.box(...streetAmp, '#121628')
  c.solid.rod([ampX, 0.31, ampZ + 0.26], [ampX, 0.31, ampZ + 0.32], 0.21, '#546275', 12)
  c.rain.panel('grille', ampX, 0.302, ampZ + 0.33, 0.61, 0.567, 0, '#6b6f78')
  c.signs.card(ampX + 0.01, 0.48, ampZ + 0.34, 0.46, 0.14, 0, 'cme')
  for (let i = 0; i < 8; i++) {
    const x = (i % 2 ? 1 : -1) * 2.9,
      z = -9 - i * 2.3
    const reel = (
      [
        ['adLips', 'adClean', 'adKiss'],
        ['rockSoul', 'adRecords', 'mix'],
        ['adMorning', 'delivery', 'adSushi'],
        ['adGalapagos', 'phone', 'adCar'],
        ['adBios', 'adWork', 'adCalm'],
        ['diver', 'adShow', 'adTerra'],
        ['burger', 'adBun', 'adCFC'],
        ['quiz', 'adMarionette', 'adNews'],
      ] as const
    )[i]
    // Leave the entrance and the raised lightboxes visible along both approaches.
    const y = i === 0 || i === 4 || i === 6 ? 4.82 : 3.02 + (i % 3) * 0.34
    for (const yaw of [0, Math.PI]) c.ar.add(reel, 1.1 + i * 2.57, x, y, z, 1.72, 0.86, yaw)
  }
}

export function umbrella(b: Batch, shield: Batch, p: (x: number, y: number, z: number) => XYZ, hue: string) {
  b.rod(p(0.19, 0.951, 0.211), p(0.19, 2.311, 0.211), 0.009, '#bacad4')
  const canopy = (j: number, t: number): XYZ => {
    const a = (j * Math.PI) / 10,
      r = 0.724 * t
    return p(
      0.19 + Math.cos(a) * r,
      2.261 - 0.362 * t * t - 0.031 * t + 0.04 * Math.sin(a * 5) * t,
      0.211 + Math.sin(a) * r,
    )
  }
  for (let j = 0; j < 20; j++) {
    const tint = new Color(hue).lerp(new Color('#b2c0d1'), 0.81)
    for (let k = 0; k < 4; k++) {
      const l = k * 0.25,
        u = l + 0.25
      shield.quad(canopy(j, l), canopy(j + 1, l), canopy(j + 1, u), canopy(j, u), tint)
      if (j % 2 === 0) b.rod(canopy(j, l), canopy(j, u), 0.0055, '#191e2c', 4, 0.0055, false)
    }
    if (j % 2 === 0) b.rod(p(0.19, 1.976, 0.211), canopy(j, 0.61), 0.0045, '#666771', 3, 0.0045, false)
    b.rod(canopy(j, 1), canopy(j + 1, 1), 0.007, hue, 3, 0.007, false)
  }
}
