// Traffic and police: one InstancedMesh per vehicle kind (escorts use the black hover sedan), plus one
// instanced layer of billboard lamps (tail lights, headlights, indicators, light bars, practice halos).
// Paint (military olive, gold, escort black, police tiers) is the instance color. `sync.current()` is
// called by Cannonball right after each tick.
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { course } from './course'
import { glowTexture, useModel } from './models'
import type { Run, Vehicle } from './run'
import { carSize, roadPoint, type CarKind, type RoadFrame } from './types'

type Fleet = CarKind | 'blackcar'
const kindList: Fleet[] = ['compact', 'sedan', 'limo', 'truck', 'armored', 'bike', 'police', 'blackcar']
const capacity = 56
const lampCapacity = capacity * 4

// Lamp height and spread as fractions of the body.
const lampSpot: Record<CarKind, { y: number; x: number; size: number }> = {
  compact: { y: 0.75, x: 0.36, size: 0.42 },
  sedan: { y: 0.62, x: 0.38, size: 0.45 },
  limo: { y: 0.65, x: 0.4, size: 0.45 },
  truck: { y: 0.55, x: 0.42, size: 0.5 },
  armored: { y: 0.9, x: 0.4, size: 0.5 },
  bike: { y: 0.75, x: 0, size: 0.35 },
  police: { y: 0.65, x: 0.4, size: 0.45 },
}
const heights: Record<CarKind, number> = { compact: 1.6, sedan: 1.0, limo: 1.0, truck: 1.6, armored: 1.4, bike: 0.9, police: 1.05 }
const roofs = Object.fromEntries(Object.entries(carSize).map(([kind, size]) => [kind, size.height])) as Record<CarKind, number>

const tail = new T.Color('#ff1a2e'),
  brake = new T.Color('#ff4a3a').multiplyScalar(1.6),
  head = new T.Color('#fff3d6'),
  red = new T.Color('#ff1030').multiplyScalar(2),
  blue = new T.Color('#2a60ff').multiplyScalar(2.2),
  amber = new T.Color('#ffa020').multiplyScalar(1.6),
  gold = new T.Color('#ffd040').multiplyScalar(1.4),
  dark = new T.Color(0.05, 0.05, 0.1)
// Instance colors multiply the model's texture.
const paints = {
  plain: new T.Color(1, 1, 1),
  military: new T.Color('#8f9a62'),
  gold: new T.Color('#ffd35a').multiplyScalar(1.5),
  tutorial: new T.Color('#fff0b8').multiplyScalar(1.25),
  escort: new T.Color(1, 1, 1),
  armoredUnit: new T.Color('#8a9096'),
  narukami: new T.Color('#7f8f58'),
}

function Fleet({ kind, meshes }: { kind: Fleet; meshes: MutableRefObject<Partial<Record<Fleet, T.InstancedMesh>>> }) {
  const model = useModel(kind)
  return (
    <instancedMesh
      key={model.loaded ? 'glb' : 'box'}
      ref={(mesh) => {
        if (mesh) {
          mesh.count = 0
          if (!mesh.instanceColor) mesh.setColorAt(0, paints.plain)
          meshes.current[kind] = mesh
        }
      }}
      args={[model.geometry, model.material, capacity]}
      frustumCulled={false}
    />
  )
}

