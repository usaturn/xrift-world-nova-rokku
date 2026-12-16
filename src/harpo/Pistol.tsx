import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Vector2, Vector3 } from 'three'
import { magazine, reloadTime, shotTime, type Night } from './night'

type V = [number, number, number]
// One octagonal cross-section along the local Z axis: centre height, half width, half height, chamfer.
type Section = [z: number, y: number, w: number, h: number, c: number]
type Place = (p: V) => V

// Surface finishes read by the fragment shader.
const paint = 0,
  metal = 1,
  teal = 2,
  amber = 3,
  fabric = 4,
  rubber = 5,
  vent = 6
// Parts the vertex shader moves on their own.
const body = 0,
  slide = 1,
  cell = 2,
  trigger = 3

const same: Place = (p) => p
function pose(origin: V, pitch = 0, yaw = 0): Place {
  const turn = new Euler(pitch, yaw, 0, 'YXZ')
  const o = new Vector3(...origin)
  return (p) => new Vector3(...p).applyEuler(turn).add(o).toArray()
}
const along = (o: V, ...steps: [V, number][]): V =>
  steps.reduce<V>((p, [d, s]) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s], o)

// Unlit-by-default mesh builder. Lighting is done per pixel, so faces carry flat colours plus a tag.
class Kit {
  private pos: number[] = []
  private rgb: number[] = []
  private tag: number[] = []
  private index: number[] = []
  private tint = new Color()
  private surface = paint
  private part = body
  private slot = -1
  use(color: string, surface = paint, part = body, slot = -1) {
    this.tint.set(color)
    this.surface = surface
    this.part = part
    this.slot = slot
    return this
  }
  private vertex(p: V) {
    this.pos.push(...p)
    this.rgb.push(this.tint.r, this.tint.g, this.tint.b)
    this.tag.push(this.surface, this.part, this.slot)
  }
  tri(a: V, b: V, c: V) {
    const i = this.pos.length / 3
    for (const p of [a, b, c]) this.vertex(p)
    this.index.push(i, i + 1, i + 2)
  }
  quad(a: V, b: V, c: V, d: V) {
    const i = this.pos.length / 3
    for (const p of [a, b, c, d]) this.vertex(p)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  // Chamfered octagonal hull through the given sections, capped at both ends.
  loft(sections: Section[], x = 0, place = same) {
    const rings = sections.map(([z, y, w, h, c]) =>
      (
        [
          [w, h - c],
          [w - c, h],
          [c - w, h],
          [-w, h - c],
          [-w, c - h],
          [c - w, -h],
          [w - c, -h],
          [w, c - h],
        ] as const
      ).map(([u, v]) => place([x + u, y + v, z])),
    )
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < 8; j++)
        this.quad(rings[i - 1][j], rings[i - 1][(j + 1) % 8], rings[i][(j + 1) % 8], rings[i][j])
    for (const ring of [rings[0], rings[rings.length - 1]])
      for (let j = 1; j < 7; j++) this.tri(ring[0], ring[j], ring[j + 1])
    return this
  }
  // Block with every edge bevelled, centred on (x, y, z) in the placed frame.
  block(x: number, y: number, z: number, w: number, h: number, d: number, c: number, place = same) {
    const e = Math.min(c, w / 2, h / 2, d / 2)
    const iw = w / 2 - e,
      ih = h / 2 - e
    const ie = Math.min(e, iw, ih) / 2
    return this.loft(
      [
        [z + d / 2, y, iw, ih, ie],
        [z + d / 2 - e, y, w / 2, h / 2, e],
        [z - d / 2 + e, y, w / 2, h / 2, e],
        [z - d / 2, y, iw, ih, ie],
      ],
      x,
      place,
    )
  }
  // Plain box for inlays too small to show a bevel.
  box(x: number, y: number, z: number, w: number, h: number, d: number, place = same) {
    const p = (i: number, j: number, k: number) => place([x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2])
    const [a, b, c, e, f, g, j, k] = [
      p(-1, -1, 1),
      p(1, -1, 1),
      p(1, 1, 1),
      p(-1, 1, 1),
      p(-1, -1, -1),
      p(1, -1, -1),
      p(1, 1, -1),
      p(-1, 1, -1),
    ]
    this.quad(a, b, c, e)
    this.quad(g, f, k, j)
    this.quad(f, a, e, k)
    this.quad(b, g, j, c)
    this.quad(e, c, j, k)
    this.quad(b, a, f, g)
    return this
  }
  // Tapered n-gon tube; with a hole it becomes a ring with inner wall and flat annuli.
  tube(a: V, b: V, r: number, r2 = r, n = 8, hole = 0) {
    const A = new Vector3(...a),
      B = new Vector3(...b)
    const dir = B.clone().sub(A).normalize()
    const u = (Math.abs(dir.y) > 0.95 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0)).cross(dir).normalize()
    const v = dir.clone().cross(u)
    const at = (p: Vector3, radius: number, i: number): V => {
      const t = (i * 2 * Math.PI) / n
      return p
        .clone()
        .addScaledVector(u, Math.cos(t) * radius)
        .addScaledVector(v, Math.sin(t) * radius)
        .toArray()
    }
    for (let i = 0; i < n; i++) {
      this.quad(at(A, r, i), at(A, r, i + 1), at(B, r2, i + 1), at(B, r2, i))
      if (hole) {
        this.quad(at(A, hole, i + 1), at(A, hole, i), at(B, hole, i), at(B, hole, i + 1))
        this.quad(at(A, hole, i), at(A, hole, i + 1), at(A, r, i + 1), at(A, r, i))
        this.quad(at(B, r2, i), at(B, r2, i + 1), at(B, hole, i + 1), at(B, hole, i))
      } else {
        this.tri(a, at(A, r, i + 1), at(A, r, i))
        this.tri(b, at(B, r2, i), at(B, r2, i + 1))
      }
    }
    return this
  }
  chain(points: V[], radii: number[], n = 7) {
    for (let i = 1; i < points.length; i++) this.tube(points[i - 1], points[i], radii[i - 1], radii[i], n)
    return this
  }
  finish() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    geo.setAttribute('tag', new Float32BufferAttribute(this.tag, 3))
    geo.setIndex(this.index)
    return geo
  }
}

