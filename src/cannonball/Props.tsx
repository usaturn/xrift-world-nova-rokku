// GLB landmarks along the course (public/cannonball/props/). scenery/ decides where they stand
// (Builder.prop); this file loads each file once without suspending, turns its materials into night
// versions that need no scene lights, and draws every copy with one InstancedMesh per part and per
// CHUNK of road, so far chunks can be hidden like the batched scenery. Air cars fly over Kisara.
import { useFrame } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { PRE, sample } from './course'
import type { Tracker } from './CourseSky'
import { CHUNK, type Placed, type PropId } from './road'

export type Part = { geometry: T.BufferGeometry; material: T.Material }
/** A loaded prop: every mesh baked into the file's frame with its night material, and its bounding radius */
export type PropModel = { parts: Part[]; radius: number }
type Model = PropModel

/**
 * How each prop is lit. `ambient`: how much of its base colour shows without lights;
 * `glow`: multiplier on its emissive parts; `haze`: fog scale (big landmarks stay visible further).
 */
const looks: Partial<Record<PropId | 'aircar', { ambient?: number; glow?: number; haze?: number }>> = {
  gate: { ambient: 0.9, glow: 2, haze: 0.55 },
  float: { ambient: 1.3, glow: 3.5, haze: 0.45 },
  factory: { ambient: 0.7, glow: 3, haze: 0.55 },
  crane: { ambient: 0.9, glow: 0.35, haze: 0.8 },
  'crane-b': { ambient: 0.9, glow: 0.35, haze: 0.8 },
  ship: { ambient: 0.6, glow: 0.5, haze: 0.7 },
  lighthouse: { ambient: 1.4, glow: 3, haze: 0.7 },
  shop: { ambient: 0.6, glow: 1.6 },
  holo: { ambient: 0.5, glow: 2.2 },
  billboard: { ambient: 0.5, glow: 1.8, haze: 0.8 },
  'billboard-b': { ambient: 0.5, glow: 1.8, haze: 0.8 },
  radar: { ambient: 1.1, glow: 2 },
  toll: { ambient: 1.1, glow: 2 },
  yatai: { ambient: 0.9, glow: 1.6 },
  aircar: { ambient: 2.6, glow: 6 },
  // Phase 8 (Meshy): starting values from the design (C, M.5.4); the owners tune them on screen
  portal: { ambient: 0.9, glow: 2.2, haze: 0.8 },
  vent: { ambient: 0.8, glow: 2.5, haze: 0.55 },
  'h2-tank': { ambient: 1.3, glow: 1.5, haze: 0.6 },
  'h2-tower': { ambient: 0.8, glow: 3, haze: 0.55 },
  'h2-flare': { ambient: 0.7, glow: 2, haze: 0.5 },
  basegate: { ambient: 1.0, glow: 2, haze: 0.8 },
  terminal: { ambient: 1.1, glow: 2.5, haze: 0.5 },
  atc: { ambient: 1.0, glow: 3, haze: 0.45 },
  hangar: { ambient: 0.9, glow: 2, haze: 0.6 },
  jet: { ambient: 1.6, glow: 3, haze: 0.3 },
  'jet-b': { ambient: 1.6, glow: 3, haze: 0.3 },
  cargo: { ambient: 1.3, glow: 2.5, haze: 0.3 },
  tug: { ambient: 1.0, glow: 2, haze: 1 },
  jeep: { ambient: 1.0, glow: 2.5, haze: 1 },
  vtol: { ambient: 1.3, glow: 2.5, haze: 0.3 },
}

/**
 * Night material that ignores scene lights, like the batched scenery: the base colour at `ambient`
 * strength plus the file's emissive parts (MeshBasicMaterial with the emissive map added in the shader)
 */
