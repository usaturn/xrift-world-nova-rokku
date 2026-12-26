// What the seated driver sees (added by kaze, spec 6; reshaped in curves by cannonball9): the car's cabin,
// right-hand drive, -Z ahead, in the car group's coordinates (origin on the road under the car's center). Mounted in
// PlayerCar's body only while the local player sits in the driver's seat; the exterior model is hidden then.
//
// Every static part is a curved surface (cockpitMold.ts): a sculpted hood with fender crests and a power bulge, a
// dashboard that wraps round into the doors with an overhanging lip, a swept meter cowl over a dark glass screen with
// holographic gauges, one continuous arch for the A-pillars and the windscreen header, teardrop mirrors, padded door
// swooshes, a waterfall console, bucket seats and a roll hoop. They are merged by material into a gloss lacquer and a
// satin trim (matcaps reflecting the neon city), the neon (additive) and the accent lines (additive, in the section's
// colour: the dash lip and the footwells). The yoke turns in its own group by the lateral speed; one InstancedMesh of
// soft ovals holds every LED and lamp (shift lights along the cowl, the lamps on the screen, the nitro button, the
// door handles, the footwell pools, the mirror glass and the two needles), all driven by one useFrame that reads the
// run. No numbers or letters anywhere: the HUD has them.
//
// Draw order: every material is transparent and drawn at cabinOrder (the solid ones at full opacity, writing depth)
// or right after it (the neon and lamps, which write no depth), so a cut's veil (CutVeil.tsx, 1150) hides the world
// outside while the cabin stays in sight. Layout rules (spec 6.4): nothing at z <= -0.5 rises above y = 1.03, the
// A-pillars stay 5 cm thick, and nothing is added at the top centre where the HUD's clock is.
import { paints } from './records'
import { allowsNitroBoost } from './jobs'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { cabinOrder } from './CutVeil'
import {
  Mold,
  arc,
  ellipsoid,
  extrude,
  flat,
  frame,
  grid,
  lathe,
  lerp,
  matcap,
  origin,
  roundBox,
  roundRect,
  smooth,
  sweep,
  type XYZ,
} from './cockpitMold'
import { tuning, type Run } from './run'

/** The neon and the lamps write no depth: drawn right after the solid parts so those cannot paint over them */
const glowOrder = cabinOrder + 1
const noRaycast = () => {}

/** Base colours under the matcaps (the gloss and satin textures carry the light and the reflections) */
const C = {
  paint: '#7a80a0',
  glass: '#4a4e64',
  gun: '#8a8ea4',
  metal: '#e4e8f4',
  shell: '#9296aa',
  dash: '#9296aa',
  trim: '#7c8094',
  soft: '#a4a8bc',
  grip: '#b0b2c0',
  floor: '#50525e',
  seat: '#8e92a6',
  bolster: '#a2a6ba',
  /** Seat inserts: deep orange-red cloth */
  cloth: '#c4502c',
  hole: '#1c1c24',
  orange: '#ff6a1a',
  red: '#e8202c',
  magenta: '#ff3cf0',
  cyan: '#3ef4ff',
}

const tmp = new T.Color()
const redLight = new T.Color(C.red)
const I = origin
const v2 = new T.Vector2()
const t2 = new T.Vector2()

interface Molds {
  gloss: Mold
  satin: Mold
  neon: Mold
  accent: Mold
}

/** Points sampled along t in [0, 1] */
const along = (n: number, at: (t: number) => XYZ) => Array.from({ length: n + 1 }, (_, i) => at(i / n))
/** Points given in a frame, in the car group */
const placed = (f: T.Matrix4, points: XYZ[]) => points.map((p) => new T.Vector3(...p).applyMatrix4(f).toArray() as XYZ)
/** A neon line along a smooth curve through the points */
function line(m: Mold, points: XYZ[], r: number, color: string, k = 1, closed = false) {
  m.add(sweep(points, r, { radial: 5, closed }), I, color, k)
}
/** Orange at the front, red toward the far end (the exterior's stripes), t in [0, 1] */
const stripe = (t: number) => tmp.set(C.orange).lerp(redLight, Math.min(1, Math.max(0, t)))

// ---------------------------------------------------------------------------
// Layout (m)
// ---------------------------------------------------------------------------

/** Steering yoke hub and its tilt (top leaning away from the driver) */
const wheelAt: XYZ = [0.42, 0.94, -0.36]
const wheelTilt = -0.4
/** Gauges on the meter screen (no numbers): nitro on the left, speed on the right; the needles' pivots */
const dials: XYZ[] = [
  [0.33, 0.93, -0.554],
  [0.51, 0.93, -0.554],
]
const roomMirror = frame([0, 1.445, -0.31], [0.05, 0.32, 0])
const sideMirror = (s: number) => frame([s * 1.06, 1.04, -0.42], [0, -s * 0.25, 0])

// Hood: one sheet from under the windscreen (root) to the nose, a crowned top with a power bulge in the middle,
// fender crests over the wheels and shoulders rolling down at the sides. The top line stays at or under the boxes'.
const hoodRoot = -0.95
const hoodNose = -2.22
const hoodHalf = 0.96
function hoodY(x: number, z: number) {
  const u = Math.min(1, Math.max(0, (z - hoodRoot) / (hoodNose - hoodRoot)))
  const ax = Math.abs(x)
  const base = 0.892 - 0.1 * u - 0.035 * u * u
  const crown = -0.05 * (x / 0.92) ** 2
  const bulge = 0.034 * Math.exp(-((x / 0.2) ** 2)) * (1 - 0.55 * u)
  const fender = 0.045 * Math.exp(-(((ax - 0.78) / 0.1) ** 2)) * (0.6 + 0.4 * Math.exp(-(((u - 0.5) / 0.3) ** 2)))
  const shoulder = -0.14 * smooth(0.86, 0.96, ax) ** 2
  const nose = -0.07 * smooth(0.9, 1, u) ** 2
  return base + crown + bulge + fender + shoulder + nose
}
const hoodAt = (x: number, z: number, lift = 0): XYZ => [x, hoodY(x, z) + lift, z]

