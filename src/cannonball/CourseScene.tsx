// The whole course in course-local coordinates: road, scenery, sky, sea, oncoming lights and beacons.
// Core places it inside a group at courseOrigin. No colliders: driving is computed by core.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { Beacons } from './Beacons'
import { course, guideSigns } from './course'
import { CourseSky, cameraLocal, type Tracker } from './CourseSky'
import { enter, leave } from './fessler'
import { Flights } from './Flights'
import { Hideout } from './Hideout'
import { Oncoming } from './Oncoming'
import { Props } from './Props'
import { Builder, buildGround, buildRoad, kinds, type Kind } from './road'
import { buildScenery } from './scenery'
import { drawSigns, spotTexture } from './signArt'
import { arLayer, type Course, type RunView } from './types'

/** Chunks further than this (beyond their bounding sphere) are hidden. Camera far is 600 m. */
const DRAW = 620
/** The sky and sea only show when the camera is this close to the route */
const NEAR_COURSE = 1500

function buildCourse() {
  const art = drawSigns(guideSigns, course.checkpoints)
  const b = new Builder()
  buildGround(b)
  buildRoad(b)
  buildScenery(b, art)
  const chunks = b.finish().map((parts) => {
    const box = new T.Box3()
    for (const g of Object.values(parts)) {
      g.computeBoundingBox()
      box.union(g.boundingBox!)
    }
    return { parts, sphere: box.getBoundingSphere(new T.Sphere()) }
  })
  return { art, chunks, props: b.props }
}

// Lights keep more of their colour through the fog at middle distance, yet still vanish before the far plane
const lightFog = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, pow( fogFactor, 1.8 ) );
#endif`
function light<M extends T.Material>(m: M) {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', lightFog)
  }
  m.customProgramCacheKey = () => 'course-light'
  return m
}

function makeMaterials(atlas: T.Texture, spot: T.Texture): Record<Kind, T.Material> {
  const side = T.DoubleSide
  return {
    solid: new T.MeshBasicMaterial({ vertexColors: true, side }),
    paint: new T.MeshBasicMaterial({ vertexColors: true, side, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    glow: light(new T.MeshBasicMaterial({ vertexColors: true, side, toneMapped: false })),
    halo: light(new T.MeshBasicMaterial({ vertexColors: true, side, map: spot, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })),
    sign: light(new T.MeshBasicMaterial({ vertexColors: true, side, map: atlas, toneMapped: false })),
    holo: light(new T.MeshBasicMaterial({ vertexColors: true, side, map: atlas, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })),
    blink: light(new T.MeshBasicMaterial({ vertexColors: true, side, toneMapped: false })),
    ar: light(new T.MeshBasicMaterial({ vertexColors: true, side, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })),
    arSign: light(new T.MeshBasicMaterial({ vertexColors: true, side, map: atlas, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })),
  }
}

/**
 * Mounted by core inside <group position={courseOrigin}>. `view` is the run (s, phase, countdown):
 * it opens the hideout shutter and drives the start lamps. Culling and the sky follow the camera.
 */
export function CourseScene({ view, route = course }: { view?: RunView; route?: Course }) {
  // The main road and the seconds printed on its gates are shared by both routes.
  const built = useMemo(buildCourse, [])
  const { art, chunks } = built
  const spot = useMemo(spotTexture, [])
  const materials = useMemo(() => makeMaterials(art.texture, spot), [art, spot])
  const root = useRef<T.Group>(null)
  const groups = useRef<(T.Group | null)[]>([])
  const track = useMemo<Tracker>(() => ({ cam: new T.Vector3(), active: false }), [])
  const sky = useMemo<Tracker>(() => ({ cam: track.cam, active: false }), [track])
  const outline = useMemo(() => course.outline.map(([x, z]) => new T.Vector2(x, z)), [])

  useEffect(
    () => () => {
      for (const { parts } of chunks) for (const g of Object.values(parts)) g.dispose()
      for (const m of Object.values(materials)) m.dispose()
      art.texture.dispose()
      spot.dispose()
    },
    [chunks, materials, art, spot],
  )

  useFrame(({ camera, clock }) => {
    const cam = cameraLocal(root.current, camera, track.cam)
    let near = Infinity
    for (const p of outline) near = Math.min(near, Math.hypot(p.x - cam.x, p.y - cam.z))
    track.active = near < NEAR_COURSE
    sky.active = track.active || !!(route.fessler && view && view.s >= enter - 10 && view.s < leave + 30)
    chunks.forEach(({ sphere }, i) => {
      const g = groups.current[i]
      if (g) g.visible = track.active && sphere.distanceToPoint(cam) < DRAW
    })
    const t = clock.elapsedTime
    // Road and buildings use baked vertex colours, so the sunrise has to light them here.
    const dawn = view?.dawn ?? 0
    const solid = materials.solid as T.MeshBasicMaterial
    solid.color.setRGB(1 + 3 * dawn, 1 + 1.8 * dawn, 1 + dawn)
    const blink = materials.blink as T.MeshBasicMaterial
    blink.color.setScalar(Math.sin(t * 3.4) > 0.3 ? 1 : 0.12)
    const holo = materials.holo as T.MeshBasicMaterial
    const ar = arLayer.value
    holo.opacity = ar * (0.78 + 0.14 * Math.sin(t * 2.1) - (Math.sin(t * 37) > 0.93 ? 0.35 : 0))
    ;(materials.ar as T.MeshBasicMaterial).opacity = ar * (0.75 + 0.2 * Math.sin(t * 3.3))
    ;(materials.arSign as T.MeshBasicMaterial).opacity = ar * (0.9 - (Math.sin(t * 23) > 0.96 ? 0.3 : 0))
  })

  return (
    <group ref={root}>
      <CourseSky track={sky} view={view} />
      {chunks.map(({ parts }, i) => (
        <group
          key={i}
          ref={(g) => {
            groups.current[i] = g
          }}
        >
          {kinds.map((kind) => parts[kind] && <mesh key={kind} geometry={parts[kind]} material={materials[kind]} />)}
        </group>
      ))}
      <Props props={built.props} track={track} />
      <Hideout view={view} />
      <Oncoming track={track} />
      <Beacons track={track} />
      <Flights view={view} track={track} fessler={route.fessler} />
    </group>
  )
}
