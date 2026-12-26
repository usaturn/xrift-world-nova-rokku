// Traffic and police: one InstancedMesh per vehicle kind (escorts use the black hover sedan), plus one
// instanced layer of billboard lamps (tail lights, headlights, indicators, light bars, practice halos).
// Paint (military olive, gold, escort black, police tiers) is the instance color. `sync.current()` is
// called by Cannonball right after each tick.
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { gangLooks, gangModel, glowTexture, skinLooks, trafficModel, useModel } from './models'
import type { Run, Vehicle } from './run'
import { carSize, roadPoint, type CarKind, type RoadFrame } from './types'

type Fleet = ReturnType<typeof trafficModel>
const kindList: Fleet[] = [
  'compact',
  'sedan',
  'limo',
  'truck',
  'armored',
  'bike',
  'police',
  'dark-tumbler',
  'blackcar',
  'limits',
  'limits-b',
  'limits-head',
  'limits-bike',
  'tanker',
  'mtruck',
  'bus',
]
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
  limits: { y: 0.4, x: 0.39, size: 0.5 },
}
const heights: Record<CarKind, number> = { compact: 1.6, sedan: 1.0, limo: 1.0, truck: 1.6, armored: 1.4, bike: 0.9, police: 1.05, limits: 2.1 }
const roofs = Object.fromEntries(Object.entries(carSize).map(([kind, size]) => [kind, size.height])) as Record<CarKind, number>

const tail = new T.Color('#ff1a2e'),
  brake = new T.Color('#ff4a3a').multiplyScalar(1.6),
  head = new T.Color('#fff3d6'),
  red = new T.Color('#ff1030').multiplyScalar(2),
  blue = new T.Color('#2a60ff').multiplyScalar(2.2),
  amber = new T.Color('#ffa020').multiplyScalar(1.6),
  gold = new T.Color('#ffd040').multiplyScalar(1.4),
  dark = new T.Color(0.05, 0.05, 0.1),
  // LIMITS: toxic yellow-green xenon headlights (flashed to pass), the head's gold eye, exhaust flames
  xenon = new T.Color('#e4ff9a').multiplyScalar(1.6),
  acid = new T.Color('#a8ff1e').multiplyScalar(1.5),
  eye = new T.Color('#ffc02a').multiplyScalar(2),
  flame = new T.Color('#ff8a1e').multiplyScalar(1.4),
  // 新星狂走會 (added by shinsei): red and violet lamps on the roof
  bloodLamp = new T.Color('#ff1a3a').multiplyScalar(2.2),
  violetLamp = new T.Color('#b45cff').multiplyScalar(2),
  // Skins (phase 8): the tanker's amber warning lamp, the army truck's dark red markers, the bus's cyan band
  warning = new T.Color('#ffa21e').multiplyScalar(2.2),
  marker = new T.Color('#c0182a').multiplyScalar(1.3),
  band = new T.Color('#3ef4ff').multiplyScalar(1.4)