// Dashboard: one profile (dz from the lip, y) swept across the cabin. From the windscreen's foot it rises to a crest,
// rolls over an overhanging lip (the accent line runs in the tuck under it), falls down a face to a knee roll and
// turns back under to the firewall. The lip comes toward the driver at the ends, wrapping into the doors, and steps
// back where the meter screen stands in front of it.
const dashProfile: [number, number][] = [
  [-0.42, 0.903],
  [-0.3, 0.918],
  [-0.16, 0.94],
  [-0.06, 0.957],
  [0, 0.962],
  [0.03, 0.954],
  [0.046, 0.932],
  [0.036, 0.906],
  [0.006, 0.89],
  [-0.022, 0.868],
  [-0.03, 0.8],
  [-0.012, 0.73],
  [0.008, 0.685],
  [-0.03, 0.648],
  [-0.14, 0.622],
  [-0.42, 0.6],
]
const dashCurve = new T.SplineCurve(dashProfile.map(([dz, y]) => new T.Vector2(dz, y)))
/** The profile's control point i, as the curve's parameter */
const dashV = (i: number) => i / (dashProfile.length - 1)
const dashEnd = 0.88
const binnacle = (x: number) => smooth(0.03, 0.12, x) * (1 - smooth(0.72, 0.81, x))
const lipZ = (x: number) => -0.575 + 0.075 * Math.min(1, Math.abs(x) / dashEnd) ** 3 - 0.07 * binnacle(x)
/** A point on the dash, lifted along the profile's normal */
function dashAt(x: number, v: number, lift = 0): XYZ {
  dashCurve.getPoint(v, v2)
  dashCurve.getTangent(v, t2)
  return [x, v2.y + t2.x * lift, lipZ(x) + v2.x - t2.y * lift]
}
/** The face's depth (dz) at a height, between the tuck and the knee roll */
function faceDz(y: number) {
  for (let i = 8; i < 12; i++) {
    const [z0, y0] = dashProfile[i]
    const [z1, y1] = dashProfile[i + 1]
    if (y <= y0 && y >= y1) return lerp(z0, z1, (y0 - y) / (y0 - y1))
  }
  return dashProfile[10][0]
}

// Meter cowl: a swept visor over the screen, its profile (z, y) lifted by a flat-topped hump across x, so it rounds
// down into the dash at both ends; the front edge curves back toward the ends. Top 1.019.
const cowlProfile: [number, number][] = [
  [-0.86, 0.935],
  [-0.8, 0.975],
  [-0.72, 1.004],
  [-0.64, 1.018],
  [-0.575, 1.019],
  [-0.535, 1.014],
  [-0.52, 1.004],
  [-0.528, 0.996],
  [-0.56, 0.993],
  [-0.62, 0.99],
]
const cowlCurve = new T.SplineCurve(cowlProfile.map(([z, y]) => new T.Vector2(z, y)))
const cowlX = 0.42
const cowlHalf = 0.39
const cowlFloor = 0.928
const hump = (u: number) => Math.max(0, Math.cos((Math.min(1, Math.abs(u)) * Math.PI) / 2)) ** 0.25
function cowlAt(u: number, z: number, y: number, lift = 0): XYZ {
  const h = hump(u)
  const zz = z - 0.03 * u * u * smooth(-0.7, -0.52, z)
  return [cowlX + u * cowlHalf, cowlFloor + (y - cowlFloor) * h + lift, -0.7 + (zz + 0.7) * (0.4 + 0.6 * h)]
}
const screenX = [0.17, 0.67] as const
const screenBottom = 0.862
const screenZ = (x: number) => -0.5655 + 0.15 * (x - cowlX) ** 2
const screenTop = (x: number) => Math.min(0.988, cowlAt((x - cowlX) / cowlHalf, -0.56, 0.993)[1] - 0.004)

function buildHood({ gloss, neon }: Molds, paint: string) {
  gloss.add(
    grid(44, 30, (u, v) => {
      const x = hoodHalf * Math.sin(((2 * u - 1) * Math.PI) / 2)
      return hoodAt(x, lerp(hoodRoot, hoodNose, Math.sin((v * Math.PI) / 2)))
    }),
    I,
    paint,
  )
  const span = hoodRoot - hoodNose
  for (const s of [-1, 1]) {
    // The exterior's stripes, tapering toward the nose and glowing a little (orange at the windscreen, red at the nose)
    neon.add(
      grid(
        2,
        28,
        (u, v) => {
          const z = lerp(hoodRoot - 0.05, hoodNose + 0.1, v)
          return hoodAt(s * (lerp(0.15, 0.095, v) + (u - 0.5) * lerp(0.12, 0.045, v)), z, 0.003)
        },
        s < 0,
      ),
      I,
      (p) => stripe((hoodRoot - p.z) / span),
      0.6,
    )
    // A rounded vent slot at the root with a faint heat glow
    const vent = flat(roundRect(0.3, 0.05, 0.025), 8)
    const pos = vent.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const x = s * 0.52 + pos.getX(i)
      const z = -1.3 - pos.getY(i)
      pos.setXYZ(i, x, hoodY(x, z) + 0.0015, z)
    }
    vent.computeVertexNormals()
    gloss.add(vent, I, C.hole)
    for (const dz of [-0.011, 0.011])
      line(
        neon,
        along(6, (t) => hoodAt(s * 0.52 + (t - 0.5) * 0.25, -1.3 + dz, 0.003)),
        0.0018,
        C.orange,
        0.45,
      )
    // Neon along the shoulders and the fender crests
    line(
      neon,
      along(16, (t) => hoodAt(s * 0.875, lerp(hoodRoot - 0.02, hoodNose + 0.03, t), 0.004)),
      0.0045,
      C.magenta,
    )
    line(
      neon,
      along(16, (t) => hoodAt(s * 0.78, lerp(hoodRoot - 0.02, hoodNose + 0.06, t), 0.004)),
      0.003,
      C.magenta,
      0.7,
    )
  }
  line(
    neon,
    along(16, (t) => hoodAt(0, lerp(hoodRoot - 0.02, hoodNose + 0.05, t), 0.004)),
    0.0025,
    C.cyan,
    0.55,
  )
  line(
    neon,
    along(24, (t) => hoodAt((t - 0.5) * 1.72, hoodNose + 0.035, 0.004)),
    0.0045,
    C.magenta,
  )
}

