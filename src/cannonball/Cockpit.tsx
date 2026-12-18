// What the seated driver sees (added by kaze, spec 6): the roadster's cabin, right-hand drive, -Z ahead, in the
// car group's coordinates (origin on the road under the car's center). Mounted in PlayerCar's body only while the
// local player sits in the driver's seat; the exterior model is hidden then.
//
// Static parts are merged with Batch into two vertex-coloured meshes: the body (hood, dashboard, meter hood, doors,
// floor, console, seats, roll bar, deck, pillars, mirrors; shaded by face) and the neon (additive). The moving parts
// are the steering wheel (its own group, turned by the lateral speed) and one InstancedMesh for every LED and lamp
// (shift lights, the lamps on the meter hood's face, the nitro button, the footwell light, the mirror glass and the
// two needles), all driven by one useFrame that reads the run. No numbers or letters anywhere: the HUD has them.
//
// Draw order: every material is transparent and drawn at cabinOrder (the solid ones at full opacity, writing depth)
// or right after it (the neon and lamps, which write no depth), so a cut's veil (CutVeil.tsx, 1150) hides the world
// outside while the cabin stays in sight. Layout rules (spec 6.4): nothing at z <= -0.5 rises above y = 1.03, the
// A-pillars stay 5 cm thick, and nothing is added at the top centre where the HUD's clock is.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { Batch, type XYZ } from '../build'
import { cabinOrder } from './CutVeil'
import { tuning, type Run } from './run'

/** The neon and the lamps write no depth: drawn right after the solid parts so those cannot paint over them */
const glowOrder = cabinOrder + 1
const noRaycast = () => {}

const C = {
  paint: '#15151c',
  dash: '#22232c',
  dashTop: '#2c2d38',
  trim: '#272833',
  panel: '#363744',
  floor: '#131319',
  mat: '#1e1e26',
  seat: '#35353f',
  /** Seat inserts: deep orange-red cloth */
  cloth: '#3a140e',
  bolster: '#42424d',
  back: '#1d1d24',
  gun: '#41424e',
  metal: '#6a6d7a',
  hole: '#050507',
  line: '#34353f',
  orange: '#ff6a1a',
  red: '#e8202c',
  magenta: '#ff3cf0',
  cyan: '#3ef4ff',
}

const tmp = new T.Color()
/** A colour scaled in linear light, as a hex string for Batch */
const scale = (hex: string, k: number) => '#' + tmp.set(hex).multiplyScalar(k).getHexString()

const one = new T.Vector3(1, 1, 1)
/** Placement in the car group: position and rotation (three's XYZ Euler), optionally inside a parent frame */
function frame(p: XYZ, r: XYZ = [0, 0, 0], parent?: T.Matrix4) {
  const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), one)
  return parent ? parent.clone().multiply(m) : m
}
const origin = new T.Matrix4()

/** Face brightness from its normal: Batch.box's light (bright top, dark underside) blended for tilted faces */
function shade(n: T.Vector3) {
  return n.x * n.x * (n.x > 0 ? 0.62 : 0.84) + n.y * n.y * (n.y > 0 ? 1.24 : 0.36) + n.z * n.z * (n.z > 0 ? 1 : 0.78)
}