function nightMaterial(source: T.Material, id: string) {
  const m = source as T.MeshStandardMaterial
  const look = looks[id as PropId] ?? {}
  const out = new T.MeshBasicMaterial({
    map: m.map ?? null,
    color: (m.color ?? new T.Color('#ffffff')).clone().multiplyScalar((look.ambient ?? 0.8) * 0.3),
    vertexColors: m.vertexColors,
    transparent: m.transparent,
    alphaTest: m.alphaTest,
    side: m.side,
  })
  const glow = (m.emissive ?? new T.Color('#000000')).clone().multiplyScalar((m.emissiveIntensity ?? 1) * (look.glow ?? 1.5))
  const glowMap = m.map && m.emissiveMap ? m.emissiveMap : null
  const haze = (look.haze ?? 1) ** 2
  out.onBeforeCompile = (shader) => {
    shader.uniforms.glowColor = { value: glow }
    if (glowMap) shader.uniforms.glowMap = { value: glowMap }
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform vec3 glowColor;\n${glowMap ? 'uniform sampler2D glowMap;\n' : ''}void main() {`)
      .replace('#include <opaque_fragment>', `outgoingLight += glowColor${glowMap ? ' * texture2D(glowMap, vMapUv).rgb' : ''};\n#include <opaque_fragment>`)
    if (haze !== 1)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogF = 1.0 - exp(-fogDensity * fogDensity * ${haze.toFixed(3)} * vFogDepth * vFogDepth);
  #else
    float fogF = smoothstep(fogNear, fogFar / ${Math.sqrt(haze).toFixed(3)}, vFogDepth);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogF);
#endif`,
      )
  }
  out.customProgramCacheKey = () => `prop-${glowMap ? 1 : 0}-${haze.toFixed(3)}`
  return out
}

const models = new Map<string, Promise<Model>>()
/** Loads a GLB once (shared by every caller) with night materials for prop `id`. Load only files that exist: a 404 shows in the console */
export function loadModel(url: string, id: string) {
  let p = models.get(url)
  if (!p) {
    p = new GLTFLoader().loadAsync(url).then((gltf) => {
      const parts: Part[] = []
      gltf.scene.updateMatrixWorld(true)
      const box = new T.Box3()
      gltf.scene.traverse((o) => {
        const mesh = o as T.Mesh
        if (!mesh.isMesh) return
        const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
        geometry.computeBoundingBox()
        box.union(geometry.boundingBox!)
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) parts.push({ geometry, material: nightMaterial(material, id) })
      })
      const sphere = box.getBoundingSphere(new T.Sphere())
      return { parts, radius: sphere.center.length() + sphere.radius }
    })
    models.set(url, p)
  }
  return p
}

/** Props from public/cannonball/props/<id>.glb as they arrive (no suspending); ids missing from the result are still loading */
export function useModels(ids: readonly string[]) {
  const { baseUrl } = useXRift()
  const [ready, setReady] = useState<Record<string, Model>>({})
  const key = ids.join(',')
  useEffect(() => {
    let active = true
    for (const id of key.split(',')) {
      if (!id) continue
      loadModel(baseUrl + 'cannonball/props/' + id + '.glb', id).then(
        (model) => active && setReady((r) => ({ ...r, [id]: model })),
        (error) => console.warn('cannonball prop', id, error),
      )
    }
    return () => {
      active = false
    }
  }, [baseUrl, key])
  return ready
}

const DRAW = 640

type Group = { chunk: number; id: PropId; list: Placed[]; center: T.Vector3; reach: number }

function groupsOf(props: Placed[]) {
  const map = new Map<string, Group>()
  for (const p of props) {
    const chunk = Math.floor((p.s + PRE) / CHUNK)
    const key = chunk + p.id
    let g = map.get(key)
    if (!g) map.set(key, (g = { chunk, id: p.id, list: [], center: new T.Vector3(), reach: 0 }))
    g.list.push(p)
  }
  for (const g of map.values()) {
    for (const p of g.list) g.center.add(new T.Vector3(...p.at))
    g.center.divideScalar(g.list.length)
    for (const p of g.list) g.reach = Math.max(g.reach, g.center.distanceTo(new T.Vector3(...p.at)))
  }
  return [...map.values()]
}