function buildDash({ gloss, satin, neon, accent }: Molds) {
  // The dash, darker in the shade under the lip
  satin.add(
    grid(72, 60, (u, v) => dashAt(lerp(-dashEnd, dashEnd, u), v), true),
    I,
    (p) => tmp.set(C.dash).multiplyScalar(0.45 + 0.55 * smooth(0.62, 0.9, p.y)),
  )
  // The firewall closes the footwells under it
  satin.add(grid(1, 1, (u, v) => [lerp(-0.89, 0.89, u), lerp(0.06, 0.63, v), -1.0]), I, C.floor)
  // Accent: the line in the lip's tuck with its light spilling down the face, and the footwell lines under the knee
  // roll (the section's colour, set on the material every frame)
  line(
    accent,
    along(48, (t) => dashAt(lerp(-0.86, 0.86, t), dashV(8), 0.004)),
    0.0035,
    '#ffffff',
  )
  accent.add(
    grid(72, 6, (u, v) => dashAt(lerp(-0.86, 0.86, u), lerp(dashV(8), dashV(10), v), 0.0025)),
    I,
    (p) => tmp.setScalar(0.28 * smooth(0.8, 0.888, p.y) ** 1.5),
  )
  for (const s of [-1, 1])
    line(
      accent,
      along(20, (t) => dashAt(s * lerp(0.17, 0.86, t), dashV(12.6), 0.004)),
      0.004,
      '#ffffff',
    )
  // A thin magenta line where the dash meets the windscreen
  line(
    neon,
    along(40, (t) => dashAt(lerp(-0.86, 0.86, t), dashV(0.4), 0.003)),
    0.003,
    C.magenta,
    0.5,
  )
  // Two slim vents on the passenger's side of the face: a dark slot with louvers and a cyan rim
  const onFace = (x: number, y: number, lift: number): XYZ => [x, y, lipZ(x) + faceDz(y) + lift]
  for (const cx of [-0.62, -0.32]) {
    const slot = flat(roundRect(0.22, 0.04, 0.02), 8)
    const pos = slot.getAttribute('position')
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...onFace(cx + pos.getX(i), 0.8 + pos.getY(i), 0.002))
    slot.computeVertexNormals()
    gloss.add(slot, I, C.hole)
    for (const dy of [-0.01, 0, 0.01])
      gloss.add(
        sweep(
          along(6, (t) => onFace(cx + (t - 0.5) * 0.19, 0.8 + dy, 0.005)),
          0.0028,
          { radial: 6 },
        ),
        I,
        C.gun,
      )
    const rim = roundRect(0.226, 0.046, 0.023)
      .getSpacedPoints(40)
      .slice(0, -1)
      .map((p) => onFace(cx + p.x, 0.8 + p.y, 0.004))
    line(neon, rim, 0.0022, C.cyan, 0.8, true)
  }
  // Tweeters at the A-pillars' feet: small domes with a magenta ring
  for (const s of [-1, 1]) {
    const tweeter = frame([s * 0.8, 0.918, -0.875], [-Math.PI / 4, 0, 0])
    satin.add(
      lathe(
        [
          [0, 0.016],
          [0.6, 0.014],
          [0.9, 0.006],
          [1, -0.004],
          [0.98, -0.014],
        ],
        20,
        0.036,
        0.036,
      ),
      tweeter,
      C.gun,
    )
    neon.add(new T.TorusGeometry(0.037, 0.0028, 4, 28), tweeter, C.magenta)
  }
}

function buildCowl({ gloss, satin, neon }: Molds) {
  satin.add(
    grid(
      48,
      36,
      (u, v) => {
        cowlCurve.getPoint(v, v2)
        return cowlAt(2 * u - 1, v2.x, v2.y)
      },
      true,
    ),
    I,
    C.shell,
  )
  // Magenta along the visor's edge, following its curve down at the ends
  line(
    neon,
    along(30, (t) => {
      const [x, y, z] = cowlAt(lerp(-0.93, 0.93, t), -0.52, 1.004)
      return [x, y, z + 0.004]
    }),
    0.0028,
    C.magenta,
    0.7,
  )
  // Steering column (static; the yoke turns on it): a tapering shroud into the dash under the screen
  const axis = new T.Vector3(0, Math.sin(-wheelTilt), Math.cos(wheelTilt))
  const column = (d: number): XYZ => [wheelAt[0], wheelAt[1] - axis.y * d, wheelAt[2] - axis.z * d]
  satin.add(sweep([column(0.02), column(0.18), column(0.34)], (t) => lerp(0.026, 0.042, t), { radial: 12, ends: true }), I, C.floor)
  // The screen under the visor (dark glass, slightly curved round the driver) on a body that sinks into the dash
  satin.add(roundBox(0.54, 0.13, 0.08, 0.025), frame([cowlX, 0.918, -0.615]), C.shell)
  gloss.add(
    grid(30, 6, (u, v) => {
      const x = lerp(screenX[0], screenX[1], u)
      return [x, lerp(screenBottom, screenTop(x), v), screenZ(x)]
    }),
    I,
    C.glass,
  )
  // Hologram: a faint cyan glow rising from the screen's bottom edge, and the edge itself
  neon.add(
    grid(30, 4, (u, v) => {
      const x = lerp(screenX[0], screenX[1], u)
      return [x, lerp(screenBottom, screenTop(x), v), screenZ(x) + 0.002]
    }),
    I,
    (p) => tmp.set(C.cyan).multiplyScalar(0.09 * (1 - smooth(screenBottom, 0.96, p.y))),
  )
  line(
    neon,
    along(20, (t) => {
      const x = lerp(screenX[0] + 0.01, screenX[1] - 0.01, t)
      return [x, screenBottom + 0.004, screenZ(x) + 0.003]
    }),
    0.0016,
    C.cyan,
    0.8,
  )
  // Gauges: arcs of light with ticks (the last part red) over a faint glow, no numbers; the needles are lamps
  for (const [x, y, z] of dials) {
    const face = frame([x, y, z])
    gloss.add(new T.CircleGeometry(0.058, 32), frame([0, 0, -0.0065], [0, 0, 0], face), '#24263a')
    neon.add(new T.CircleGeometry(0.05, 24), frame([0, 0, -0.005], [0, 0, 0], face), (p) =>
      tmp.set(C.cyan).multiplyScalar(0.16 * Math.max(0, 1 - Math.hypot(p.x - x, p.y - y) / 0.05)),
    )
    const sweepArc = 1.5 * Math.PI
    neon.add(new T.TorusGeometry(0.052, 0.0016, 4, 40, sweepArc).rotateZ(-Math.PI / 4), frame([0, 0, -0.004], [0, 0, 0], face), C.cyan, 0.75)
    neon.add(new T.TorusGeometry(0.0525, 0.002, 4, 8, (40 / 180) * Math.PI).rotateZ(-Math.PI / 4), frame([0, 0, -0.0035], [0, 0, 0], face), C.red)
    neon.add(new T.TorusGeometry(0.036, 0.0009, 3, 32, sweepArc).rotateZ(-Math.PI / 4), frame([0, 0, -0.004], [0, 0, 0], face), C.cyan, 0.35)
    for (let i = 0; i <= 8; i++) {
      const a = -0.75 * Math.PI + (i * 1.5 * Math.PI) / 8
      const r0 = i % 2 ? 0.041 : 0.038
      const tick = (r: number): XYZ => [Math.sin(a) * r, Math.cos(a) * r, -0.0035]
      neon.add(sweep(placed(face, [tick(r0), tick(0.047)]), 0.0011, { radial: 4, seg: 1 }), I, i >= 7 ? C.red : C.cyan)
    }
    gloss.add(ellipsoid(0.007, 0.007, 0.004, 12, 6), face, C.metal)
  }
}

