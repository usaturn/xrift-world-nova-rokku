// Aircraft over the airport (phase 8): landing airliners that cross low over the road at marks.airport.approach and
// a military transport taking off from the runway, climbing over the road ahead; their navigation, strobe, beacon
// and landing lights; and the airfield's steady lights (runway, taxiway, PAPI, approach bars; the approach lights'
// running flash is Beacons'). The runway and its lights are laid out in scenery/airport.ts.
// While racing (`view` given) the first landing is timed from the player's s and speed (Δs/Δt) so the jet passes
// overhead as the player reaches the approach; without a view (?course= preview) flights simply repeat.
// Models are props/jet.glb, jet-b.glb and cargo.glb (meshy report); far away only their lights show.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { toMain } from './fessler'
import { marks, sample } from './course'
import type { Tracker } from './CourseSky'
import type { SceneView } from './Hideout'
import { glowTexture } from './models'
import { useModels } from './Props'
import { fieldLights, glide, glideAt, onApproach, runway } from './scenery/airport'
import type { RoadFrame } from './types'

type Plane = 'jet' | 'jet-b' | 'cargo'
type LampKind = 'steady' | 'strobe' | 'beacon' | 'landing'
type Lamp = { at: [number, number, number]; col: string; size: number; kind: LampKind }

const RED = '#ff2a1e',
  GREEN = '#30ff70',
  WHITE = '#ffffff',
  LANDING = '#fffbe8'
/** Lights on each model in its glTF frame (front -Z, up +Y), from the meshy report */
const lamps: Record<Plane, Lamp[]> = {
  jet: [
    { at: [-19.4, 6.2, 4.6], col: RED, size: 1.6, kind: 'steady' },
    { at: [19.4, 6.2, 4.6], col: GREEN, size: 1.6, kind: 'steady' },
    { at: [0, 5.4, 24.3], col: WHITE, size: 1.3, kind: 'steady' },
    { at: [0, 14.6, 22.3], col: WHITE, size: 5, kind: 'strobe' },
    { at: [-19.7, 9.6, 5.2], col: WHITE, size: 3.5, kind: 'strobe' },
    { at: [19.7, 9.6, 5.6], col: WHITE, size: 3.5, kind: 'strobe' },
    { at: [0, 2.1, 3.7], col: RED, size: 2.8, kind: 'beacon' },
    { at: [0, 7.4, 2.2], col: RED, size: 2.4, kind: 'beacon' },
    { at: [-3.4, 3.9, -6.4], col: LANDING, size: 8, kind: 'landing' },
    { at: [3.4, 3.9, -6.4], col: LANDING, size: 8, kind: 'landing' },
    { at: [0, 0.9, -19.9], col: LANDING, size: 5, kind: 'landing' },
  ],
  'jet-b': [
    { at: [-20.4, 5.1, 5.0], col: RED, size: 1.6, kind: 'steady' },
    { at: [20.4, 5.1, 5.1], col: GREEN, size: 1.6, kind: 'steady' },
    { at: [0, 5.5, 23.3], col: WHITE, size: 1.3, kind: 'steady' },
    { at: [0, 15.8, 23.6], col: WHITE, size: 5, kind: 'strobe' },
    { at: [0, 1.8, -0.1], col: RED, size: 2.8, kind: 'beacon' },
    { at: [0, 8, 3.3], col: RED, size: 2.4, kind: 'beacon' },
    { at: [-3.5, 3.9, -5.1], col: LANDING, size: 8, kind: 'landing' },
    { at: [3.5, 3.9, -5.1], col: LANDING, size: 8, kind: 'landing' },
    { at: [0, 1.0, -20], col: LANDING, size: 5, kind: 'landing' },
  ],
  cargo: [
    { at: [-21.8, 6.7, -3.1], col: RED, size: 1.6, kind: 'steady' },
    { at: [21.8, 7.0, -2.9], col: GREEN, size: 1.6, kind: 'steady' },
    { at: [0, 6.5, 20.3], col: WHITE, size: 1.3, kind: 'steady' },
    { at: [0, 14.8, 16.7], col: WHITE, size: 5, kind: 'strobe' },
    { at: [0, 0.3, 0], col: RED, size: 2.8, kind: 'beacon' },
    { at: [0, 7.5, 0.3], col: RED, size: 2.4, kind: 'beacon' },
    { at: [-3.7, 1.5, -9.3], col: LANDING, size: 7, kind: 'landing' },
    { at: [3.7, 1.5, -9.3], col: LANDING, size: 7, kind: 'landing' },
  ],
}
const planes: Plane[] = ['jet', 'jet-b', 'cargo']

