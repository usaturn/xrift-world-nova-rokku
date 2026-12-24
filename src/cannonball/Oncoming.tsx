// Oncoming traffic on the far carriageway: only their lights, as streams of headlights
// coming at the player (and tail lights once they have passed). Purely scenery.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { random } from '../build'
import { PRE, POST, length, sample } from './course'
import { oncomingDepth } from './road'
import type { RoadFrame } from './types'
import type { Tracker } from './CourseSky'

const COUNT = 320
const SPAN = PRE + length + POST
const lanes = [12, 15.6, 19.2, 22.8]

const vertex = /* glsl */ `
varying vec2 q;
#include <fog_pars_vertex>
void main() {
  q = (uv - 0.5) * vec2(3.4, 1.5);
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`

const fragment = /* glsl */ `
varying vec2 q;
#include <fog_pars_fragment>
void main() {
  vec2 a = q - vec2(-0.72, 0.0), b = q - vec2(0.72, 0.0);
  float core = exp(-dot(a, a) / 0.018) + exp(-dot(b, b) / 0.018);
  float halo = exp(-dot(a, a) / 0.09) + exp(-dot(b, b) / 0.09);
  // Fade to nothing well inside the card so its edges never show
  float window = smoothstep(1.7, 1.1, abs(q.x)) * smoothstep(0.75, 0.35, abs(q.y));
  vec3 col = gl_FrontFacing
    ? vec3(1.0, 0.95, 0.85) * (core * 1.6 + halo * 0.35)
    : vec3(1.0, 0.08, 0.06) * (core * 1.1 + halo * 0.3);
  col *= window;
  float fogFactor = 0.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
  gl_FragColor = vec4(col * (1.0 - fogFactor * 0.85), 1.0);
}`

export function Oncoming({ track }: { track: Tracker }) {
  const mesh = useRef<T.InstancedMesh>(null)
  const cars = useMemo(() => {
    const rand = random(77)
    return Array.from({ length: COUNT }, () => ({
      s: rand() * SPAN,
      speed: 22 + rand() * 14,
      lane: lanes[Math.floor(rand() * lanes.length)],
      size: rand() < 0.18 ? 1.3 : 1,
    }))
  }, [])
  const material = useMemo(
    () =>
      new T.ShaderMaterial({
        uniforms: T.UniformsUtils.clone(T.UniformsLib.fog),
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        fog: true,
        toneMapped: false,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  const tmp = useMemo(() => ({ f: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame, m: new T.Matrix4(), q: new T.Quaternion(), p: new T.Vector3(), k: new T.Vector3(), up: new T.Vector3(0, 1, 0) }), [])
  useFrame((_, delta) => {
    const inst = mesh.current
    if (!inst) return
    inst.visible = track.active
    if (!track.active) return
    const { f, m, q, p, k, up } = tmp
    const dt = Math.min(delta, 0.1)
    cars.forEach((car, i) => {
      car.s -= car.speed * dt
      if (car.s < 0) car.s += SPAN
      const s = car.s - PRE
      sample(s, f)
      const depth = oncomingDepth(s)
      p.set(f.x + Math.cos(f.yaw) * car.lane, f.y - depth, f.z - Math.sin(f.yaw) * car.lane)
      // Keep distant headlights legible, but don't let them protrude through a tunnel roof.
      const grow = car.size * (1 + p.distanceTo(track.cam) / 140 * Math.max(0, 1 - depth))
      p.y += 0.75 * grow
      q.setFromAxisAngle(up, f.yaw)
      m.compose(p, q, k.set(grow, grow, grow))
      inst.setMatrixAt(i, m)
    })
    inst.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, material, COUNT]} frustumCulled={false}>
      <planeGeometry args={[3.4, 1.5]} />
    </instancedMesh>
  )
}