export function Traffic({ run, sync }: { run: Run; sync: MutableRefObject<(() => void) | null> }) {
  const meshes = useRef<Partial<Record<Fleet, T.InstancedMesh>>>({})
  const lamps = useRef<T.InstancedMesh>(null)
  const camera = useThree((state) => state.camera)
  const scratch = useMemo(
    () => ({
      frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame,
      point: { x: 0, y: 0, z: 0 },
      position: new T.Vector3(),
      quaternion: new T.Quaternion(),
      facing: new T.Quaternion(),
      scale: new T.Vector3(1, 1, 1),
      matrix: new T.Matrix4(),
      lamp: new T.Matrix4(),
      up: new T.Vector3(0, 1, 0),
      offset: new T.Vector3(),
      color: new T.Color(),
      counts: {} as Record<Fleet, number>,
      speeds: new Float32Array(capacity),
    }),
    [],
  )
  const lampGeometry = useMemo(() => new T.PlaneGeometry(1, 1), [])
  useEffect(() => () => lampGeometry.dispose(), [lampGeometry])

  useEffect(() => {
    sync.current = () => {
      const { frame, point, position, quaternion, facing, scale, matrix, lamp, up, offset, color, counts, speeds } = scratch
      for (const kind of kindList) counts[kind] = 0
      // Lamps are billboards: they share the camera's orientation (the course group is not rotated).
      camera.getWorldQuaternion(facing)
      const t = run.t
      let lampCount = 0
      const lampMesh = lamps.current
      const addLamp = (x: number, y: number, z: number, size: number, tint: T.Color) => {
        if (!lampMesh || lampCount >= lampCapacity) return
        offset.set(x, y, z).applyMatrix4(matrix)
        scale.setScalar(size)
        lamp.compose(offset, facing, scale)
        lampMesh.setMatrixAt(lampCount, lamp)
        lampMesh.setColorAt(lampCount, tint)
        lampCount++
      }
      for (const car of run.cars as Vehicle[]) {
        if (!car.active) continue
        const fleet: Fleet = car.paint === 'escort' ? 'blackcar' : car.kind
        const mesh = meshes.current[fleet]
        if (!mesh) continue
        roadPoint(course, car.s, car.x, 0, frame, point)
        position.set(point.x, point.y, point.z)
        quaternion.setFromAxisAngle(up, frame.yaw - car.yaw)
        scale.setScalar(1)
        matrix.compose(position, quaternion, scale)
        const index = counts[fleet]++
        mesh.setMatrixAt(index, matrix)
        const paint =
          car.kind === 'police'
            ? car.tier === 1
              ? paints.armoredUnit
              : car.tier === 2
                ? paints.narukami
                : paints.plain
            : paints[car.paint]
        mesh.setColorAt(index, paint)
        // Lights: tail lights when seen from behind, headlights once the car is behind the player.
        const size = carSize[car.kind]
        const spot = lampSpot[car.kind]
        const behind = car.s < run.view.s - 1
        const braking = car.speed < speeds[car.id] - 0.05 || car.speed < 1
        speeds[car.id] = car.speed
        const z = behind ? -size.length / 2 - 0.05 : size.length / 2 + 0.05
        const y = heights[car.kind] * spot.y
        const tint = behind ? head : braking ? brake : tail
        const sides = spot.x === 0 ? [0] : [-1, 1]
        for (const side of sides) addLamp(side * size.width * spot.x, y, z, spot.size * (behind ? 1.3 : 1), tint)
        // Indicators: amber at the corners on the side the car is moving to.
        if (car.blink !== 0 && Math.floor(t * 3) % 2 === 0) {
          const x = car.blink * size.width * 0.5
          addLamp(x, y, size.length / 2, 0.42, amber)
          addLamp(x, y, -size.length / 2, 0.42, amber)
        }
        if (car.role === 'down') {
          // Taken down: sparks and smoke-orange flicker.
          addLamp(0, roofs[car.kind] * 0.6, 0, 1.6 + Math.random(), color.setRGB(1.4, 0.55, 0.15))
        } else if (car.kind === 'police' && car.role !== 'patrol') {
          const flash = Math.floor(t * 7 + car.id) % 2 === 0
          const r = car.tier === 2 ? amber : red
          addLamp(-0.35, roofs.police + 0.05, 0, 0.9, flash ? r : dark)
          addLamp(0.35, roofs.police + 0.05, 0, 0.9, flash ? dark : blue)
        } else if (car.role === 'pursuit') {
          // An escort turned pursuer: a red dash light.
          const flash = Math.floor(t * 6 + car.id) % 2 === 0
          addLamp(0, roofs.sedan + 0.2, -0.6, 0.7, flash ? red : dark)
        } else if (car.kind === 'armored') {
          const pulse = 0.5 + 0.5 * Math.sin(t * 5 + car.id)
          addLamp(0, roofs.armored + 0.08, 0, 0.5 + pulse * 0.3, color.copy(amber).multiplyScalar(0.4 + pulse))
        }
        if ((car.role === 'tutorial' || car.role === 'gold') && car.cash > 0) {
          // Practice marks and the gold truck glow so they read from far away.
          const pulse = 0.6 + 0.4 * Math.sin(t * 4 + car.id)
          addLamp(0, roofs[car.kind] + 0.6, 0, (car.role === 'gold' ? 4.5 : 3.2) * pulse, gold)
        }
      }
      for (const kind of kindList) {
        const mesh = meshes.current[kind]
        if (!mesh) continue
        mesh.count = counts[kind]
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      if (lampMesh) {
        lampMesh.count = lampCount
        lampMesh.instanceMatrix.needsUpdate = true
        if (lampMesh.instanceColor) lampMesh.instanceColor.needsUpdate = true
      }
    }
    return () => {
      sync.current = null
    }
  }, [run, sync, scratch, camera])

  return (
    <group>
      {kindList.map((kind) => (
        <Fleet key={kind} kind={kind} meshes={meshes} />
      ))}
      <instancedMesh
        ref={(mesh) => {
          if (!mesh) return
          lamps.current = mesh
          if (!mesh.instanceColor) mesh.setColorAt(0, tail)
          mesh.count = 0
        }}
        args={[lampGeometry, undefined, lampCapacity]}
        frustumCulled={false}
        renderOrder={5}
      >
        <meshBasicMaterial
          map={glowTexture()}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          toneMapped={false}
          fog={false}
        />
      </instancedMesh>
    </group>
  )
}