/** Landing: first seen this far before the crossing, approach speed, roll-out */
const LEAD = 900,
  APPROACH_SPEED = 72,
  TOUCHDOWN = glide.cross / glide.slope
/** Take-off toward the road: starts rolling this far past the threshold, rotates at 62 m/s and climbs at 8° */
const ROLL_FROM = runway.threshold + 1000,
  ROTATE = 62,
  CLIMB = Math.tan((8 * Math.PI) / 180),
  /** Seconds from brake release until the transport is over the road (see takeoff()) */
  TAKEOFF_TO_ROAD = 24.6
/** Only shown while the camera is this close to where the approach crosses the road */
const NEAR_AIRPORT = 2500
/** Lights further than this are drawn at this distance (camera far is 600 m), keeping their apparent size */
const FAR = 560

type Flight = { plane: Plane; kind: 'land' | 'depart'; active: boolean; u: number; speed: number; synced: boolean }

const frame: RoadFrame = { x: 0, y: 0, z: 0, yaw: 0 }
/** Course-local point on the approach line `u` m past the crossing, `up` m over the road there */
function lineLocal(u: number, up: number, out: T.Vector3) {
  const [s, x] = onApproach(u)
  sample(s, frame)
  return out.set(frame.x + Math.cos(frame.yaw) * x, frame.y + up, frame.z - Math.sin(frame.yaw) * x)
}

/** Height over the road, pitch (rad) and whether the landing lights are on, for a flight at `u` */
function attitude(f: Flight) {
  if (f.kind === 'land') {
    const flying = f.u < TOUCHDOWN
    return { up: glideAt(f.u), pitch: flying ? 0.05 : f.u < TOUCHDOWN + 60 ? 0.05 * (1 - (f.u - TOUCHDOWN) / 60) : 0, landing: f.u < TOUCHDOWN + 400 }
  }
  const lift = ROLL_FROM - (ROTATE * ROTATE) / (2 * 4.5)
  const up = f.u < lift ? (lift - f.u) * CLIMB : 0
  return { up, pitch: up > 0 ? Math.min(0.15, up * 0.02) : 0, landing: up < 250 }
}

/** Advance a flight by dt. Landings slow to taxi speed after touchdown; take-offs accelerate down the runway */
function advance(f: Flight, dt: number) {
  if (f.kind === 'land') {
    if (f.u >= TOUCHDOWN) f.speed = Math.max(16, f.speed - 3.5 * dt)
    f.u += f.speed * dt
    if (f.u > runway.threshold + runway.length) f.active = false
  } else {
    f.speed = Math.min(85, f.speed + 4.5 * dt)
    f.u -= f.speed * dt
    if (f.u < -2500) f.active = false
  }
}

const vertex = /* glsl */ `
attribute float lampSize;
attribute vec3 lampColor;
uniform float scale;
varying vec3 tint;
void main() {
  tint = lampColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(lampSize * scale / max(-mv.z, 0.1), 0.0, 256.0);
  gl_Position = projectionMatrix * mv;
}`
const fragment = /* glsl */ `
uniform sampler2D map;
varying vec3 tint;
void main() {
  float a = texture2D(map, gl_PointCoord).a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(tint, a);
}`