function instances(group: Group, model: Model) {
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0)
  return model.parts.map(({ geometry, material }) => {
    const mesh = new T.InstancedMesh(geometry, material, group.list.length)
    group.list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.yaw)
      m.compose(new T.Vector3(...p.at), q, new T.Vector3(p.scale, p.scale, p.scale))
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    return mesh
  })
}

export function Props({ props, track }: { props: Placed[]; track: Tracker }) {
  const groups = useMemo(() => groupsOf(props), [props])
  const ids = useMemo(() => [...new Set(props.map((p) => p.id)), 'aircar'], [props])
  const ready = useModels(ids)
  const holders = useRef<(T.Group | null)[]>([])
  const meshes = useMemo(() => groups.map((g) => (ready[g.id] ? instances(g, ready[g.id]) : [])), [groups, ready])
  useEffect(() => () => meshes.flat().forEach((m) => m.dispose()), [meshes])

  useFrame(() => {
    groups.forEach((g, i) => {
      const h = holders.current[i]
      if (!h) return
      const model = ready[g.id]
      const far = DRAW + g.reach + (model ? model.radius * Math.max(...g.list.map((p) => p.scale)) : 0)
      h.visible = track.active && g.center.distanceTo(track.cam) < far
    })
  })

  return (
    <group>
      {groups.map((g, i) => (
        <group
          key={g.chunk + g.id}
          ref={(h) => {
            holders.current[i] = h
          }}
        >
          {meshes[i].map((mesh, k) => (
            <primitive key={k} object={mesh} />
          ))}
        </group>
      ))}
      {ready.aircar && <AirCars model={ready.aircar} track={track} />}
    </group>
  )
}

/** Air cars cruising over Kisara in both directions at rooftop height */
const flights = Array.from({ length: 6 }, (_, i) => ({
  speed: (i % 2 ? -1 : 1) * (22 + i * 4),
  x: [-24, 40, -8, 58, 12, -40][i],
  up: 26 + ((i * 7) % 20),
  offset: i * 260,
}))
const FROM = -200,
  SPAN = 1700
/** Middle of the air cars' stretch, to hide them when the camera is far */
const airCentre = (() => {
  const f = sample(FROM + SPAN / 2, { x: 0, y: 0, z: 0, yaw: 0 })
  return new T.Vector3(f.x, 0, f.z)
})()

function AirCars({ model, track }: { model: Model; track: Tracker }) {
  const meshes = useMemo(() => model.parts.map(({ geometry, material }) => new T.InstancedMesh(geometry, material, flights.length)), [model])
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes])
  const work = useMemo(() => ({ f: { x: 0, y: 0, z: 0, yaw: 0 }, m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), p: new T.Vector3(), one: new T.Vector3(1.6, 1.6, 1.6) }), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const near = track.active && track.cam.distanceTo(airCentre) < 2600
    for (const mesh of meshes) mesh.visible = near
    if (!near) return
    flights.forEach((fl, i) => {
      const s = FROM + ((((fl.offset + fl.speed * t) % SPAN) + SPAN) % SPAN)
      const f = sample(s, work.f)
      work.p.set(f.x + Math.cos(f.yaw) * fl.x, f.y + fl.up + Math.sin(t * 0.7 + i) * 1.5, f.z - Math.sin(f.yaw) * fl.x)
      work.e.set(0, f.yaw + (fl.speed < 0 ? Math.PI : 0), Math.sin(t * 0.5 + i) * 0.08)
      work.q.setFromEuler(work.e)
      work.m.compose(work.p, work.q, work.one)
      for (const mesh of meshes) mesh.setMatrixAt(i, work.m)
    })
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  })
  return (
    <group>
      {meshes.map((mesh, k) => (
        <primitive key={k} object={mesh} />
      ))}
    </group>
  )
}