// Imaginary arcade energy sidearm held in a gloved right hand. Model points away along -Z;
// detail is concentrated on the rear, top and left side, which face the player.
function model() {
  const k = new Kit()
  const steel = '#8ea4be',
    bright = '#d3e0ee',
    gun = '#4f5d78',
    ink = '#0d1324',
    navy = '#27396f',
    frame = '#172038',
    grip = '#1c2236',
    glove = '#2c3144',
    plate = '#3f4d70',
    jacket = '#1f2540',
    light = '#ffffff'

  // Slide: swept, chamfered shroud that rides back on every shot.
  k.use(steel, metal, slide).loft([
    [0.078, 0.014, 0.026, 0.026, 0.012],
    [0.07, 0.014, 0.036, 0.034, 0.013],
    [-0.11, 0.014, 0.039, 0.035, 0.013],
    [-0.16, 0.012, 0.034, 0.031, 0.012],
    [-0.188, 0.01, 0.027, 0.025, 0.01],
  ])
  // Rear face: inset plate, amber status ring and a teal core pip.
  k.use(ink, paint, slide).block(0, 0.014, 0.0795, 0.044, 0.044, 0.003, 0.008)
  k.use(light, amber, slide).tube([0, 0.014, 0.077], [0, 0.014, 0.0838], 0.016, 0.016, 12, 0.0108)
  k.use(gun, metal, slide).tube([0, 0.014, 0.077], [0, 0.014, 0.081], 0.0108, 0.0098, 12)
  k.use(light, teal, slide).tube([0, 0.014, 0.08], [0, 0.014, 0.0842], 0.0042, 0.0036, 8)
  // Rear sight fins with teal dots and an amber notch.
  for (const s of [-1, 1]) {
    k.use(ink, paint, slide).block(s * 0.02, 0.056, 0.058, 0.009, 0.018, 0.022, 0.003)
    k.use(light, teal, slide).box(s * 0.02, 0.0605, 0.0695, 0.0045, 0.0045, 0.002)
  }
  k.use(light, amber, slide).box(0, 0.0505, 0.068, 0.018, 0.0018, 0.003)
  // Energy cell cradle; the cell itself lifts out while reloading.
  for (const z of [0.031, -0.039]) k.use(gun, metal, slide).block(0, 0.052, z, 0.032, 0.012, 0.008, 0.003)
  k.use(light, teal, cell).tube([0, 0.061, 0.034], [0, 0.061, -0.042], 0.0078, 0.0078, 8)
  for (const z of [0.022, -0.004, -0.03])
    k.use(bright, metal, cell).tube([0, 0.061, z + 0.003], [0, 0.061, z - 0.003], 0.0118, 0.0118, 10)
  k.use(gun, metal, cell).tube([0, 0.061, 0.04], [0, 0.061, 0.032], 0.0098, 0.0098, 10)
  k.use(gun, metal, cell).tube([0, 0.061, -0.04], [0, 0.061, -0.048], 0.0098, 0.0088, 10)
  k.use(light, amber, cell).tube([0, 0.061, 0.04], [0, 0.061, 0.0412], 0.0042, 0.0042, 8)
  // Luminous spine that follows the slide's taper, flanked by heat vents.
  k.use(ink, paint, slide).loft([
    [-0.05, 0.0515, 0.007, 0.0035, 0.002],
    [-0.11, 0.0515, 0.007, 0.0035, 0.002],
    [-0.165, 0.0455, 0.006, 0.0035, 0.002],
  ])
  k.use(light, teal, slide).loft([
    [-0.054, 0.0556, 0.002, 0.0009, 0.0004],
    [-0.11, 0.0556, 0.002, 0.0009, 0.0004],
    [-0.162, 0.0496, 0.002, 0.0009, 0.0004],
  ])
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      k.use(light, vent, slide).box(s * 0.0165, 0.0492, -0.062 - i * 0.012, 0.011, 0.0022, 0.0055)
  k.use(ink, paint, slide).block(0, 0.047, -0.176, 0.006, 0.016, 0.01, 0.002)
  k.use(light, amber, slide).box(0, 0.0565, -0.176, 0.005, 0.004, 0.008)

  for (const s of [-1, 1]) {
    // Side armour with amber keel line, kinked teal circuit and a 12-cell charge gauge.
    k.use(navy, paint, slide).block(s * 0.0405, 0.012, -0.045, 0.006, 0.036, 0.13, 0.0025)
    k.use(light, amber, slide).box(s * 0.0438, -0.0035, -0.045, 0.002, 0.0022, 0.118)
    k.use(light, teal, slide).box(s * 0.0438, 0.0255, -0.025, 0.002, 0.002, 0.085)
    k.use(light, teal, slide).box(0, 0, 0, 0.002, 0.002, 0.03, pose([s * 0.0438, 0.0205, -0.0805], -0.33))
    k.use(light, teal, slide).box(s * 0.0438, 0.0156, -0.102, 0.002, 0.002, 0.016)
    for (let i = 0; i < magazine; i++)
      k.use(light, teal, slide, i).box(s * 0.0438, 0.0055, 0.014 - i * 0.0092, 0.0018, 0.0065, 0.0062)
    // Raked grip serrations at the rear of the slide.
    for (let i = 0; i < 5; i++)
      k.use(ink, paint, slide).box(0, 0, 0, 0.0016, 0.028, 0.0028, pose([s * 0.0368, 0.014, 0.064 - i * 0.0075], 0.28))
    // Bright cooling fins on the tapering nose.
    for (let i = 0; i < 5; i++) {
      const z = -0.118 - i * 0.0085
      k.use(bright, metal, slide).box(
        s * (0.039 - (0.005 * (-0.11 - z)) / 0.05 + 0.0012),
        0.012,
        z,
        0.0035,
        0.03,
        0.0035,
      )
    }
    // Exposed power conduit clamped along the frame.
    k.use(light, teal).tube([s * 0.031, -0.028, 0.03], [s * 0.031, -0.028, -0.13], 0.0028, 0.0028, 6)
    for (let i = 0; i < 4; i++) k.use(gun, metal).block(s * 0.031, -0.028, 0.01 - i * 0.045, 0.007, 0.009, 0.007, 0.002)
    k.use(light, amber).box(s * 0.0212, -0.056, -0.1, 0.0015, 0.002, 0.07)
  }

  // Frame, under-barrel pod, barrel and emitter crown.
  k.use(frame, paint).loft([
    [0.064, -0.034, 0.029, 0.016, 0.008],
    [-0.12, -0.034, 0.03, 0.016, 0.008],
    [-0.152, -0.031, 0.026, 0.012, 0.007],
  ])
  k.use(frame, paint).loft([
    [-0.055, -0.056, 0.019, 0.008, 0.005],
    [-0.148, -0.056, 0.021, 0.009, 0.005],
    [-0.166, -0.052, 0.015, 0.006, 0.004],
  ])
  k.use(light, amber).box(0, -0.052, -0.1665, 0.012, 0.005, 0.002)
  k.use(gun, metal).tube([0, 0.008, -0.12], [0, 0.008, -0.212], 0.0165, 0.0165, 10, 0.0105)
  k.use(light, teal).tube([0, 0.008, -0.19], [0, 0.008, -0.198], 0.0106, 0.0106, 10)
  k.use(ink, paint).tube([0, 0.008, -0.208], [0, 0.008, -0.2145], 0.0195, 0.0195, 12, 0.0125)
  k.use(light, amber).tube([0, 0.008, -0.2135], [0, 0.008, -0.2165], 0.0175, 0.0175, 12, 0.0135)
  // Trigger guard and trigger.
  k.use(gun, metal).chain(
    [
      [0, -0.048, -0.004],
      [0, -0.07, -0.012],
      [0, -0.077, -0.04],
      [0, -0.073, -0.07],
      [0, -0.052, -0.086],
    ],
    [0.0045, 0.0045, 0.0045, 0.0045, 0.0045],
    6,
  )
  k.use(bright, metal, trigger).chain(
    [
      [0, -0.049, -0.034],
      [0, -0.061, -0.037],
      [0, -0.068, -0.031],
    ],
    [0.0036, 0.0034, 0.003],
    6,
  )

  // Grip, raked back, with a glowing seam around the magwell base.
  const O: V = [0, -0.046, 0.04],
    D: V = [0, -0.961, 0.277],
    B: V = [0, 0.277, 0.961],
    F: V = [0, -0.277, -0.961],
    R: V = [1, 0, 0]
  const g = pose(O, 1.29)
  k.use(grip, rubber).loft(
    [
      [0, 0, 0.026, 0.03, 0.01],
      [0.04, 0.002, 0.028, 0.032, 0.011],
      [0.1, 0.002, 0.027, 0.031, 0.011],
      [0.122, 0, 0.024, 0.027, 0.01],
    ],
    0,
    g,
  )
  k.use(ink, paint).block(0, 0, 0.128, 0.058, 0.068, 0.012, 0.004, g)
  k.use(light, teal).box(0, 0, 0.1215, 0.06, 0.07, 0.0025, g)

  // Gloved right hand: palm wraps the backstrap, thumb rides the left side.
  k.use(glove, fabric).loft(
    [
      [-0.006, 0.03, 0.03, 0.024, 0.012],
      [0.025, 0.032, 0.042, 0.03, 0.015],
      [0.085, 0.03, 0.043, 0.03, 0.015],
      [0.112, 0.026, 0.036, 0.025, 0.013],
    ],
    0.014,
    g,
  )
  k.use(plate, paint).block(0.014, 0.0635, 0.05, 0.05, 0.006, 0.062, 0.003, g)
  k.use(light, teal).box(0.014, 0.0672, 0.05, 0.003, 0.0016, 0.05, g)
  for (let i = 0; i < 3; i++) k.use(light, amber).box(0.032, 0.0668, 0.03 + i * 0.02, 0.008, 0.0014, 0.003, g)
  k.use(glove, fabric).chain(
    [
      [-0.02, -0.052, 0.074],
      [-0.034, -0.04, 0.05],
      [-0.042, -0.031, 0.016],
      [-0.044, -0.028, -0.012],
      [-0.0442, -0.0278, -0.019],
    ],
    [0.0145, 0.013, 0.0115, 0.0095, 0.006],
  )
  const thumb = pose([-0.038, -0.0225, 0.033], 0.25, 0.23)
  k.use(plate, paint).block(0, 0, 0, 0.015, 0.004, 0.034, 0.0015, thumb)
  k.use(light, teal).box(0, 0.0026, 0, 0.003, 0.0012, 0.028, thumb)
  for (let f = 0; f < 3; f++) {
    const at = along(O, [D, 0.03 + f * 0.029])
    const size = f === 2 ? 0.88 : 1
    const tip = along(at, [R, -0.032], [F, 0.012])
    k.use(glove, fabric).chain(
      [
        along(at, [R, 0.04], [B, 0.006]),
        along(at, [R, 0.037], [F, 0.03]),
        along(at, [R, 0.006], [F, 0.044]),
        along(at, [R, -0.025], [F, 0.031]),
        tip,
      ],
      [0.0115, 0.011, 0.0105, 0.0098, 0.0085].map((r) => r * size),
    )
    k.use(light, teal).box(...along(tip, [R, -0.008]), 0.002, 0.004, 0.004)
  }
  k.use(glove, fabric, trigger).chain(
    [
      [0.034, -0.046, 0.032],
      [0.036, -0.049, -0.004],
      [0.024, -0.056, -0.028],
      [0.006, -0.062, -0.036],
    ],
    [0.0112, 0.0105, 0.0095, 0.0085],
  )

  // Wrist, armoured cuff with light rings, and a piped sleeve trailing off-screen.
  const reach = new Vector3(0.55, -0.42, 0.72).normalize()
  const up = new Vector3(0, 1, 0).addScaledVector(reach, -reach.y).normalize()
  const out = reach.clone().cross(up)
  const arm = reach.toArray(),
    top = up.toArray(),
    edge = out.toArray()
  const wrist = (s: number, lift = 0, side = 0) => along([0.016, -0.128, 0.098], [arm, s], [top, lift], [edge, side])
  k.use(glove, fabric).tube(wrist(0), wrist(0.055), 0.03, 0.033, 10)
  k.use(plate, paint).tube(wrist(0.045), wrist(0.078), 0.043, 0.045, 12, 0.036)
  k.use(light, amber).tube(wrist(0.05), wrist(0.056), 0.0455, 0.0465, 12, 0.04)
  k.use(light, teal).tube(wrist(0.068), wrist(0.072), 0.0465, 0.047, 12, 0.04)
  k.use(jacket, paint).tube(wrist(0.074), wrist(0.26), 0.046, 0.062, 10)
  for (const s of [-1, 1])
    k.use(light, teal).tube(
      wrist(0.08, 0.0465 * 0.8, s * 0.0465 * 0.6),
      wrist(0.26, 0.0625 * 0.8, s * 0.0625 * 0.6),
      0.0022,
      0.0022,
      5,
    )
  return k.finish()
}