/** The A-pillars and the windscreen header as one arch, the mirrors */
function buildFrame({ gloss, neon }: Molds, paint: string) {
  const eye = new T.Vector3(0.42, 1.2, 0.38)
  const side: XYZ[] = [
    [-0.925, 0.9, -1.03],
    [-0.955, 1.12, -0.83],
    [-0.975, 1.3, -0.63],
    [-0.97, 1.44, -0.46],
    [-0.9, 1.515, -0.345],
    [-0.6, 1.537, -0.302],
  ]
  const arch: XYZ[] = [...side, [0, 1.54, -0.3], ...side.map(([x, y, z]) => [-x, y, z] as XYZ).reverse()]
  gloss.add(sweep(arch, 0.025, { radial: 10, seg: 90, ends: true }), I, paint)
  // Magenta along each pillar's inner face (toward the driver)
  for (const s of [-1, 1]) {
    const inner = side.slice(0, 5).map(([x, y, z]) => {
      const p = new T.Vector3(s * -x, y, z)
      return p.addScaledVector(eye.clone().sub(p).normalize(), 0.024).toArray() as XYZ
    })
    line(neon, inner, 0.003, C.magenta, 0.5)
  }

  // Room mirror: a shallow oval bowl hanging from the header on a stem
  const bowl = (back: number): [number, number][] => [
    [0, -back],
    [0.55, -back * 0.9],
    [0.85, -back * 0.5],
    [1, 0],
    [0.99, 0.012],
    [0.93, 0.018],
  ]
  gloss.add(lathe(bowl(0.02), 32, 0.105, 0.034), roomMirror, paint)
  gloss.add(sweep([[0, 1.52, -0.3], [0, 1.495, -0.305], [0, 1.472, -0.312]], 0.008, { radial: 8, ends: true }), I, C.gun)
  line(neon, placed(roomMirror, arc(0, 0, 0.108, 0.037, 0.2 * Math.PI, 0.8 * Math.PI, 12, 0.006)), 0.0022, C.magenta, 0.6)
  // Side mirrors: teardrop pods on swan-neck stalks from the door tops
  for (const s of [-1, 1]) {
    const m = sideMirror(s)
    gloss.add(lathe(bowl(0.05), 32, 0.09, 0.055), frame([0, 0, 0.015], [0, 0, 0], m), paint)
    gloss.add(
      sweep(
        [
          [s * 0.89, 0.945, -0.41],
          [s * 0.95, 0.97, -0.425],
          [s * 0.995, 1.015, -0.43],
        ],
        (t) => lerp(0.018, 0.012, t),
        { radial: 8 },
      ),
      I,
      paint,
    )
    line(neon, placed(m, arc(0, 0, 0.093, 0.058, 0.15 * Math.PI, 0.85 * Math.PI, 12, 0.02)), 0.0025, C.magenta, 0.6)
  }
}

function buildDoors({ gloss, satin, neon }: Molds) {
  for (const s of [-1, 1]) {
    const doorX = (y: number) => s * (0.89 - 0.014 * Math.sin((Math.PI * (y - 0.06)) / 0.87))
    // The trim, bowing gently into the cabin and darker toward the floor (the kick panel ahead of it is the same sheet)
    satin.add(
      grid(
        40,
        16,
        (u, v) => {
          const y = lerp(0.06, 0.93, v)
          return [doorX(y), y, lerp(-1.02, 0.9, u)]
        },
        s < 0,
      ),
      I,
      (p) => tmp.set(C.trim).multiplyScalar(0.5 + 0.5 * smooth(0.1, 0.9, p.y)),
    )
    // Padded beltline cap that runs on from the dash's wrap, an armrest swoosh falling toward the seat
    satin.add(
      sweep(
        [
          [s * 0.885, 0.955, -0.64],
          [s * 0.887, 0.948, -0.3],
          [s * 0.889, 0.94, 0.2],
          [s * 0.891, 0.935, 0.88],
        ],
        0.034,
        { ry: 0.72, ends: true, radial: 12 },
      ),
      I,
      C.soft,
    )
    const rest: XYZ[] = [
      [s * 0.868, 0.8, -0.5],
      [s * 0.856, 0.715, -0.22],
      [s * 0.846, 0.665, 0.12],
      [s * 0.846, 0.655, 0.52],
    ]
    satin.add(sweep(rest, 0.042, { ry: 0.62, ends: true, radial: 12 }), I, C.soft)
    line(
      neon,
      rest.slice(0, 4).map(([x, y, z], i) => [x - s * 0.012, y + 0.025, z + (i === 0 ? 0.03 : i === 3 ? -0.03 : 0)] as XYZ),
      0.0025,
      C.magenta,
      0.85,
    )
    // Orange and red pinstripes sweeping down toward the rear
    for (const [dy, color] of [
      [0, C.orange],
      [-0.016, C.red],
    ] as const) {
      const pts: XYZ[] = (
        [
          [0.905, -0.6],
          [0.872, -0.2],
          [0.842, 0.3],
          [0.822, 0.86],
        ] as const
      ).map(([y, z]) => [doorX(y + dy) - s * 0.003, y + dy, z])
      line(neon, pts, 0.0022, color, 0.55)
    }
    // Door pull in a dark oval recess (its glow is a lamp)
    gloss.add(ellipsoid(0.012, 0.026, 0.075), frame([doorX(0.8), 0.8, -0.32]), C.hole)
    gloss.add(
      sweep(
        [
          [doorX(0.8) - s * 0.008, 0.8, -0.38],
          [doorX(0.8) - s * 0.02, 0.803, -0.32],
          [doorX(0.8) - s * 0.008, 0.8, -0.26],
        ],
        0.006,
        { radial: 8, ends: true },
      ),
      I,
      C.metal,
    )
    // Speaker: a cone in a padded surround with a cyan ring
    const speaker = frame([doorX(0.33) - s * 0.004, 0.33, -0.28], [0, (s * Math.PI) / -2, 0])
    satin.add(
      lathe(
        [
          [0, 0.012],
          [0.02, 0.011],
          [0.028, 0.002],
          [0.05, -0.012],
          [0.085, -0.004],
          [0.095, 0.004],
          [0.1, 0.006],
        ],
        28,
      ),
      speaker,
      C.floor,
    )
    satin.add(new T.TorusGeometry(0.102, 0.008, 6, 32), speaker, C.soft)
    neon.add(new T.TorusGeometry(0.106, 0.0025, 4, 40), frame([0, 0, 0.006], [0, 0, 0], speaker), C.cyan, 0.7)
    // Map pocket
    gloss.add(ellipsoid(0.02, 0.045, 0.24), frame([doorX(0.22), 0.22, 0.12]), C.hole)
  }
}