const faces: [XYZ, XYZ[]][] = [
  [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
  [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
  [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
  [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
]

/** Batch with placement in frames: tilted boxes, rods, discs and rings */
class Kit {
  readonly batch = new Batch()
  private v = new T.Vector3()
  private n = new T.Vector3()
  /** No face shading (the neon) */
  private flat: boolean
  constructor(flat = false) {
    this.flat = flat
  }
  private at(f: T.Matrix4, p: XYZ): XYZ {
    return this.v.set(...p).applyMatrix4(f).toArray() as XYZ
  }
  block(f: T.Matrix4, c: XYZ, size: XYZ, color: string, r: XYZ = [0, 0, 0]) {
    const m = frame(c, r, f)
    const [w, h, d] = size
    for (const [normal, corners] of faces) {
      const k = this.flat ? 1 : shade(this.n.set(...normal).transformDirection(m))
      const [a, b, e, g] = corners.map(([i, j, l]) => this.at(m, [(i * w) / 2, (j * h) / 2, (l * d) / 2]))
      this.batch.quad(a, b, e, g, tmp.set(color).multiplyScalar(k))
    }
  }
  rod(f: T.Matrix4, a: XYZ, b: XYZ, r: number, color: string, n = 8, r2 = r, caps = true) {
    // Neon tubes are too thin for their ends to show
    this.batch.rod(this.at(f, a), this.at(f, b), r, color, n, r2, caps && !this.flat)
  }
  /** A short cylinder facing along the frame's +Z */
  disc(f: T.Matrix4, c: XYZ, r: number, depth: number, color: string, n = 16) {
    this.rod(f, [c[0], c[1], c[2] - depth / 2], [c[0], c[1], c[2] + depth / 2], r, color, n)
  }
  /** A ring in the frame's XY plane */
  ring(f: T.Matrix4, c: XYZ, radius: number, tube: number, color: string, seg = 16) {
    for (let i = 0; i < seg; i++) {
      const p = (k: number): XYZ => {
        const a = (k * 2 * Math.PI) / seg
        return [c[0] + Math.cos(a) * radius, c[1] + Math.sin(a) * radius, c[2]]
      }
      this.rod(f, p(i), p(i + 1), tube, color, 3, tube, false)
    }
  }
}

// ---------------------------------------------------------------------------
// Layout (m)
// ---------------------------------------------------------------------------

/** Steering wheel hub, its tilt (top leaning away from the driver), the rim's radius and the D's flat bottom */
const wheelAt: XYZ = [0.42, 0.94, -0.36]
const wheelTilt = -0.4
const rim = 0.17
const rimFlat = -0.13
/** Gauges on the meter hood's face (no numbers): nitro on the left, speed on the right */
const dials: XYZ[] = [
  [0.33, 0.93, -0.537],
  [0.51, 0.93, -0.537],
]
const roomMirror = frame([0, 1.445, -0.31], [0.05, 0.32, 0])
const sideMirror = (s: number) => frame([s * 1.06, 1.04, -0.42], [0, -s * 0.25, 0])

function buildBody(body: Kit, neon: Kit) {
  const I = origin

  // Hood: two panels stepping down toward the nose (tilt -0.07), a centre bulge with the exterior's two
  // orange-to-red stripes, two vent slits at its root, fender crests and neon edges. Frame origin: rear top centre.
  const hood = frame([0, 0.89, -0.98], [-0.07, 0, 0])
  body.block(hood, [0, -0.025, -0.24], [1.8, 0.05, 0.48], C.paint)
  body.block(hood, [0, -0.05, -0.85], [1.8, 0.05, 0.74], C.paint)
  // The bulge reaches down to the front panel, and its chamfered sides run from its top edge (x 0.28) to the panel
  body.block(hood, [0, 0.0055, -0.62], [0.56, 0.061, 1.1], C.paint)
  for (const s of [-1, 1]) {
    body.block(hood, [s * 0.322, -0.0073, -0.62], [0.117, 0.03, 1.1], C.paint, [0, 0, -s * 0.548])
    // Fender crest over the wheel
    body.rod(hood, [s * 0.84, -0.005, -0.12], [s * 0.84, -0.035, -1.12], 0.06, C.paint, 10, 0.045)
    // Vent slit with a faint heat glow
    body.block(hood, [s * 0.55, 0.0015, -0.32], [0.34, 0.003, 0.05], C.hole)
    for (const dz of [-0.012, 0.012]) neon.block(hood, [s * 0.55, 0.004, -0.32 + dz], [0.3, 0.002, 0.004], scale(C.orange, 0.45))
    // Stripe: orange at the windscreen, red at the nose
    const segments = 6
    for (let i = 0; i < segments; i++) {
      const z0 = -0.08 - (i * 1.08) / segments
      const color = '#' + tmp.set(C.orange).lerp(new T.Color(C.red), i / (segments - 1)).getHexString()
      body.block(hood, [s * 0.13, 0.0375, z0 - 0.09], [0.12, 0.002, 1.08 / segments + 0.002], color)
    }
    // Neon: the hood's edges, the fender crests and the bulge's sides
    neon.rod(hood, [s * 0.9, 0.004, 0], [s * 0.9, 0.004, -0.48], 0.007, C.magenta, 4)
    neon.rod(hood, [s * 0.9, -0.021, -0.48], [s * 0.9, -0.021, -1.22], 0.007, C.magenta, 4)
    neon.rod(hood, [s * 0.84, 0.056, -0.12], [s * 0.84, 0.011, -1.12], 0.004, C.magenta, 4)
    neon.rod(hood, [s * 0.282, 0.037, -0.08], [s * 0.282, 0.037, -1.16], 0.0035, scale(C.cyan, 0.7), 4)
  }
  neon.rod(hood, [-0.9, 0.002, -0.482], [0.9, 0.002, -0.482], 0.004, scale(C.cyan, 0.5), 4)
  neon.rod(hood, [-0.9, -0.03, -1.225], [0.9, -0.03, -1.225], 0.007, C.magenta, 4)

  // Dashboard: a top falling toward the windscreen (0.975 at the driver's edge, 0.905 at the glass), a rounded
  // edge with a cyan line under it, fine lines on top, two round vents and the glovebox on the passenger side,
  // three toggle switches in the middle, closed underneath down to the firewall.
  body.block(frame([0, 0.925, -0.76], [-0.158, 0, 0]), [0, 0, 0], [1.76, 0.03, 0.45], C.dashTop)
  body.block(I, [0, 0.795, -0.775], [1.76, 0.27, 0.43], C.dash)
  // The rounded edge stops at the meter hood, which stands in front of it
  body.rod(I, [-0.87, 0.952, -0.556], [0.11, 0.952, -0.556], 0.024, C.dash, 8)
  body.rod(I, [0.73, 0.952, -0.556], [0.87, 0.952, -0.556], 0.024, C.dash, 8)
  body.block(frame([0, 0.58, -0.77], [-0.364, 0, 0]), [0, 0, 0], [1.76, 0.02, 0.45], C.floor)
  body.block(I, [0, 0.28, -1.0], [1.76, 0.48, 0.03], C.floor)
  const top = frame([0, 0.941, -0.76], [-0.158, 0, 0])
  for (let i = 0; i < 6; i++) body.block(top, [-0.36, 0, -0.16 + i * 0.055], [0.94, 0.002, 0.006], C.line)
  neon.rod(I, [-0.86, 0.927, -0.552], [0.1, 0.927, -0.552], 0.0035, C.cyan, 4)
  neon.rod(I, [0.74, 0.927, -0.552], [0.86, 0.927, -0.552], 0.0035, C.cyan, 4)
  for (const x of [-0.62, -0.36]) {
    const y = 0.855
    body.disc(I, [x, y, -0.555], 0.05, 0.014, C.panel, 16)
    body.disc(I, [x, y, -0.546], 0.038, 0.004, C.hole, 16)
    for (const dy of [-0.014, 0.014]) body.block(I, [x, y + dy, -0.542], [0.07, 0.006, 0.006], C.gun)
    body.block(I, [x, y, -0.541], [0.006, 0.07, 0.006], C.gun)
    neon.ring(I, [x, y, -0.546], 0.051, 0.0025, scale(C.cyan, 0.8))
  }
  for (const [x, y, w, h] of [
    [-0.5, 0.785, 0.56, 0.004],
    [-0.5, 0.68, 0.56, 0.004],
    [-0.78, 0.7325, 0.004, 0.109],
    [-0.22, 0.7325, 0.004, 0.109],
  ])
    body.block(I, [x, y, -0.559], [w, h, 0.004], C.line)
  body.block(I, [-0.5, 0.768, -0.556], [0.1, 0.012, 0.012], C.metal)
  ;[C.orange, C.red, C.orange].forEach((cap, i) => {
    const x = -0.09 + i * 0.09
    body.block(I, [x, 0.76, -0.556], [0.05, 0.06, 0.012], C.panel)
    body.rod(I, [x, 0.76, -0.55], [x, 0.784, -0.527], 0.005, C.metal, 6)
    body.rod(I, [x, 0.784, -0.527], [x, 0.792, -0.519], 0.008, cap, 8)
  })

  // Meter hood: a pod on the dash with a visor (top 1.02; the LEDs sit on its far edge), two gauges with ticks only
  body.block(I, [0.42, 0.935, -0.655], [0.62, 0.15, 0.2], C.dash)
  body.block(I, [0.42, 1.01, -0.645], [0.66, 0.02, 0.24], C.dashTop)
  body.rod(I, [0.09, 1.006, -0.527], [0.75, 1.006, -0.527], 0.014, C.dashTop, 8)
  for (const x of [0.1, 0.74]) body.block(I, [x, 0.955, -0.62], [0.02, 0.11, 0.16], C.dash)
  body.block(I, [0.42, 0.925, -0.553], [0.5, 0.125, 0.004], C.hole)
  neon.rod(I, [0.11, 1.0, -0.513], [0.73, 1.0, -0.513], 0.003, scale(C.magenta, 0.7), 4)
  for (const [x, y] of dials) {
    const face = frame([x, y, -0.546], [0, 0, 0])
    body.disc(face, [0, 0, 0], 0.056, 0.01, C.gun, 20)
    body.disc(face, [0, 0, 0.006], 0.048, 0.004, '#08090d', 20)
    body.disc(face, [0, 0, 0.0095], 0.008, 0.003, C.metal, 10)
    neon.ring(face, [0, 0, 0.0085], 0.052, 0.0018, scale(C.cyan, 0.6), 20)
    for (let i = 0; i <= 8; i++) {
      const a = -0.75 * Math.PI + (i * 1.5 * Math.PI) / 8
      const color = i >= 7 ? C.red : C.cyan
      neon.block(face, [Math.sin(a) * 0.04, Math.cos(a) * 0.04, 0.0085], [0.0025, i % 2 ? 0.006 : 0.01, 0.001], color, [0, 0, -a])
    }
  }
  // Steering column (static; the wheel turns on it)
  const tilt = new T.Vector3(0, Math.sin(-wheelTilt), Math.cos(wheelTilt))
  body.rod(I, wheelAt, [wheelAt[0], wheelAt[1] - tilt.y * 0.26, wheelAt[2] - tilt.z * 0.26], 0.03, C.gun, 10, 0.038)

  // A-pillars (5 cm, as before) with a magenta line, the windscreen header, tweeters on the dash at their feet
  for (const s of [-1, 1]) {
    const pillar = frame([s * 0.96, 1.22, -0.7], [0.85, 0, -s * 0.12])
    body.block(pillar, [0, 0, 0], [0.05, 0.8, 0.05], C.paint)
    neon.block(pillar, [-s * 0.04, 0, 0], [0.006, 0.8, 0.012], scale(C.magenta, 0.45))
    const tweeter = frame([s * 0.8, 0.93, -0.875], [-Math.PI / 4, 0, 0])
    body.disc(tweeter, [0, 0, 0], 0.036, 0.022, C.gun, 14)
    body.disc(tweeter, [0, 0, 0.012], 0.021, 0.006, C.hole, 12)
    neon.ring(tweeter, [0, 0, 0.0115], 0.037, 0.003, C.magenta, 14)
  }
  body.block(I, [0, 1.52, -0.3], [1.6, 0.06, 0.1], C.paint)

  // Mirrors: the room mirror hangs from the header toward the driver; side mirrors on the doors (glass: lamps)
  body.block(roomMirror, [0, 0, 0], [0.2, 0.06, 0.03], C.paint)
  body.rod(I, [0, 1.49, -0.31], [0, 1.45, -0.32], 0.008, C.gun, 6)
  for (const s of [-1, 1]) {
    const m = sideMirror(s)
    body.block(m, [0, 0, 0], [0.17, 0.1, 0.06], C.paint)
    body.rod(I, [s * 0.9, 0.95, -0.41], [s * 1.0, 1.02, -0.42], 0.015, C.paint, 6)
    neon.block(m, [0, 0.051, 0], [0.15, 0.003, 0.05], scale(C.magenta, 0.6))
  }

  // Doors: trim up to the sill, a padded cap, armrest, handle, speaker grille, pocket, magenta and orange-red lines
  for (const s of [-1, 1]) {
    const x = s * 0.9
    body.block(I, [x, 0.5, 0.1], [0.05, 0.88, 1.32], C.trim)
    // Kick panel: closes the footwell's side under the dash, ahead of the door
    body.block(I, [x, 0.36, -0.78], [0.05, 0.6, 0.45], C.trim)
    body.rod(I, [s * 0.895, 0.945, -0.57], [s * 0.895, 0.945, 0.77], 0.03, C.panel, 8)
    body.block(I, [s * 0.872, 0.74, 0.1], [0.008, 0.22, 0.9], C.panel)
    neon.rod(I, [s * 0.866, 0.885, -0.52], [s * 0.866, 0.885, 0.72], 0.003, C.magenta, 4)
    body.block(I, [s * 0.873, 0.6, 0.1], [0.006, 0.008, 1.1], C.orange)
    body.block(I, [s * 0.873, 0.585, 0.1], [0.006, 0.006, 1.1], C.red)
    body.block(I, [s * 0.83, 0.645, 0.22], [0.09, 0.045, 0.46], C.bolster)
    neon.rod(I, [s * 0.785, 0.669, -0.01], [s * 0.785, 0.669, 0.45], 0.0025, scale(C.magenta, 0.8), 4)
    body.block(I, [s * 0.871, 0.8, -0.32], [0.01, 0.05, 0.15], C.hole)
    body.rod(I, [s * 0.86, 0.8, -0.385], [s * 0.86, 0.8, -0.255], 0.008, C.metal, 6)
    const speaker = frame([s * 0.869, 0.33, -0.28], [0, (s * Math.PI) / -2, 0])
    body.disc(speaker, [0, 0, -0.002], 0.1, 0.01, C.panel, 20)
    body.disc(speaker, [0, 0, 0.002], 0.088, 0.004, '#0a0a0f', 20)
    for (let k = -3; k <= 3; k++) {
      const half = Math.sqrt(0.085 * 0.085 - (k * 0.022) ** 2)
      body.block(speaker, [0, k * 0.022, 0.0045], [2 * half, 0.003, 0.002], C.line)
      body.block(speaker, [k * 0.022, 0, 0.0045], [0.003, 2 * half, 0.002], C.line)
    }
    neon.ring(speaker, [0, 0, 0.004], 0.1, 0.003, scale(C.cyan, 0.7), 20)
    body.block(I, [s * 0.855, 0.22, 0.12], [0.04, 0.1, 0.5], C.hole)
    body.block(I, [s * 0.85, 0.272, 0.12], [0.05, 0.012, 0.5], C.panel)
  }

  // Floor, mats with orange edges, pedals, the tunnel and the centre console (shifter with a cyan ring, the
  // nitro button under a red flip cover, handbrake)
  body.block(I, [0, 0.04, -0.07], [1.78, 0.04, 2.0], C.floor)
  for (const s of [-1, 1]) {
    body.block(I, [s * 0.45, 0.063, -0.42], [0.5, 0.006, 0.75], C.mat)
    for (const dz of [-0.372, 0.372]) body.block(I, [s * 0.45, 0.0665, -0.42 + dz], [0.5, 0.002, 0.006], C.orange)
    for (const dx of [-0.247, 0.247]) body.block(I, [s * 0.45 + dx, 0.0665, -0.42], [0.006, 0.002, 0.75], C.orange)
  }
  ;[
    [0.27, 0.09],
    [0.41, 0.09],
    [0.55, 0.14],
  ].forEach(([x, h]) => {
    body.block(frame([x, 0.2, -0.84], [-0.5, 0, 0]), [0, 0, 0], [x > 0.5 ? 0.05 : 0.065, h, 0.012], C.metal)
    body.rod(I, [x, 0.24, -0.86], [x, 0.5, -0.96], 0.008, C.gun, 6)
  })
  body.block(I, [0, 0.16, -0.3], [0.3, 0.2, 1.4], C.floor)
  body.block(I, [0, 0.56, -0.62], [0.3, 0.22, 0.12], C.dash)
  body.block(I, [0, 0.355, -0.06], [0.24, 0.2, 1.0], C.trim)
  body.block(I, [0, 0.459, -0.06], [0.2, 0.008, 0.96], C.panel)
  for (const s of [-1, 1]) body.block(I, [s * 0.121, 0.42, -0.06], [0.003, 0.005, 0.96], s > 0 ? C.orange : C.red)
  body.block(I, [0, 0.466, -0.16], [0.09, 0.012, 0.09], C.hole)
  body.rod(I, [0, 0.47, -0.16], [0, 0.6, -0.14], 0.008, C.metal, 6)
  body.rod(I, [0, 0.595, -0.14], [0, 0.635, -0.135], 0.02, '#c8cad4', 10)
  body.rod(I, [0, 0.635, -0.135], [0, 0.64, -0.135], 0.017, C.orange, 10)
  neon.ring(frame([0, 0.476, -0.16], [-Math.PI / 2, 0, 0]), [0, 0, 0], 0.05, 0.004, C.cyan, 18)
  body.block(I, [0.045, 0.468, 0.06], [0.07, 0.012, 0.07], C.gun)
  body.block(frame([0.045, 0.475, 0.025], [-1.2, 0, 0]), [0, 0.003, 0.032], [0.066, 0.006, 0.064], C.red)
  body.block(I, [-0.07, 0.462, 0.22], [0.05, 0.01, 0.14], C.hole)
  body.rod(I, [-0.07, 0.465, 0.27], [-0.07, 0.56, 0.08], 0.013, C.gun, 6)
  body.rod(I, [-0.07, 0.53, 0.14], [-0.07, 0.565, 0.07], 0.02, '#22232b', 8)
  body.rod(I, [-0.07, 0.565, 0.07], [-0.07, 0.57, 0.06], 0.01, C.metal, 6)

  // Bucket seats: pedestal on rails, a cushion with a padded front roll and rounded side bolsters, a reclined back
  // with rounded wings and shoulders, a head section with harness slots; dark inserts with orange stitching,
  // magenta piping along the bolsters
  for (const sx of [-0.42, 0.42]) {
    const base = frame([sx, 0, 0.36])
    for (const dx of [-0.15, 0.15]) body.rod(base, [dx, 0.07, -0.26], [dx, 0.07, 0.26], 0.012, C.metal, 6)
    body.block(base, [0, 0.2, 0], [0.36, 0.28, 0.42], C.floor)
    body.block(base, [0, 0.385, 0], [0.42, 0.09, 0.48], C.seat)
    body.rod(base, [-0.17, 0.405, -0.24], [0.17, 0.405, -0.24], 0.045, C.seat, 10)
    body.block(base, [0, 0.432, 0.02], [0.24, 0.006, 0.42], C.cloth)
    body.block(base, [0, 0.437, -0.17], [0.05, 0.004, 0.08], C.hole)
    for (const s of [-1, 1]) {
      body.block(base, [s * 0.122, 0.436, 0.02], [0.004, 0.003, 0.42], C.orange)
      body.rod(base, [s * 0.19, 0.46, 0.22], [s * 0.19, 0.49, -0.22], 0.055, C.bolster, 10, 0.06)
      neon.rod(base, [s * 0.15, 0.5, 0.2], [s * 0.15, 0.532, -0.2], 0.003, C.magenta, 4)
    }
    const back = frame([0, 0.44, 0.24], [0.14, 0, 0], base)
    body.block(back, [0, 0.34, 0.035], [0.44, 0.68, 0.08], C.seat)
    body.block(back, [0, 0.34, 0.08], [0.4, 0.62, 0.012], C.back)
    body.block(back, [0, 0.84, 0.035], [0.3, 0.3, 0.08], C.seat)
    body.rod(back, [-0.15, 0.99, 0.035], [0.15, 0.99, 0.035], 0.04, C.seat, 10)
    body.block(back, [0, 0.38, -0.008], [0.24, 0.58, 0.006], C.cloth)
    body.block(back, [0, 0.84, -0.008], [0.18, 0.18, 0.006], C.cloth)
    for (const s of [-1, 1]) {
      body.block(back, [s * 0.122, 0.38, -0.012], [0.004, 0.58, 0.003], C.orange)
      body.block(back, [s * 0.075, 0.72, -0.01], [0.045, 0.075, 0.006], C.hole)
      body.rod(back, [s * 0.22, 0.04, -0.03], [s * 0.22, 0.6, -0.05], 0.065, C.bolster, 10, 0.055)
      body.rod(back, [s * 0.2, 0.6, -0.05], [s * 0.16, 0.76, -0.03], 0.055, C.bolster, 10, 0.04)
      neon.rod(back, [s * 0.174, 0.06, -0.076], [s * 0.181, 0.6, -0.089], 0.003, C.magenta, 4)
    }
    for (const y of [0.2, 0.5]) body.block(back, [0, y, -0.012], [0.24, 0.003, 0.003], C.orange)
  }

  // Bulkhead and rear deck with headrest humps and the stripes again; the roll bar behind the seats
  body.block(I, [0, 0.5, 0.92], [1.76, 0.88, 0.03], C.trim)
  const deck = frame([0, 0.93, 0.92], [0.05, 0, 0])
  body.block(deck, [0, -0.02, 0.6], [1.82, 0.04, 1.2], C.paint)
  for (const s of [-1, 1]) {
    body.block(I, [s * 0.9, 0.5, 1.43], [0.05, 0.88, 1.34], C.paint)
    body.rod(I, [s * 0.42, 0.94, 0.86], [s * 0.42, 0.9, 1.9], 0.12, C.paint, 12, 0.035)
    for (let i = 0; i < 4; i++) {
      const color = '#' + tmp.set(C.orange).lerp(new T.Color(C.red), i / 3).getHexString()
      body.block(deck, [s * 0.13, 0.0015, 0.12 + i * 0.27 + 0.135], [0.12, 0.002, 0.272], color)
    }
    neon.rod(deck, [s * 0.9, 0.004, 0], [s * 0.9, 0.004, 1.18], 0.006, C.magenta, 4)
    // Roll bar post, corner and backstay
    body.rod(I, [s * 0.78, 0.9, 0.98], [s * 0.78, 1.3, 0.98], 0.026, C.gun, 8)
    body.rod(I, [s * 0.78, 1.3, 0.98], [s * 0.64, 1.42, 0.98], 0.026, C.gun, 8)
    body.rod(I, [s * 0.7, 1.38, 1.0], [s * 0.7, 0.95, 1.6], 0.02, C.gun, 8)
    body.block(I, [s * 0.78, 0.92, 0.98], [0.09, 0.012, 0.09], C.metal)
    neon.rod(I, [s * 0.78, 0.95, 0.952], [s * 0.78, 1.3, 0.952], 0.0035, C.magenta, 4)
    neon.rod(I, [s * 0.78, 1.3, 0.952], [s * 0.64, 1.42, 0.952], 0.0035, C.magenta, 4)
  }
  body.rod(I, [-0.64, 1.42, 0.98], [0.64, 1.42, 0.98], 0.026, C.gun, 8)
  body.rod(I, [-0.76, 0.96, 0.98], [0.62, 1.41, 0.98], 0.02, C.gun, 8)
  neon.rod(I, [-0.64, 1.42, 0.952], [0.64, 1.42, 0.952], 0.0035, C.magenta, 4)
}

/** The steering wheel in its own frame (facing +Z, centre at the hub): D-shaped rim, three spokes, hub, orange mark */
function buildWheel(kit: Kit) {
  const I = origin
  const reach = Math.acos(rimFlat / rim)
  const segments = 26
  const point = (phi: number): XYZ => [Math.sin(phi) * rim, Math.cos(phi) * rim, 0]
  for (let i = 0; i < segments; i++) {
    const a = -reach + (i * 2 * reach) / segments
    const b = -reach + ((i + 1) * 2 * reach) / segments
    const mid = (a + b) / 2
    const mark = Math.abs(mid) < 0.12
    const grip = Math.abs(Math.abs(mid) - Math.PI / 2) < 0.5
    kit.rod(I, point(a), point(b), mark ? 0.0185 : 0.017, mark ? C.orange : grip ? '#2a2b33' : '#1c1d24', 6, mark ? 0.0185 : 0.017, false)
  }
  kit.rod(I, point(reach), point(-reach), 0.017, '#1c1d24', 6)
  // Side spokes rise 20° above level, so a portrait screen (eye above the hub) still shows them over its bottom edge
  const spoke = (20 * Math.PI) / 180
  for (const s of [-1, 1])
    kit.block(I, [s * Math.cos(spoke) * 0.105, Math.sin(spoke) * 0.105, 0.004], [0.14, 0.032, 0.01], C.gun, [0, 0, s * spoke])
  kit.block(I, [0, (rimFlat - 0.02) / 2, 0.004], [0.034, -rimFlat - 0.03, 0.01], C.gun)
  kit.disc(I, [0, 0, 0.012], 0.052, 0.03, '#16171d', 14)
  kit.disc(I, [0, 0, 0.03], 0.03, 0.006, C.panel, 12)
}

/** Lamps in the InstancedMesh, by index */
const L = { led: 0, nitro: 10, signal: 11, repair: 14, button: 20, strip: 21, pool: 23, mirror: 29, needle: 32, count: 34 } as const
const leds = 10
const repairs = 6
const pools = [
  [0.5, 0.4],
  [0.34, 0.26],
  [0.2, 0.14],
] as const

function placeLamps(mesh: T.InstancedMesh) {
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const at = (i: number, p: XYZ, s: XYZ, parent?: T.Matrix4) => {
    m.compose(new T.Vector3(...p), q, new T.Vector3(...s))
    mesh.setMatrixAt(i, parent ? parent.clone().multiply(m) : m)
  }
  for (let i = 0; i < leds; i++) at(L.led + i, [0.42 + (i - 4.5) * 0.058, 1.024, -0.75], [0.042, 0.008, 0.022])
  at(L.nitro, [0.33, 0.871, -0.548], [0.05, 0.012, 0.004])
  for (let k = 0; k < 3; k++) {
    const h = 0.006 + k * 0.005
    at(L.signal + k, [0.494 + k * 0.016, 0.866 + h / 2, -0.548], [0.01, h, 0.004])
  }
  for (let j = 0; j < repairs; j++) at(L.repair + j, [0.42, 0.885 + j * 0.015, -0.548], [0.03, 0.008, 0.004])
  at(L.button, [0.045, 0.477, 0.06], [0.034, 0.006, 0.034])
  at(L.strip, [-0.48, 0.655, -0.575], [0.6, 0.006, 0.012])
  at(L.strip + 1, [0.48, 0.655, -0.575], [0.55, 0.006, 0.012])
  ;[-1, 1].forEach((s, side) =>
    pools.forEach(([w, d], l) => at(L.pool + side * 3 + l, [s * 0.46, 0.069 + l * 0.001, -0.62], [w, 0.001, d])),
  )
  at(L.mirror, [0, 0, 0.016], [0.185, 0.046, 0.002], roomMirror)
  at(L.mirror + 1, [0, 0, 0.031], [0.15, 0.08, 0.002], sideMirror(-1))
  at(L.mirror + 2, [0, 0, 0.031], [0.15, 0.08, 0.002], sideMirror(1))
}

function build() {
  const body = new Kit()
  const neon = new Kit(true)
  const wheel = new Kit()
  buildBody(body, neon)
  buildWheel(wheel)
  const solid = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    fog: false,
  })
  const glow = {
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    fog: false,
  } as const
  const lit = new T.MeshBasicMaterial({ ...glow, vertexColors: true })
  const lampGeometry = new T.BoxGeometry(1, 1, 1)
  const lampMaterial = new T.MeshBasicMaterial(glow)
  const lamps = new T.InstancedMesh(lampGeometry, lampMaterial, L.count)
  lamps.renderOrder = glowOrder
  lamps.frustumCulled = false
  lamps.raycast = noRaycast
  placeLamps(lamps)
  // Every instance gets a colour before the first frame, so the material compiles with instance colours
  for (let i = 0; i < L.count; i++) lamps.setColorAt(i, tmp.setRGB(0, 0, 0))
  const parts = { body: body.batch.finish(), neon: neon.batch.finish(), wheel: wheel.batch.finish(), solid, lit, lamps }
  const dispose = () => {
    parts.body.dispose()
    parts.neon.dispose()
    parts.wheel.dispose()
    solid.dispose()
    lit.dispose()
    lampGeometry.dispose()
    lampMaterial.dispose()
    lamps.dispose()
  }
  return { ...parts, dispose }
}

const palette = {
  led: [C.cyan, C.cyan, C.cyan, C.cyan, C.magenta, C.magenta, C.magenta, '#ff4a1a', '#ff4a1a', '#ff4a1a'].map((c) => new T.Color(c)),
  green: new T.Color('#3dff6a'),
  cyan: new T.Color(C.cyan),
  magenta: new T.Color(C.magenta),
  red: new T.Color('#ff2030'),
  blue: new T.Color('#2a6bff'),
  glass: new T.Color('#142030'),
  needle: new T.Color('#ff7a2a'),
}
/** Seconds the REPAIR lamp runs per unit of damage repaired (a 0.4 repair runs for 3.2 s) */
const repairSeconds = 8
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export function Cockpit({ run }: { run: Run }) {
  const parts = useMemo(build, [])
  useEffect(() => parts.dispose, [parts])
  const wheel = useRef<T.Group>(null)
  const state = useMemo(
    () => ({
      damage: run.view.damage,
      repair: 0,
      accent: new T.Color(run.view.section.look.accent),
      target: new T.Color(run.view.section.look.accent),
      color: new T.Color(),
      m: new T.Matrix4(),
      r: new T.Matrix4(),
      v: new T.Vector3(),
    }),
    [run],
  )

  useFrame(({ clock }, delta) => {
    const { view } = run
    const t = clock.elapsedTime
    const dt = Math.min(0.1, delta)
    // Steering: the lateral speed against the most the steering gives, up to a quarter turn either way
    if (wheel.current) wheel.current.rotation.z = -Math.max(-1, Math.min(1, run.car.lat / (tuning.steer + tuning.steerGain))) * (Math.PI / 2)

    // Repairs are seen as the damage going down since the last frame (RunView has no field for them)
    if (view.damage < state.damage - 1e-4) state.repair = Math.min(6, state.repair + (state.damage - view.damage) * repairSeconds)
    state.damage = view.damage
    state.repair = Math.max(0, state.repair - dt)
    // The footwell takes the section's accent after a cut, not while the veil is down
    if (!view.cut) state.target.set(view.section.look.accent)
    state.accent.lerp(state.target, 1 - Math.exp(-dt * 2.5))

    const lamps = parts.lamps
    const { color } = state
    const paint = (i: number, c: T.Color, k: number) => lamps.setColorAt(i, color.copy(c).multiplyScalar(k))

    // Shift lights: boarding sweeps one magenta light, the countdown fills them, the race shows the speed;
    // nitro flashes them all cyan, heavy damage flashes the last three red
    const blink = (hz: number) => (t * hz) % 1 < 0.5
    const lit =
      view.phase === 'countdown'
        ? Math.ceil((1 - view.countdown / tuning.countdown) * leds)
        : view.phase === 'boarding'
          ? -1
          : Math.round(clamp01(view.speed / Math.max(1, view.maxSpeed)) * leds)
    const sweep = Math.round((Math.sin(t * 2.2) * 0.5 + 0.5) * (leds - 1))
    for (let i = 0; i < leds; i++) {
      if (view.damage >= 0.75 && i >= leds - 3) paint(L.led + i, palette.red, blink(3) ? 1 : 0.08)
      else if (view.boosting) paint(L.led + i, palette.cyan, blink(8) ? 1 : 0.1)
      else if (lit < 0) paint(L.led + i, palette.magenta, i === sweep ? 0.9 : 0.06)
      else paint(L.led + i, palette.led[i], i < lit ? 1 : 0.07)
    }
    const nitro = view.nitro >= tuning.nitro.min
    paint(L.nitro, palette.green, nitro ? (view.boosting ? 0.6 + 0.4 * Math.sin(t * 20) : 1) : 0.06)
    for (let k = 0; k < 3; k++) paint(L.signal + k, palette.cyan, view.signal >= 0.5 ? 0.9 : 0.04)
    for (let j = 0; j < repairs; j++) {
      const on = state.repair > 0 && (((t * 10 - j) % repairs) + repairs) % repairs < 2
      paint(L.repair + j, palette.green, on ? 1 : 0.03)
    }
    paint(L.button, palette.cyan, view.boosting ? 1 : nitro ? 0.55 : 0.08)
    for (let i = 0; i < 2; i++) paint(L.strip + i, state.accent, 0.9)
    for (let i = 0; i < 6; i++) paint(L.pool + i, state.accent, [0.008, 0.011, 0.015][i % 3])
    // Mirrors: red and blue while a police car is within 80 m behind
    let police = false
    for (const car of view.cars) {
      const behind = view.s - car.s
      if (car.active && car.kind === 'police' && behind > 0 && behind <= 80) {
        police = true
        break
      }
    }
    for (let i = 0; i < 3; i++) {
      if (police) paint(L.mirror + i, Math.floor(t) % 2 ? palette.blue : palette.red, 0.5 + 0.5 * Math.abs(Math.sin(t * Math.PI)))
      else paint(L.mirror + i, palette.glass, 1)
    }

    // Needles: nitro on the left gauge, speed on the right, swinging over the ticks (-135° .. 135°)
    const swing = [view.nitro, view.speed / tuning.boost]
    for (let i = 0; i < 2; i++) {
      const a = 0.75 * Math.PI - clamp01(swing[i]) * 1.5 * Math.PI
      const [x, y, z] = dials[i]
      state.m.makeTranslation(x, y, z).multiply(state.r.makeRotationZ(a))
      state.m.multiply(state.r.makeTranslation(0, 0.017, 0)).multiply(state.r.makeScale(0.0035, 0.042, 0.001))
      lamps.setMatrixAt(L.needle + i, state.m)
      paint(L.needle + i, palette.needle, 1)
    }
    lamps.instanceMatrix.needsUpdate = true
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true
  })

  return (
    <group>
      <mesh geometry={parts.body} material={parts.solid} renderOrder={cabinOrder} raycast={noRaycast} />
      <mesh geometry={parts.neon} material={parts.lit} renderOrder={glowOrder} raycast={noRaycast} />
      <group ref={wheel} position={wheelAt} rotation={[wheelTilt, 0, 0]}>
        <mesh geometry={parts.wheel} material={parts.solid} renderOrder={cabinOrder} raycast={noRaycast} />
      </group>
      <primitive object={parts.lamps} />
    </group>
  )
}