// Instance colors multiply the model's texture.
const paints = {
  plain: new T.Color(1, 1, 1),
  military: new T.Color('#8f9a62'),
  // Compensate for the truck's dark grey texture under the night lighting.
  gold: new T.Color('#ffa41b').multiplyScalar(32),
  tutorial: new T.Color('#fff0b8').multiplyScalar(1.25),
  escort: new T.Color(1, 1, 1),
  narukami: new T.Color('#bfceff').multiplyScalar(1.35),
  armoredUnit: new T.Color('#8a9096'),
  limits: new T.Color(1, 1, 1),
  shinsei: new T.Color(1, 1, 1),
}
/** 新星狂走會 (added by shinsei): loud paint over the plain bodies — violet, crimson, pearl white, gold; ハンス crimson, キャサリン pink */
const crewPaints = [
  new T.Color('#a46bff').multiplyScalar(1.25),
  new T.Color('#ff4d6d').multiplyScalar(1.15),
  new T.Color('#ffffff').multiplyScalar(1.2),
  new T.Color('#ffcf5a').multiplyScalar(1.2),
]
const hansPaint = new T.Color('#d8203e').multiplyScalar(1.2),
  queenPaint = new T.Color('#ff7ad9').multiplyScalar(1.3)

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
        if (!car.active && !car.withdrawing) continue
        const fleet = trafficModel(car)
        const mesh = meshes.current[fleet]
        if (!mesh) continue
        // Tankers climb the plant link road over the main road (lift)
        roadPoint(run.course, car.s, car.x, car.lift ?? 0, frame, point)
        position.set(point.x, point.y, point.z)
        quaternion.setFromAxisAngle(up, frame.yaw - car.yaw)
        scale.setScalar(1)
        matrix.compose(position, quaternion, scale)
        const index = counts[fleet]++
        mesh.setMatrixAt(index, matrix)
        const paint = car.crew
          ? car.crew === 'hans'
            ? hansPaint
            : car.crew === 'queen'
              ? queenPaint
              : crewPaints[car.id % crewPaints.length]
          : car.kind === 'police' && car.tier === 1
            ? paints.armoredUnit
            : paints[car.paint]
        mesh.setColorAt(index, car.jet?.narukami ? paints.narukami : paint)
        // Lights: tail lights when seen from behind, headlights once the car is behind the player.
        const size = carSize[car.kind]
        const spot = lampSpot[car.kind]
        const behind = car.s < run.view.s - 1
        const speeding = car.speed > speeds[car.id] + 0.02
        const braking = car.speed < speeds[car.id] - 0.05 || car.speed < 1
        speeds[car.id] = car.speed
        const z = behind ? -size.length / 2 - 0.05 : size.length / 2 + 0.05
        const y = heights[car.kind] * spot.y
        const tint = behind ? head : braking ? brake : tail
        const sides = spot.x === 0 ? [0] : [-1, 1]
        if (car.gang) {
          // LIMITS: flash the headlights at the player (bursts of passing), gold eye on the head, flames when roaring.
          const look = gangLooks[gangModel(car)]
          const on = car.role === 'limits' && car.job >= 0 && car.met
          const passing = on && Math.floor(t * 0.9 + car.id * 0.37) % 2 === 0 && Math.floor(t * 10 + car.id) % 3 !== 0
          if (behind) for (const [x, ly, lz] of look.head) addLamp(x, ly, lz - 0.05, passing ? 2.6 : 0.7, passing ? xenon : acid)
          else for (const [x, ly, lz] of look.tail) addLamp(x, ly, lz + 0.05, 0.55, braking ? brake : tail)
          if (car.gang === 'head') {
            const pulse = 0.6 + 0.4 * Math.sin(t * 6)
            addLamp(0, 0.5, -look.length / 2 + 0.12, 1.1 * pulse + (passing ? 0.8 : 0), eye)
            addLamp(0, look.height + 0.35, 0.3, 0.9 * pulse, eye)
          }
          if (!behind && (speeding || car.job === -2) && Math.random() < 0.7)
            for (const side of car.kind === 'bike' ? [0.15] : [-0.55, 0.55])
              addLamp(side, 0.42, look.length / 2 + 0.25, 0.45 + Math.random() * 0.5, Math.random() < 0.5 ? flame : acid)
        } else if (fleet === 'dark-tumbler') {
          // The nozzle extends beyond the rear armor. Keep the tail lights on the hull.
          for (const side of sides) {
            if (behind) addLamp(side * 0.56, 0.73, -2.29, 0.64, car.jet?.narukami ? band : head)
            else addLamp(side * 0.48, 0.77, 1.79, 0.48, tint)
          }
          if (car.role === 'pursuit' && car.jet && (car.jet.phase === 'warning' || car.jet.phase === 'firing')) {
            const thrust = car.jet.phase === 'firing' ? 1.6 : 0.55
            addLamp(0, 1.24, 2.48, (1.5 + 0.15 * Math.sin(t * 26)) * thrust, car.jet.narukami ? band : flame)
          }
        } else if (car.skin) {
          // Skins: the lamps where they sit on the GLB, and the roof lamps
          const look = skinLooks[car.skin]
          if (behind) for (const [x, ly, lz] of look.head) addLamp(x, ly, lz - 0.05, 0.6, head)
          else for (const [x, ly, lz] of look.tail) addLamp(x, ly, lz + 0.05, 0.55, braking ? brake : tail)
          if (car.skin === 'tanker') {
            // Amber warning lamp at 1.5 Hz
            const on = (t * 1.5 + car.id * 0.31) % 1 < 0.5
            for (const [x, ly, lz] of look.beacon) addLamp(x, ly + 0.15, lz, on ? 1.3 : 0.35, on ? warning : dark)
          } else
            for (const [x, ly, lz] of look.beacon)
              addLamp(x, ly + 0.08, lz, car.skin === 'bus' ? 0.9 : 0.45, car.skin === 'bus' ? band : marker)
        } else for (const side of sides) addLamp(side * size.width * spot.x, y, z, spot.size * (behind ? 1.3 : 1), tint)
        if (car.crew && car.role !== 'down') {
          // 新星狂走會: red and violet lamps flashing on the roof (one on a bike's tail).
          const flash = Math.floor(t * 5 + car.id) % 2 === 0
          const top = roofs[car.kind] + 0.1
          if (car.kind === 'bike') addLamp(0, 1.15, size.length / 2 - 0.2, 0.7, flash ? bloodLamp : violetLamp)
          else {
            addLamp(-0.32, top, 0.1, 0.8, flash ? bloodLamp : violetLamp)
            addLamp(0.32, top, 0.1, 0.8, flash ? violetLamp : bloodLamp)
          }
        }
        // Indicators: amber at the corners on the side the car is moving to.
        if (car.blink !== 0 && Math.floor(t * 3) % 2 === 0) {
          const x = car.blink * size.width * 0.5
          addLamp(x, y, size.length / 2, 0.42, amber)
          addLamp(x, y, -size.length / 2, 0.42, amber)
        }
        if (car.withdrawing) continue // Indicators and brake lights only, no more emergency lights.
        if (car.role === 'down') {
          // Taken down: sparks and smoke-orange flicker.
          addLamp(0, roofs[car.kind] * 0.6, 0, 1.6 + Math.random(), color.setRGB(1.4, 0.55, 0.15))
        } else if (car.kind === 'police' && car.role !== 'patrol') {
          const flash = Math.floor(t * 7 + car.id) % 2 === 0
          const army = fleet === 'dark-tumbler'
          const roof = army ? 1.24 : roofs.police + 0.05
          addLamp(-0.35, roof, 0, 0.9, flash ? (army ? amber : red) : dark)
          addLamp(0.35, roof, 0, 0.9, flash ? dark : blue)
        } else if (car.role === 'pursuit') {
          // An escort turned pursuer: a red dash light.
          const flash = Math.floor(t * 6 + car.id) % 2 === 0
          addLamp(0, roofs.sedan + 0.2, -0.6, 0.7, flash ? red : dark)
        } else if (car.kind === 'armored' && car.cash > 0) {
          // A pair of amber beacons marks a loaded transport even when the AR signal drops.
          const pulse = 0.5 + 0.5 * Math.sin(t * 5 + car.id)
          color.copy(amber).multiplyScalar(0.8 + pulse)
          for (const side of sides) addLamp(side * 0.78, roofs.armored + 0.12, 1.8, 1.1 + pulse * 0.65, color)
        }
        if (car.role === 'gold' && car.cash > 0) {
          // Light the rear corners of the cargo bed even when the roof beacon dims.
          for (const side of sides) addLamp(side * 1.28, 3, size.length / 2 + 0.05, 0.95, gold)
          addLamp(0, roofs.truck + 0.6, 0, 3.5 + Math.sin(t * 4), gold)
        } else if (car.role === 'tutorial' && car.cash > 0) {
          const pulse = 0.6 + 0.4 * Math.sin(t * 4 + car.id)
          addLamp(0, roofs[car.kind] + 0.6, 0, 3.2 * pulse, gold)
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