/** Floor, mats, pedals, the waterfall console with the shifter, the nitro button under its flip cover, the handbrake */
function buildConsole({ gloss, satin, neon }: Molds) {
  satin.add(grid(1, 1, (u, v) => [lerp(-0.89, 0.89, u), 0.06, lerp(-1.02, 0.92, v)], true), I, C.floor)
  for (const s of [-1, 1]) {
    const mat = frame([s * 0.45, 0.063, -0.42], [-Math.PI / 2, 0, 0])
    satin.add(flat(roundRect(0.5, 0.75, 0.07)), mat, C.floor, 0.75)
    const edge = roundRect(0.5, 0.75, 0.07)
    edge.holes.push(roundRect(0.488, 0.738, 0.064))
    satin.add(flat(edge), frame([0, 0, 0.0025], [0, 0, 0], mat), C.orange, 1.6)
  }
  ;[
    [0.27, 0.09],
    [0.41, 0.09],
    [0.55, 0.14],
  ].forEach(([x, h]) => {
    gloss.add(extrude(roundRect(x > 0.5 ? 0.05 : 0.065, h, 0.018), 0.008, 0.003), frame([x, 0.2, -0.84], [-0.5, 0, 0]), C.metal)
    gloss.add(
      sweep(
        [
          [x, 0.24, -0.86],
          [x, 0.38, -0.88],
          [x, 0.5, -0.96],
        ],
        0.008,
        { radial: 6 },
      ),
      I,
      C.gun,
    )
  })

  // The console: a rounded section along a spine that pours down from the dash's middle and runs back between the
  // seats at armrest height
  const spine = new T.CatmullRomCurve3(
    (
      [
        [0.74, -0.74],
        [0.7, -0.6],
        [0.585, -0.44],
        [0.495, -0.31],
        [0.473, -0.18],
        [0.472, 0.1],
        [0.472, 0.46],
      ] as const
    ).map(([y, z]) => new T.Vector3(0, y, z)),
    false,
    'centripetal',
  )
  const section = (top: number, w: number, r = 0.045) => {
    const pts: [number, number][] = []
    for (let i = 0; i < 3; i++) pts.push([-w, lerp(0.06, top - r, i / 3)])
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI - (i / 6) * (Math.PI / 2)
      pts.push([-w + r + Math.cos(a) * r, top - r + Math.sin(a) * r])
    }
    for (let i = 1; i < 5; i++) pts.push([lerp(-w + r, w - r, i / 5), top])
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI / 2 - (i / 6) * (Math.PI / 2)
      pts.push([w - r + Math.cos(a) * r, top - r + Math.sin(a) * r])
    }
    for (let i = 1; i <= 3; i++) pts.push([w, lerp(top - r, 0.06, i / 3)])
    return pts
  }
  const width = (v: number) => lerp(0.13, 0.12, v)
  const columns = section(0.5, 0.1).length - 1
  const p3 = new T.Vector3()
  satin.add(
    grid(
      columns,
      30,
      (u, v) => {
        spine.getPoint(v, p3)
        const [x, y] = section(p3.y, width(v))[Math.round(u * columns)]
        return [x, y, p3.z]
      },
      true,
    ),
    I,
    C.trim,
  )
  const cap = new T.Shape(section(0.472, width(1)).map(([x, y]) => new T.Vector2(x, y)))
  satin.add(flat(cap), frame([0, 0, 0.46]), C.trim)
  // Orange (right) and red (left) pinlines along the top edges
  for (const [s, color] of [
    [1, C.orange],
    [-1, C.red],
  ] as const)
    line(
      neon,
      along(24, (t) => {
        spine.getPoint(lerp(0.17, 1, t), p3)
        return [s * 0.1, p3.y + 0.001, p3.z]
      }),
      0.0025,
      color,
      0.75,
    )
  // A dark glass panel on the waterfall with three glowing switches (orange, red, orange)
  const tangent = new T.Vector3()
  const onSpine = (t: number, x: number, lift: number): XYZ => {
    spine.getPoint(t, p3)
    spine.getTangent(t, tangent)
    return [x, p3.y + tangent.z * lift, p3.z - tangent.y * lift]
  }
  gloss.add(grid(6, 10, (u, v) => onSpine(lerp(0.2, 0.45, v), lerp(-0.08, 0.08, u), 0.003), true), I, C.glass)
  spine.getTangent(0.33, tangent)
  const tilt = Math.atan2(-tangent.y, tangent.z)
  ;[C.orange, C.red, C.orange].forEach((color, i) =>
    neon.add(ellipsoid(0.011, 0.004, 0.016, 12, 6), frame(onSpine(0.33, (i - 1) * 0.045, 0.006), [tilt, 0, 0]), color, 0.8),
  )

  // Shifter: a boot, a stalk and a metal knob with an orange waist ring, a cyan ring at its base
  satin.add(
    lathe(
      [
        [0.046, 0],
        [0.04, 0.01],
        [0.025, 0.03],
        [0.014, 0.06],
        [0.01, 0.09],
      ],
      20,
    ),
    frame([0, 0.473, -0.16], [-Math.PI / 2, 0, 0]),
    C.floor,
  )
  gloss.add(sweep([[0, 0.55, -0.156], [0, 0.6, -0.142]], 0.008, { radial: 8 }), I, C.metal)
  gloss.add(ellipsoid(0.022, 0.026, 0.022), frame([0, 0.615, -0.14]), C.metal)
  neon.add(new T.TorusGeometry(0.0225, 0.002, 4, 28), frame([0, 0.611, -0.14], [Math.PI / 2, 0, 0]), C.orange, 0.9)
  neon.add(new T.TorusGeometry(0.05, 0.003, 4, 32), frame([0, 0.477, -0.16], [Math.PI / 2, 0, 0]), C.cyan)
  // Nitro button (its light is a lamp) under a red flip cover, open
  gloss.add(roundBox(0.07, 0.008, 0.07, 0.0035), frame([0.045, 0.474, 0.06]), C.gun)
  const hinge = frame([0.045, 0.478, 0.025], [-1.2, 0, 0])
  satin.add(extrude(roundRect(0.066, 0.064, 0.012), 0.004, 0.0015), frame([0, 0.003, 0.032], [-Math.PI / 2, 0, 0], hinge), C.red, 1.8)
  // Handbrake in its slot
  gloss.add(ellipsoid(0.022, 0.004, 0.075), frame([-0.07, 0.472, 0.22]), C.hole)
  satin.add(
    sweep(
      [
        [-0.07, 0.47, 0.27],
        [-0.07, 0.52, 0.17],
        [-0.07, 0.565, 0.07],
      ],
      (t) => lerp(0.011, 0.02, smooth(0.45, 0.6, t)),
      { radial: 10, ends: true },
    ),
    I,
    C.floor,
  )
}

