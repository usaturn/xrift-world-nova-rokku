// Moving lights: searchlight beams (watch towers, gates, the base), lighthouse and airport beacons, radar dishes,
// sequenced flashers and the AR Ferris wheel. Beams fade with distance from the camera instead of relying on fog.
// What moves and where comes from the scenery modules (scenery/index.ts: beams, radars, rabbits, wheel); add to
// those arrays rather than to this file.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { sample } from './course'
import { glowTexture } from './models'
import { beams as spots, rabbits, radars, wheel, type BeamSpot } from './scenery'
import { arLayer } from './types'
import type { RoadFrame } from './types'
import type { Tracker } from './CourseSky'

const vertex = /* glsl */ `
uniform float len;
varying float along;
varying vec3 wp, nrm;
void main() {
  along = -position.y / len;
  vec4 w = modelMatrix * vec4(position, 1.0);
  wp = w.xyz;
  nrm = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const fragment = /* glsl */ `
uniform vec3 tint;
uniform float strength;
varying float along;
varying vec3 wp, nrm;
void main() {
  vec3 v = normalize(cameraPosition - wp);
  float edge = pow(abs(dot(v, normalize(nrm))), 1.4);
  float fade = 1.0 - smoothstep(220.0, 520.0, distance(cameraPosition, wp));
  float a = pow(1.0 - clamp(along, 0.0, 1.0), 1.7) * edge * strength * fade;
  gl_FragColor = vec4(tint * a, 1.0);
}`

type Beam = {
  /** Course-local origin of the beam */
  at: T.Vector3
  len: number
  width: number
  /** Direction from heading, elevation and a sweep: yaw0 + sweep * sin(speed t + phase) */
  yaw0: number
  sweep: number
  speed: number
  phase: number
  elevation: number
  bob: number
  tint: string
  strength: number
  /** Lighthouse: turns continuously instead of sweeping */
  spin?: boolean
}

function at(s: number, x: number, up: number, absolute = false) {
  const f: RoadFrame = sample(s, { x: 0, y: 0, z: 0, yaw: 0 })
  return { p: new T.Vector3(f.x + Math.cos(f.yaw) * x, absolute ? up : f.y + up, f.z - Math.sin(f.yaw) * x), yaw: f.yaw }
}

function beam(spot: BeamSpot, i: number): Beam[] {
  const { p, yaw } = at(spot.s, spot.x, spot.up, spot.absolute)
  if (spot.mode === 'sweep')
    // Watch towers sweep the grounds, away from the road (core draws the beams that sweep the road)
    return [{ at: p, len: 170, width: 8, yaw0: yaw + (spot.turn ?? -Math.PI / 2), sweep: 0.8, speed: 0.45 + (i % 5) * 0.07, phase: i * 1.7, elevation: -0.14, bob: 0.05, tint: spot.tint ?? '#cfe4ff', strength: 0.3 }]
  if (spot.mode === 'sky')
    return [{ at: p, len: 320, width: 10, yaw0: yaw + (spot.turn ?? 0), sweep: 1.2, speed: 0.18 + Math.abs(spot.x) * 0.001, phase: spot.s * 0.01, elevation: 1.05, bob: 0.25, tint: spot.tint ?? '#bcd8ff', strength: 0.2 }]
  // Two opposed beams turning slowly (lighthouses, the airport beacon)
  return [0, Math.PI].map((phase, k) => ({
    at: p,
    len: 420,
    width: 12,
    yaw0: 0,
    sweep: 0,
    speed: 0.55,
    phase,
    elevation: -0.02,
    bob: 0,
    tint: (k ? spot.tint2 : undefined) ?? spot.tint ?? '#fff2c8',
    strength: 0.28,
    spin: true,
  }))
}

function beams(): Beam[] {
  return spots.flatMap((spot, i) => beam(spot, i))
}

/** Wire rings, spokes and cars of the AR Ferris wheel, in its own plane (x, y), axle along z */
function wheelGeometry() {
  const { radius: r } = wheel
  const pts: number[] = []
  const line = (a: number[], b: number[]) => pts.push(...a, ...b)
  const n = 72,
    cars = 18
  for (const z of [-2.2, 2.2])
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2
      line([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(b) * r, Math.sin(b) * r, z])
      line([Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, z], [Math.cos(b) * r * 0.32, Math.sin(b) * r * 0.32, z])
    }
  for (let i = 0; i < cars; i++) {
    const a = (i / cars) * Math.PI * 2,
      c = Math.cos(a) * r,
      s = Math.sin(a) * r
    for (const z of [-2.2, 2.2]) line([0, 0, z], [c, s, z])
    line([c, s, -2.2], [c, s, 2.2])
    const w = 1.6
    for (const [x0, y0, x1, y1] of [
      [-w, -1, w, -1],
      [w, -1, w, -3.4],
      [w, -3.4, -w, -3.4],
      [-w, -3.4, -w, -1],
    ])
      line([c + x0, s + y0, 0], [c + x1, s + y1, 0])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  return g
}

export function Beacons({ track }: { track: Tracker }) {
  const list = useMemo(beams, [])
  const ring = useRef<T.LineSegments>(null)
  const ferris = useMemo(() => {
    const f = sample(wheel.s, { x: 0, y: 0, z: 0, yaw: 0 })
    return {
      geometry: wheelGeometry(),
      // AR is drawn in the glasses, so no fog
      material: new T.LineBasicMaterial({ color: '#ff3fd0', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }),
      position: new T.Vector3(f.x + Math.cos(f.yaw) * wheel.x, f.y + wheel.up, f.z - Math.sin(f.yaw) * wheel.x),
      // Turned 40° from the road so it reads from ahead and from the side
      yaw: f.yaw + 0.7,
    }
  }, [])
  const refs = useRef<(T.Mesh | null)[]>([])
  const geometries = useMemo(
    () =>
      list.map((beam) => {
        const g = new T.CylinderGeometry(0.35, beam.width, beam.len, 20, 1, true)
        g.translate(0, -beam.len / 2, 0)
        return g
      }),
    [list],
  )
  const materials = useMemo(
    () =>
      list.map(
        (beam) =>
          new T.ShaderMaterial({
            uniforms: { len: { value: beam.len }, tint: { value: new T.Color(beam.tint) }, strength: { value: beam.strength } },
            vertexShader: vertex,
            fragmentShader: fragment,
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            side: T.DoubleSide,
            toneMapped: false,
          }),
      ),
    [list],
  )
  useEffect(
    () => () => {
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      ferris.geometry.dispose()
      ferris.material.dispose()
    },
    [geometries, materials, ferris],
  )
  const radarAt = useMemo(() => radars.map((r) => at(r.s, r.x, r.up).p), [])
  const dishes = useRef<(T.Group | null)[]>([])
  const tmp = useMemo(() => ({ d: new T.Vector3(), down: new T.Vector3(0, -1, 0) }), [])
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    list.forEach((beam, i) => {
      const mesh = refs.current[i]
      if (!mesh) return
      mesh.visible = track.active && beam.at.distanceTo(track.cam) < 900
      if (!mesh.visible) return
      const yaw = beam.spin ? beam.speed * t + beam.phase : beam.yaw0 + beam.sweep * Math.sin(beam.speed * t + beam.phase)
      const el = beam.elevation + beam.bob * Math.sin(beam.speed * 1.7 * t + beam.phase * 2)
      // yaw follows three.js: forward = (-sin, 0, -cos)
      tmp.d.set(-Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el))
      mesh.quaternion.setFromUnitVectors(tmp.down, tmp.d)
    })
    dishes.current.forEach((dish, i) => {
      if (!dish) return
      dish.visible = track.active && radarAt[i].distanceTo(track.cam) < 900
      dish.rotation.y -= delta * (1.3 + i * 0.17)
    })
    if (ring.current) {
      ring.current.visible = track.active && arLayer.value > 0.01
      ring.current.rotation.z += delta * 0.12
      ferris.material.opacity = 0.85 * arLayer.value
      ferris.material.color.setHSL(0.86 + 0.08 * Math.sin(t * 0.4), 1, 0.6)
    }
  })
  return (
    <group>
      {list.map((beam, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m
          }}
          position={beam.at}
          geometry={geometries[i]}
          material={materials[i]}
          frustumCulled={false}
        />
      ))}
      <group position={ferris.position} rotation-y={ferris.yaw}>
        <lineSegments ref={ring} geometry={ferris.geometry} material={ferris.material} frustumCulled={false} />
      </group>
      {radarAt.map((p, i) => (
        <group
          key={i}
          ref={(g) => {
            dishes.current[i] = g
          }}
          position={p}
        >
          <mesh position={[0, 1.6, 0]} rotation-x={-0.25}>
            <boxGeometry args={[11, 3.2, 0.5]} />
            <meshBasicMaterial color="#59606c" />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <boxGeometry args={[1.2, 1.6, 1.2]} />
            <meshBasicMaterial color="#3a3f47" />
          </mesh>
          <mesh position={[0, 3.4, 0]}>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshBasicMaterial color="#ff2a1e" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {rabbits.map((rabbit, i) => (
        <Flashers key={i} rabbit={rabbit} track={track} />
      ))}
    </group>
  )
}

/** One row of sequenced flashers: a flash runs from the first light to the last `rate` times a second */
function Flashers({ rabbit, track }: { rabbit: (typeof rabbits)[number]; track: Tracker }) {
  const points = useMemo(() => rabbit.points.map(([s, x, up]) => at(s, x, up).p), [rabbit])
  const mesh = useMemo(() => {
    const material = new T.MeshBasicMaterial({
      map: glowTexture(),
      color: rabbit.tint ?? '#f4fbff',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
    const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, Math.max(1, points.length))
    m.frustumCulled = false
    return m
  }, [points, rabbit])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      ;(mesh.material as T.Material).dispose()
    },
    [mesh],
  )
  const work = useMemo(() => ({ m: new T.Matrix4(), v: new T.Vector3() }), [])
  useFrame(({ clock, camera }) => {
    mesh.visible = track.active && points.length > 0 && points[0].distanceTo(track.cam) < 1500
    if (!mesh.visible) return
    const n = points.length
    const lit = ((clock.elapsedTime * rabbit.rate) % 1) * n
    const size = rabbit.size ?? 2.4
    points.forEach((p, i) => {
      const k = lit - i
      const glow = k >= 0 && k < 2 ? 1 - k / 2 : 0
      work.v.setScalar(Math.max(1e-4, size * glow))
      work.m.compose(p, camera.quaternion, work.v)
      mesh.setMatrixAt(i, work.m)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}