export function Pistol({ state }: { state: Night }) {
  const geometry = useMemo(model, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  const parameters = useMemo(
    () => ({
      uniforms: {
        motion: { value: new Vector2() },
        power: { value: 0 },
        level: { value: magazine },
        fill: { value: 1 },
        time: { value: 0 },
      },
    }),
    [],
  )
  useFrame(({ clock }) => {
    const u = parameters.uniforms
    u.motion.value.set(state.flash / shotTime, Math.sin((Math.PI * state.reload) / reloadTime))
    u.power.value = state.boost > 0 ? 1 : 0
    u.level.value = state.reload ? magazine * (1 - state.reload / reloadTime) : state.ammo
    u.fill.value = u.level.value / magazine
    u.time.value = clock.elapsedTime
  })
  return (
    <mesh geometry={geometry} frustumCulled={false} raycast={() => {}}>
      <shaderMaterial
        args={[parameters]}
        vertexColors
        toneMapped={false}
        side={DoubleSide}
        vertexShader={`
          attribute vec3 tag;
          uniform vec2 motion;
          uniform float time;
          varying vec3 rgb;
          varying vec3 vp;
          varying vec3 lp;
          varying vec3 kind;
          mat2 turn(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
          void main(){
            rgb=color;
            kind=tag;
            vec3 p=position;
            lp=p;
            float kick=motion.x*motion.x*(3.-2.*motion.x);
            float load=motion.y;
            // Slide and cell blow back; the trigger finger squeezes.
            if(tag.y>.5&&tag.y<2.5) p.z+=.022*kick;
            if(tag.y>2.5) p.z+=.006*kick;
            // The energy cell pops up and tips out while reloading.
            if(tag.y>1.5&&tag.y<2.5){
              vec3 o=vec3(0.,.061,-.004);
              p-=o;
              p.yz=turn(-.55*load)*p.yz;
              p+=o+vec3(0.,.05*load,.012*load);
            }
            float breathe=sin(time*1.7);
            float sway=sin(time*.83)+.5*sin(time*2.1+1.3);
            float angle=.24+.45*kick-.92*load+.012*breathe;
            p.yz=turn(angle)*p.yz;
            p.xy=turn(.38*load+.012*sway)*p.xy;
            p.xz=mat2(.95,-.31,.31,.95)*p.xz;
            float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
            float scale=.80*min(1.,aspect);
            p.xy*=scale;
            p.z*=.72;
            p+=vec3((.221+.004*sway)*scale,-.177-.21*load+.018*kick+.003*breathe,-.35+.031*kick);
            vp=p;
            // Depth grows with distance but stays just past the near plane, in front of the world.
            float d=-p.z;
            gl_Position=vec4(p.x*1.5/aspect,p.y*1.5,(.01*d-1.)*d,d);
          }`}
        fragmentShader={`
          uniform vec2 motion;
          uniform float power;
          uniform float level;
          uniform float fill;
          uniform float time;
          varying vec3 rgb;
          varying vec3 vp;
          varying vec3 lp;
          varying vec3 kind;
          // Night street reflected in the finish: dark sky, teal and coral neon, amber lamps below.
          vec3 night(vec3 r){
            float h=r.y;
            vec3 c=mix(vec3(.012,.014,.03),vec3(.05,.075,.16),smoothstep(-.1,.8,h));
            c+=vec3(1.,.42,.1)*exp(-abs(h+.12)*16.)*.55;
            c+=vec3(.1,.85,.75)*exp(-abs(h-.22)*28.)*.35;
            c+=vec3(.95,.25,.45)*exp(-abs(h-.05)*40.)*.18*(.6+.4*sin(r.x*9.));
            c+=vec3(1.)*pow(max(dot(r,normalize(vec3(-.5,.7,.6))),0.),60.)*3.;
            return c;
          }
          // Stripe that fades to its mean once it is too fine to resolve.
          float fine(float x){
            return mix(.5+.5*sin(x*6.2832),.5,smoothstep(.25,.6,fwidth(x)));
          }
          void main(){
            vec3 n=normalize(cross(dFdx(vp),dFdy(vp)));
            vec3 v=normalize(-vp);
            if(dot(n,v)<0.) n=-n;
            float nv=max(dot(n,v),0.);
            float fres=pow(1.-nv,4.);
            vec3 r=reflect(-v,n);
            vec3 l=normalize(vec3(-.5,.75,.45));
            float d=max(dot(n,l),0.);
            float spec=pow(max(dot(r,l),0.),48.);
            float m=kind.x;
            vec3 hot=mix(vec3(.08,1.,.82),vec3(1.,.32,.04),power);
            vec3 warm=vec3(1.,.5,.08);
            vec3 c;
            if(m>5.5){
              c=warm*(.1+1.9*motion.x*motion.x+.35*power);
            } else if(m>1.5&&m<3.5){
              vec3 g=m<2.5?hot:warm;
              if(kind.y>1.5&&kind.y<2.5&&m<2.5) g=mix(warm*.85,hot,fill);
              g*=.82+.3*pow(.5+.5*sin(lp.z*70.+time*5.),8.);
              g*=1.+1.2*motion.x;
              if(kind.z>-.5) g*=kind.z<level?1.:.07;
              c=g*1.2;
            } else {
              vec3 env=night(r);
              if(m<.5){
                c=rgb*(.12+.8*d)+env*(.04+.6*fres)+spec*.55;
              } else if(m<1.5){
                float brushed=.9+.1*fine(lp.z*260.);
                c=rgb*(env*1.6*brushed+.06+.4*d)+spec*rgb*2.2;
              } else if(m<4.5){
                float weave=.86+.14*fine((lp.x+lp.y)*300.)*fine((lp.x-lp.y+lp.z)*300.);
                c=rgb*(.16+.78*d)*weave+env*.06*fres+vec3(.03,.16,.18)*fres;
              } else {
                float knurl=.8+.2*fine((lp.y+lp.z)*180.)*fine((lp.y-lp.z)*180.);
                c=rgb*(.12+.7*d)*knurl+env*.05*fres;
              }
            }
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