function buildSeats({ gloss, satin, neon }: Molds) {
  // Bucket seats: a pedestal on rails, a cushion with a padded front roll and rising side bolsters, a reclined back
  // with wings and a head section with harness slots; orange-red cloth inserts, magenta piping
  for (const sx of [-0.42, 0.42]) {
    const base = frame([sx, 0, 0.36])
    const at = (p: XYZ, parent = base) => frame(p, [0, 0, 0], parent)
    for (const dx of [-0.15, 0.15])
      gloss.add(
        sweep(
          placed(base, [
            [dx, 0.07, -0.26],
            [dx, 0.07, 0.26],
          ]),
          0.012,
          { radial: 6, ends: true },
        ),
        I,
        C.gun,
      )
    satin.add(roundBox(0.36, 0.26, 0.42, 0.05), at([0, 0.2, 0]), C.floor)
    satin.add(roundBox(0.42, 0.1, 0.48, 0.045), at([0, 0.385, 0]), C.seat)
    satin.add(
      sweep(
        placed(base, [
          [-0.17, 0.405, -0.24],
          [0.17, 0.405, -0.24],
        ]),
        0.045,
        { ends: true, radial: 10 },
      ),
      I,
      C.seat,
    )
    satin.add(roundBox(0.24, 0.012, 0.42, 0.005), at([0, 0.432, 0.02]), C.cloth)
    for (const s of [-1, 1]) {
      satin.add(
        sweep(
          placed(base, [
            [s * 0.19, 0.455, 0.22],
            [s * 0.195, 0.47, 0],
            [s * 0.19, 0.5, -0.22],
          ]),
          0.056,
          { ends: true, radial: 12 },
        ),
        I,
        C.bolster,
      )
      line(
        neon,
        placed(base, [
          [s * 0.15, 0.5, 0.2],
          [s * 0.152, 0.515, 0],
          [s * 0.15, 0.535, -0.2],
        ]),
        0.0028,
        C.magenta,
      )
    }
    const back = frame([0, 0.44, 0.24], [0.14, 0, 0], base)
    satin.add(roundBox(0.44, 0.68, 0.08, 0.035), at([0, 0.34, 0.035], back), C.seat)
    satin.add(roundBox(0.3, 0.32, 0.08, 0.06), at([0, 0.84, 0.035], back), C.seat)
    satin.add(roundBox(0.24, 0.58, 0.012, 0.005), at([0, 0.38, -0.008], back), C.cloth)
    satin.add(roundBox(0.18, 0.18, 0.012, 0.006), at([0, 0.84, -0.008], back), C.cloth)
    for (const s of [-1, 1]) {
      gloss.add(ellipsoid(0.022, 0.036, 0.006), at([s * 0.075, 0.72, -0.012], back), C.hole)
      satin.add(
        sweep(
          placed(back, [
            [s * 0.22, 0.04, -0.03],
            [s * 0.225, 0.32, -0.045],
            [s * 0.2, 0.6, -0.05],
            [s * 0.16, 0.76, -0.03],
          ]),
          (t) => lerp(0.066, 0.04, t),
          { ends: true, radial: 12 },
        ),
        I,
        C.bolster,
      )
      line(
        neon,
        placed(back, [
          [s * 0.174, 0.06, -0.08],
          [s * 0.178, 0.33, -0.09],
          [s * 0.17, 0.6, -0.092],
        ]),
        0.003,
        C.magenta,
      )
    }
  }
}

// Rear deck: a sheet like the hood with two headrest fairings rising behind the seats and fading toward the tail
const deckFront = 0.92
const deckBack = 2.12
function deckY(x: number, z: number) {
  const w = Math.min(1, Math.max(0, (z - deckFront) / (deckBack - deckFront)))
  const ax = Math.abs(x)
  const fairing = 0.11 * Math.exp(-(((ax - 0.42) / 0.14) ** 2)) * Math.sqrt(smooth(0, 0.09, w)) * (1 - w) ** 1.6
  return 0.915 - 0.06 * w - 0.04 * (x / 0.92) ** 2 + fairing - 0.14 * smooth(0.86, 0.96, ax) ** 2 - 0.06 * smooth(0.9, 1, w) ** 2
}