function lampMaterial() {
  return new T.ShaderMaterial({
    uniforms: { scale: { value: 360 }, map: { value: glowTexture() } },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
}

function points(count: number) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('lampSize', new T.BufferAttribute(new Float32Array(count), 1))
  g.setAttribute('lampColor', new T.BufferAttribute(new Float32Array(count * 3), 3))
  return g
}

/** CourseScene passes the run's view: besides s it carries the car's speed and the race's elapsed time */
type RunView = SceneView & { speed?: number; elapsed?: number }

export function Flights({ view, track, fessler }: { view?: RunView; track: Tracker; fessler?: boolean }) {
  const models = useModels(planes)
  const material = useMemo(lampMaterial, [])
  const centre = useMemo(() => lineLocal(0, 0, new T.Vector3()), [])
  // The airfield's steady lights, placed once
  const field = useMemo(() => {
    const g = points(fieldLights.length)
    const pos = g.getAttribute('position') as T.BufferAttribute,
      size = g.getAttribute('lampSize') as T.BufferAttribute,
      col = g.getAttribute('lampColor') as T.BufferAttribute
    const c = new T.Color()
    fieldLights.forEach((l, i) => {
      sample(l.s, frame)
      pos.setXYZ(i, frame.x + Math.cos(frame.yaw) * l.x, frame.y + l.up, frame.z - Math.sin(frame.yaw) * l.x)
      size.setX(i, l.size)
      c.set(l.col)
      col.setXYZ(i, c.r, c.g, c.b)
    })
    g.computeBoundingSphere()
    return new T.Points(g, material)
  }, [material])
  // The aircraft's own lights, moved every frame
  const sky = useMemo(() => {
    const list = planes.flatMap((p) => lamps[p])
    const g = points(list.length)
    const col = g.getAttribute('lampColor') as T.BufferAttribute
    const c = new T.Color()
    list.forEach((l, i) => {
      c.set(l.col)
      col.setXYZ(i, c.r, c.g, c.b)
    })
    const p = new T.Points(g, material)
    p.frustumCulled = false
    return p
  }, [material])
  useEffect(
    () => () => {
      field.geometry.dispose()
      sky.geometry.dispose()
      material.dispose()
    },
    [field, sky, material],
  )
  const bodies = useRef<Record<Plane, T.Group | null>>({ jet: null, 'jet-b': null, cargo: null })
  const state = useMemo(
    () => ({
      flights: planes.map((plane): Flight => ({ plane, kind: plane === 'cargo' ? 'depart' : 'land', active: false, u: 0, speed: 0, synced: false })),
      // Player tracking for the timed landing
      lastS: NaN,
      lastElapsed: NaN,
      speed: 0,
      landingArmed: true,
      takeoffArmed: true,
      nextLanding: 0,
      nextTakeoff: 0,
      landings: 0,
      work: { p: new T.Vector3(), q: new T.Vector3(), m: new T.Matrix4(), quat: new T.Quaternion(), e: new T.Euler(0, 0, 0, 'YXZ'), v: new T.Vector3(), one: new T.Vector3(1, 1, 1), buf: new T.Vector2() },
    }),
    [],
  )

  useFrame(({ clock, gl }, delta) => {
    const t = clock.elapsedTime
    const dt = Math.min(delta, 0.1)
    const st = state
    const w = st.work
    const near = track.active && track.cam.distanceTo(centre) < NEAR_AIRPORT
    field.visible = near
    sky.visible = near
    material.uniforms.scale.value = gl.getDrawingBufferSize(w.buf).y * 0.5

    const land = (plane: Plane, synced: boolean) => {
      const f = st.flights.find((x) => x.plane === plane)!
      Object.assign(f, { active: true, u: -LEAD, speed: APPROACH_SPEED, synced })
    }
    const depart = () => Object.assign(st.flights[2], { active: true, u: ROLL_FROM, speed: 0, synced: false })
    const nextLander = (): Plane => (st.landings++ % 2 ? 'jet-b' : 'jet')

    // Player: s, and speed from the run (Δs/Δt when it gives none). A jump of more than 200 m is a new run or a
    // teleport. The timed landing moves on the race's clock, so it stays in step even when frames and race steps
    // differ (the development drive steps the race many times between frames)
    let timeTo = Infinity,
      raceDt = dt
    if (view) {
      const s = fessler ? toMain(view.s) : view.s
      const ds = s - st.lastS
      const jumped = !Number.isFinite(ds) || Math.abs(ds) > 200
      if (jumped && s < marks.airport.approach - 150) st.landingArmed = st.takeoffArmed = true
      if (view.speed !== undefined) st.speed = view.speed
      else if (jumped) st.speed = 0
      else if (dt > 0) st.speed += (ds / dt - st.speed) * Math.min(1, dt * 3)
      st.lastS = s
      if (view.elapsed !== undefined) {
        const e = view.elapsed - st.lastElapsed
        raceDt = Number.isFinite(e) ? Math.min(Math.max(e, 0), 2) : 0
        st.lastElapsed = view.elapsed
      }
      const v = Math.max(st.speed, 25)
      if (s < marks.airport.approach) timeTo = (marks.airport.approach - s) / v
      if (st.landingArmed && timeTo <= LEAD / APPROACH_SPEED) {
        st.landingArmed = false
        land(nextLander(), true)
        st.nextLanding = t + 45
      }
      // The transport crosses the road (over the approach, climbing through about 120 m) while we are 900 m short
      const toPass = (marks.airport.approach - 900 - s) / v
      if (st.takeoffArmed && s < marks.airport.approach - 900 && toPass <= TAKEOFF_TO_ROAD) {
        st.takeoffArmed = false
        depart()
        st.nextTakeoff = t + 60
      }
    }
    // Repeats (and the only schedule in the preview)
    if (near && t >= st.nextLanding && (!view || !st.landingArmed)) {
      const next = nextLander()
      if (!st.flights.find((x) => x.plane === next)!.active) land(next, false)
      st.nextLanding = t + 22.5
    }
    if (near && t >= st.nextTakeoff && (!view || !st.takeoffArmed)) {
      if (!st.flights[2].active) depart()
      st.nextTakeoff = t + 60
    }

    const pos = sky.geometry.getAttribute('position') as T.BufferAttribute,
      size = sky.geometry.getAttribute('lampSize') as T.BufferAttribute
    let i = 0
    for (const f of st.flights) {
      // Keep a timed landing in step with the player until it is over the road
      const timed = f.active && f.kind === 'land' && f.synced && f.u < 0
      if (timed && Number.isFinite(timeTo)) f.speed = Math.min(110, Math.max(50, -f.u / Math.max(timeTo + raceDt, 0.1)))
      if (f.active) advance(f, timed ? raceDt : dt)
      const body = bodies.current[f.plane]
      const list = lamps[f.plane]
      if (!f.active || !near) {
        if (body) body.visible = false
        for (let k = 0; k < list.length; k++) size.setX(i++, 0)
        continue
      }
      const { up, pitch, landing } = attitude(f)
      lineLocal(f.u, up, w.p)
      // Heading along the line in the direction of travel
      lineLocal(f.u + (f.kind === 'land' ? 1 : -1), up, w.q)
      const yaw = Math.atan2(-(w.q.x - w.p.x), -(w.q.z - w.p.z))
      w.e.set(pitch, yaw, 0)
      w.quat.setFromEuler(w.e)
      w.m.compose(w.p, w.quat, w.one)
      if (body) {
        body.visible = w.p.distanceTo(track.cam) < 640
        body.position.copy(w.p)
        body.quaternion.copy(w.quat)
      }
      for (const l of list) {
        const on =
          l.kind === 'steady' ||
          (l.kind === 'landing' && landing) ||
          (l.kind === 'strobe' && (t * 1.1 + (f.plane === 'cargo' ? 0.4 : 0)) % 1 < 0.07) ||
          (l.kind === 'beacon' && (t * 0.9 + 0.5) % 1 < 0.12)
        w.v.set(l.at[0], l.at[1], l.at[2]).applyMatrix4(w.m)
        let k = l.size
        const d = w.v.distanceTo(track.cam)
        if (d > FAR) {
          // Beyond the far plane: draw it at FAR along the same line of sight, at the same apparent size (landing
          // lights a little bigger, so an arriving jet reads as two bright lights far out over the sea)
          w.v.sub(track.cam).multiplyScalar(FAR / d).add(track.cam)
          k *= (FAR / d) * (l.kind === 'landing' ? 2.5 : 1.4)
        }
        pos.setXYZ(i, w.v.x, w.v.y, w.v.z)
        size.setX(i++, on ? k : 0)
      }
    }
    pos.needsUpdate = true
    size.needsUpdate = true
  })

  return (
    <group>
      <primitive object={field} />
      <primitive object={sky} />
      {planes.map((p) => (
        <group
          key={p}
          ref={(g) => {
            bodies.current[p] = g
          }}
          visible={false}
        >
          {models[p]?.parts.map((part, k) => <mesh key={k} geometry={part.geometry} material={part.material} dispose={null} />)}
        </group>
      ))}
    </group>
  )
}