function buildRear({ gloss, satin, neon }: Molds, paint: string) {
  satin.add(grid(1, 1, (u, v) => [lerp(-0.88, 0.88, u), lerp(0.06, 0.93, v), 0.92], true), I, C.trim, 0.8)
  gloss.add(
    grid(
      44,
      24,
      (u, v) => {
        const x = 0.96 * Math.sin(((2 * u - 1) * Math.PI) / 2)
        const z = lerp(deckFront, deckBack, v)
        return [x, deckY(x, z), z]
      },
      true,
    ),
    I,
    paint,
  )
  for (const s of [-1, 1]) {
    neon.add(
      grid(
        2,
        20,
        (u, v) => {
          const x = s * (0.13 + (u - 0.5) * 0.12)
          const z = lerp(deckFront + 0.02, deckBack - 0.08, v)
          return [x, deckY(x, z) + 0.003, z]
        },
        s > 0,
      ),
      I,
      (p) => stripe((p.z - deckFront) / (deckBack - deckFront)),
      0.5,
    )
    line(
      neon,
      along(14, (t) => {
        const z = lerp(deckFront, deckBack - 0.04, t)
        return [s * 0.875, deckY(s * 0.875, z) + 0.004, z]
      }),
      0.004,
      C.magenta,
    )
  }
  // Roll hoop: one bent tube with a magenta inlay facing the cabin, two backstays
  const hoop: XYZ[] = [
    [-0.78, 0.9, 0.98],
    [-0.78, 1.18, 0.98],
    [-0.72, 1.36, 0.98],
    [-0.5, 1.44, 0.98],
    [0, 1.46, 0.98],
    [0.5, 1.44, 0.98],
    [0.72, 1.36, 0.98],
    [0.78, 1.18, 0.98],
    [0.78, 0.9, 0.98],
  ]
  gloss.add(sweep(hoop, 0.026, { radial: 10, seg: 70 }), I, C.gun)
  line(
    neon,
    hoop.map(([x, y, z]) => [x * 0.985, y - 0.004, z - 0.026] as XYZ),
    0.0035,
    C.magenta,
  )
  for (const s of [-1, 1]) {
    gloss.add(
      sweep(
        [
          [s * 0.7, 1.38, 1.0],
          [s * 0.7, 1.2, 1.28],
          [s * 0.7, 0.95, 1.6],
        ],
        0.02,
        { radial: 8 },
      ),
      I,
      C.gun,
    )
    gloss.add(roundBox(0.09, 0.012, 0.09, 0.005), frame([s * 0.78, 0.92, 0.98]), C.metal)
  }
}

/** The yoke in its own frame (facing +Z, centre at the hub): an open-topped loop, wing spokes, a glass hub */
function buildYoke(gloss: Mold, satin: Mold, neon: Mold) {
  const half: XYZ[] = [
    [-0.128, 0.086, -0.004],
    [-0.162, 0.062, 0],
    [-0.178, 0.018, 0.004],
    [-0.176, -0.035, 0.004],
    [-0.155, -0.08, 0],
    [-0.105, -0.108, -0.004],
  ]
  const mirrored = half.map(([x, y, z]) => [-x, y, z] as XYZ).reverse()
  const loop: XYZ[] = [...half, [0, -0.118, -0.008], ...mirrored]
  // Thick oval grips, a slimmer bar along the bottom
  const grip = (t: number) => 1 - smooth(0.2, 0.36, Math.min(t, 1 - t))
  satin.add(
    sweep(loop, (t) => lerp(0.0145, 0.021, grip(t)), { ry: 1.2, up: [0, 0, 1], ends: true, radial: 12, seg: 60 }),
    I,
    (p) => tmp.set(Math.abs(p.x) > 0.14 ? C.grip : C.trim),
  )
  // Wing spokes rise 20° to the grips, so a portrait screen (eye above the hub) still shows them over its bottom edge
  for (const s of [-1, 1])
    gloss.add(
      sweep(
        [
          [s * 0.05, 0.012, 0.004],
          [s * 0.11, 0.034, 0.002],
          [s * 0.168, 0.058, 0],
        ],
        0.016,
        { ry: 0.38, up: [0, 0, 1], radial: 10 },
      ),
      I,
      C.gun,
    )
  gloss.add(
    sweep(
      [
        [0, -0.03, 0.004],
        [0, -0.07, 0],
        [0, -0.112, -0.006],
      ],
      0.012,
      { ry: 0.4, up: [0, 0, 1], radial: 10 },
    ),
    I,
    C.gun,
  )
  // Hub: a glass puck with a magenta halo, a cyan lozenge on its face and the orange mark at its top
  gloss.add(
    lathe(
      [
        [0, 0.034],
        [0.5, 0.032],
        [0.8, 0.026],
        [0.96, 0.014],
        [1, 0],
        [0.95, -0.012],
        [0.6, -0.018],
        [0, -0.02],
      ],
      32,
      0.07,
      0.055,
    ),
    I,
    C.glass,
  )
  line(neon, arc(0, 0, 0.073, 0.058, 0, 2 * Math.PI, 40, 0.004).slice(0, -1), 0.0022, C.magenta, 1, true)
  line(
    neon,
    [
      [0, 0.02, 0.036],
      [0.024, 0, 0.036],
      [0, -0.02, 0.036],
      [-0.024, 0, 0.036],
    ],
    0.0015,
    C.cyan,
    0.9,
    true,
  )
  neon.add(ellipsoid(0.012, 0.0045, 0.006, 12, 6), frame([0, 0.054, 0.014]), C.orange)
  // Cyan along the grips' outer front edges
  for (const s of [-1, 1]) {
    const edge = half.slice(1, 5).map(([x, y, z]) => {
      const d = Math.hypot(x, y)
      return [s * -(x + (x / d) * 0.012), y + (y / d) * 0.012, z + 0.019] as XYZ
    })
    line(neon, s < 0 ? edge : edge.reverse(), 0.0018, C.cyan, 0.8)
  }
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
  const e = new T.Euler()
  const at = (i: number, p: XYZ, s: XYZ, parent?: T.Matrix4, r: XYZ = [0, 0, 0]) => {
    m.compose(new T.Vector3(...p), q.setFromEuler(e.set(...r)), new T.Vector3(...s))
    mesh.setMatrixAt(i, parent ? parent.clone().multiply(m) : m)
  }
  // Shift lights along the cowl's crest, following its arch
  for (let i = 0; i < leds; i++) {
    const u = ((i - 4.5) * 0.058) / cowlHalf
    const a = cowlAt(u - 0.02, -0.6, 1.0186)
    const b = cowlAt(u + 0.02, -0.6, 1.0186)
    at(L.led + i, cowlAt(u, -0.6, 1.0186, 0.004), [0.042, 0.007, 0.02], undefined, [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])])
  }
  at(L.nitro, [0.33, 0.869, -0.557], [0.05, 0.01, 0.003])
  for (let k = 0; k < 3; k++) {
    const h = 0.006 + k * 0.005
    at(L.signal + k, [0.494 + k * 0.016, 0.866 + h / 2, -0.557], [0.01, h, 0.003])
  }
  for (let j = 0; j < repairs; j++) at(L.repair + j, [0.42, 0.885 + j * 0.015, -0.557], [0.03, 0.008, 0.003])
  at(L.button, [0.045, 0.479, 0.06], [0.036, 0.008, 0.036])
  // The door pulls' recesses glow in the section's colour
  ;[-1, 1].forEach((s, i) => at(L.strip + i, [s * 0.864, 0.8, -0.32], [0.002, 0.03, 0.12]))
  ;[-1, 1].forEach((s, side) =>
    pools.forEach(([w, d], l) => at(L.pool + side * 3 + l, [s * 0.46, 0.069 + l * 0.001, -0.62], [w, 0.001, d])),
  )
  at(L.mirror, [0, 0, 0.016], [0.185, 0.046, 0.002], roomMirror)
  at(L.mirror + 1, [0, 0, 0.031], [0.15, 0.08, 0.002], sideMirror(-1))
  at(L.mirror + 2, [0, 0, 0.031], [0.15, 0.08, 0.002], sideMirror(1))
}

function build(paint: string) {
  const molds: Molds = { gloss: new Mold(), satin: new Mold(), neon: new Mold(true), accent: new Mold(true) }
  buildHood(molds, paint)
  buildDash(molds)
  buildCowl(molds)
  buildFrame(molds, paint)
  buildDoors(molds)
  buildConsole(molds)
  buildSeats(molds)
  buildRear(molds, paint)
  const yoke = { gloss: new Mold(), satin: new Mold(), neon: new Mold(true) }
  buildYoke(yoke.gloss, yoke.satin, yoke.neon)
  const solid = (kind: 'gloss' | 'satin') =>
    new T.MeshMatcapMaterial({
      matcap: matcap(kind),
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      fog: false,
    })
  const gloss = solid('gloss')
  const satin = solid('satin')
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
  /** The accent lines: vertex colours carry the brightness, the material's colour follows the section */
  const accent = new T.MeshBasicMaterial({ ...glow, vertexColors: true })
  // Soft ovals: an LED, the mirror glass or a needle is a sphere squashed to its size
  const lampGeometry = new T.SphereGeometry(0.5, 12, 6)
  const lampMaterial = new T.MeshBasicMaterial(glow)
  const lamps = new T.InstancedMesh(lampGeometry, lampMaterial, L.count)
  lamps.renderOrder = glowOrder
  lamps.frustumCulled = false
  lamps.raycast = noRaycast
  placeLamps(lamps)
  // Every instance gets a colour before the first frame, so the material compiles with instance colours
  for (let i = 0; i < L.count; i++) lamps.setColorAt(i, tmp.setRGB(0, 0, 0))
  const geometry = {
    gloss: molds.gloss.finish(),
    satin: molds.satin.finish(),
    neon: molds.neon.finish(),
    accent: molds.accent.finish(),
    wheelGloss: yoke.gloss.finish(),
    wheelSatin: yoke.satin.finish(),
    wheelNeon: yoke.neon.finish(),
  }
  const dispose = () => {
    for (const g of Object.values(geometry)) g.dispose()
    // The matcap textures are shared by every mount and stay
    gloss.dispose()
    satin.dispose()
    lit.dispose()
    accent.dispose()
    lampGeometry.dispose()
    lampMaterial.dispose()
    lamps.dispose()
  }
  return { geometry, gloss, satin, lit, accent, lamps, dispose }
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
  const selected = run.view.setup?.paint
  const paint = run.view.chase ? '#313340' : selected ? paints[selected]?.color ?? C.paint : C.paint
  const parts = useMemo(() => build(paint), [paint])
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
    parts.accent.color.copy(state.accent).multiplyScalar(0.9)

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
    const nitro = allowsNitroBoost(view.setup?.job) && view.nitro >= tuning.nitro.min
    paint(L.nitro, palette.green, nitro ? (view.boosting ? 0.6 + 0.4 * Math.sin(t * 20) : 1) : 0.06)
    for (let k = 0; k < 3; k++) paint(L.signal + k, palette.cyan, view.signal >= 0.5 ? 0.9 : 0.04)
    for (let j = 0; j < repairs; j++) {
      const on = state.repair > 0 && (((t * 10 - j) % repairs) + repairs) % repairs < 2
      paint(L.repair + j, palette.green, on ? 1 : 0.03)
    }
    paint(L.button, palette.cyan, view.boosting ? 1 : nitro ? 0.55 : 0.08)
    for (let i = 0; i < 2; i++) paint(L.strip + i, state.accent, 0.9)
    for (let i = 0; i < 6; i++) paint(L.pool + i, state.accent, [0.008, 0.011, 0.015][i % 3])
    // Mirror flashes reflect the lights of police giving chase.
    let police = false
    for (const car of view.cars) {
      const behind = view.s - car.s
      if (car.active && car.kind === 'police' && car.role === 'pursuit' && behind > 0 && behind <= 80) {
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

  const g = parts.geometry
  return (
    <group>
      <mesh geometry={g.gloss} material={parts.gloss} renderOrder={cabinOrder} raycast={noRaycast} />
      <mesh geometry={g.satin} material={parts.satin} renderOrder={cabinOrder} raycast={noRaycast} />
      <mesh geometry={g.neon} material={parts.lit} renderOrder={glowOrder} raycast={noRaycast} />
      <mesh geometry={g.accent} material={parts.accent} renderOrder={glowOrder} raycast={noRaycast} />
      <group ref={wheel} position={wheelAt} rotation={[wheelTilt, 0, 0]}>
        <mesh geometry={g.wheelGloss} material={parts.gloss} renderOrder={cabinOrder} raycast={noRaycast} />
        <mesh geometry={g.wheelSatin} material={parts.satin} renderOrder={cabinOrder} raycast={noRaycast} />
        <mesh geometry={g.wheelNeon} material={parts.lit} renderOrder={glowOrder} raycast={noRaycast} />
      </group>
      <primitive object={parts.lamps} />
    </group>
  )
}
