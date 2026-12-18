// The player's roadster. Its group is moved every tick (sync.current), and the Seat inside it follows,
// so the seated player's view rides along. The group only follows the road's position, height and
// heading plus a small steering yaw (spec 2.5); roll, shake and the wreck's spin go on the body only
// (in VR the spin stays off the seat too). Once seated, the exterior model gives way to a cockpit
// (hood, dashboard, pillars, neon trim). Effects (underglow, headlights, nitro, wind streaks, sparks,
// smoke) hang off the same group.
import { useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { Seat, type SeatControlInput, type SeatOccupant } from '@xrift/world-components'
import { course } from './course'
import { cabinOrder } from './CutVeil'
import { glowTexture, useModel } from './models'
import { boostSpeed, type Run } from './run'
import { carSize, cockpit, cutFrozen, roadPoint, type RoadFrame } from './types'

/** Driver's seat in car coordinates: right-hand drive, hips just above the cushion */
export const seatSpot = cockpit.seat
const player = carSize.player
const streaks = 48
const puffs = 14

type Props = {
  run: Run
  sync: MutableRefObject<(() => void) | null>
  seatId: string
  onEnter: (occupant: SeatOccupant) => void
  onLeave: (occupant: SeatOccupant) => void
  onControlInput: (input: SeatControlInput, delta: number) => void
  car: MutableRefObject<T.Group | null>
  /** The local player is in the driver's seat: show the cockpit instead of the exterior */
  seated: boolean
  /** Things that ride with the car (the action sphere, the VR dashboard) */
  children?: ReactNode
}

export function PlayerCar({ run, sync, seatId, onEnter, onLeave, onControlInput, car, seated, children }: Props) {
  const model = useModel('player')
  const gl = useThree((state) => state.gl)
  const body = useRef<T.Group>(null)
  const smoke = useRef<T.InstancedMesh>(null)
  const glow = useRef<T.Mesh>(null)
  const flames = useRef<T.Group>(null)
  const beams = useRef<T.Group>(null)
  const brakes = useRef<T.Group>(null)
  const sparks = useRef<T.Mesh>(null)
  const wind = useRef<T.InstancedMesh>(null)
  const map = glowTexture()
  const scratch = useMemo(() => {
    const seeds = Array.from({ length: streaks }, () => ({
      x: (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 5),
      y: 0.2 + Math.random() * 3.2,
      z: -40 + Math.random() * 50,
      length: 2 + Math.random() * 5,
    }))
    return {
      frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame,
      point: { x: 0, y: 0, z: 0 },
      matrix: new T.Matrix4(),
      quaternion: new T.Quaternion(),
      position: new T.Vector3(),
      scale: new T.Vector3(),
      seeds,
      smoke: Array.from({ length: puffs }, (_, i) => ({ age: i / puffs, x: 0, y: 0, z: 0 })),
      last: 0,
    }
  }, [])
  const streakGeometry = useMemo(() => new T.PlaneGeometry(0.03, 1).rotateX(-Math.PI / 2), [])
  const beamGeometry = useMemo(() => {
    const cone = new T.ConeGeometry(2.2, 22, 16, 1, true)
    cone.translate(0, -11, 0)
    cone.rotateX(-Math.PI / 2)
    return cone
  }, [])
  const flameGeometry = useMemo(() => {
    const cone = new T.ConeGeometry(0.13, 1, 10, 1, true)
    cone.translate(0, -0.5, 0)
    cone.rotateX(Math.PI / 2)
    return cone
  }, [])
  useEffect(
    () => () => {
      streakGeometry.dispose()
      beamGeometry.dispose()
      flameGeometry.dispose()
    },
    [streakGeometry, beamGeometry, flameGeometry],
  )

  useEffect(() => {
    sync.current = () => {
      const group = car.current
      if (!group) return
      const { view } = run
      const { frame, point, matrix, quaternion, position, scale, seeds } = scratch
      const xr = gl.xr.isPresenting
      roadPoint(course, view.s, view.x, 0, frame, point)
      group.position.set(point.x, point.y, point.z)
      // VR: half the steering yaw and no spin on the seat, against motion sickness.
      group.rotation.set(0, frame.yaw - run.car.yaw * (xr ? 0.5 : 1) - (xr ? 0 : run.car.spin), 0)
      const t = run.t
      const dt = Math.min(0.05, Math.max(0, t - scratch.last))
      scratch.last = t
      if (body.current) {
        // Behind a cut's veil the run stands still and the shake would never die down: hold the body steady.
        const shake = cutFrozen(view.cut) ? 0 : run.car.shake * 0.06
        body.current.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6, 0)
        const roll = xr ? 0 : Math.max(-0.07, Math.min(0.07, -run.car.lat * 0.012))
        body.current.rotation.set(0, xr ? -run.car.spin : 0, roll)
      }
      // Smoke from under the hood once the body is badly damaged.
      const puff = smoke.current
      if (puff) {
        const thick = Math.max(0, (view.damage - 0.5) * 2)
        puff.visible = thick > 0
        if (thick > 0) {
          scratch.smoke.forEach((p, i) => {
            p.age += dt * 1.6
            if (p.age > 1) {
              p.age -= 1
              p.x = (Math.random() - 0.5) * 0.8
            }
            position.set(p.x, 0.85 + p.age * 1.1, -1.7 + p.age * (2 + view.speed * 0.06))
            scale.setScalar((0.4 + p.age * 1.6) * (0.6 + thick * 0.6))
            matrix.compose(position, quaternion.identity(), scale)
            puff.setMatrixAt(i, matrix)
          })
          puff.instanceMatrix.needsUpdate = true
          ;(puff.material as T.MeshBasicMaterial).opacity = 0.12 + thick * 0.25
        }
      }
      if (glow.current) {
        const material = glow.current.material as T.MeshBasicMaterial
        material.color.setHSL(0.83 - 0.33 * (0.5 + 0.5 * Math.sin(t * 1.3)), 1, 0.55)
        material.opacity = 0.75 + (view.boosting ? 0.25 : 0)
      }
      if (flames.current) {
        flames.current.visible = view.boosting
        flames.current.scale.set(1, 1, 0.8 + Math.random() * 0.9)
      }
      if (beams.current) beams.current.visible = run.ended < 0 || run.ended < 2
      if (brakes.current) brakes.current.scale.setScalar(run.car.braking ? 1.6 : 1)
      if (sparks.current) {
        sparks.current.visible = run.car.scraping > 0.2
        sparks.current.position.set(Math.sign(view.x) * (player.width / 2 + 0.05), 0.35, -1.2 + Math.random() * 0.8)
        sparks.current.scale.setScalar(0.4 + Math.random() * 0.8)
      }
      // Wind streaks flow past at road speed; they fade in above ~140 km/h. 《脱出》's nitro goes past boostSpeed.
      const mesh = wind.current
      if (mesh) {
        const rush = Math.min(1, Math.max(0, (view.speed - 38) / (boostSpeed - 38)))
        mesh.visible = rush > 0.02
        ;(mesh.material as T.MeshBasicMaterial).opacity = Math.min(0.55, rush * 0.5 + (view.boosting ? 0.2 : 0))
        for (let i = 0; i < streaks; i++) {
          const seed = seeds[i]
          seed.z += view.speed * dt
          if (seed.z > 12) {
            seed.z -= 55
            seed.x = (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 5)
            seed.y = 0.2 + Math.random() * 3.2
          }
          position.set(seed.x, seed.y, seed.z)
          scale.set(1, 1, seed.length * (0.4 + rush))
          matrix.compose(position, quaternion.identity(), scale)
          mesh.setMatrixAt(i, matrix)
        }
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    return () => {
      sync.current = null
    }
  }, [run, sync, scratch, car, gl])

  const additive = {
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  } as const
  return (
    <group ref={car}>
      <group ref={body}>
        <mesh geometry={model.geometry} material={model.material} visible={!seated} />
        {seated && <Cockpit />}
      </group>
      <instancedMesh ref={smoke} args={[undefined, undefined, puffs]} frustumCulled={false} visible={false} renderOrder={6}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={map} transparent depthWrite={false} color="#6d6a70" opacity={0.2} side={T.DoubleSide} />
      </instancedMesh>
      {/* Neon underglow */}
      <mesh ref={glow} position={[0, 0.04, 0]} rotation-x={-Math.PI / 2} renderOrder={4}>
        <planeGeometry args={[player.width + 1.6, player.length + 1.4]} />
        <meshBasicMaterial map={map} {...additive} color="#ff3cf0" />
      </mesh>
      {/* Headlights and their beams */}
      <group ref={beams}>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.68, 0.58, -player.length / 2]}>
            <mesh geometry={beamGeometry} rotation-x={-0.035} renderOrder={3}>
              <meshBasicMaterial {...additive} color="#9cc8ff" opacity={0.045} side={T.DoubleSide} fog={false} />
            </mesh>
          </group>
        ))}
      </group>
      {/* Tail lights (brighter while braking) */}
      <group ref={brakes} position={[0, 0.62, player.length / 2 + 0.03]}>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.7, 0, 0]} renderOrder={4}>
            <planeGeometry args={[0.5, 0.3]} />
            <meshBasicMaterial map={map} {...additive} color="#ff2040" side={T.DoubleSide} />
          </mesh>
        ))}
      </group>
      {/* Nitro flames */}
      <group ref={flames} position={[0, 0.38, player.length / 2]} visible={false}>
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={flameGeometry} position={[side * 0.42, 0, 0]} renderOrder={4}>
            <meshBasicMaterial {...additive} color="#5ac8ff" opacity={0.9} side={T.DoubleSide} />
          </mesh>
        ))}
      </group>
      {/* Guardrail sparks */}
      <mesh ref={sparks} visible={false} renderOrder={4}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={map} {...additive} color="#ffb040" side={T.DoubleSide} />
      </mesh>
      <instancedMesh ref={wind} args={[streakGeometry, undefined, streaks]} frustumCulled={false} visible={false}>
        <meshBasicMaterial {...additive} color="#bfe9ff" opacity={0} side={T.DoubleSide} fog={false} />
      </instancedMesh>
      <Seat
        id={seatId}
        position={seatSpot}
        interactionText="乗り込む"
        exitOffset={{ forward: 0, right: 1.6, up: 0.2 }}
        onEnter={onEnter}
        onLeave={onLeave}
        onControlInput={onControlInput}
      >
        {/* Aim target for boarding by hand: the cockpit. Gone once seated, so looking down never swallows the action */}
        {!seated && (
          // Up to eye height, so standing beside the door and looking at the car is enough to aim at it
          <mesh position={[-0.2, 0.65, -0.1]}>
            <boxGeometry args={[1.5, 1.7, 1.2]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        )}
      </Seat>
      {children}
    </group>
  )
}

/**
 * What the driver sees from the seat: hood, dashboard, pillars and neon trim (right-hand drive, -Z ahead).
 * Every material is transparent (the solid ones at full opacity, still writing depth) and every mesh is drawn at
 * cabinOrder, after a cut's veil (CutVeil.tsx), so the cockpit stays in sight while the world outside goes dark.
 */
function Cockpit() {
  const shell = { color: '#0d0e14', transparent: true } as const
  const neon = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false } as const
  // The neon writes no depth: it goes right after the solid parts so they cannot paint over it
  const glowOrder = cabinOrder + 1
  const pillar = (side: number) => (
    <group position={[side * 0.96, 1.22, -0.7]} rotation={[0.85, 0, side * -0.12]}>
      <mesh renderOrder={cabinOrder}>
        <boxGeometry args={[0.05, 0.8, 0.05]} />
        <meshBasicMaterial {...shell} />
      </mesh>
      <mesh position={[side * -0.04, 0, 0]} renderOrder={glowOrder}>
        <boxGeometry args={[0.006, 0.8, 0.012]} />
        <meshBasicMaterial {...neon} color="#ff3cf0" opacity={0.35} />
      </mesh>
    </group>
  )
  return (
    <group>
      {/* Hood, sloping down toward the nose, with neon edges */}
      <mesh position={[0, 0.8, -1.42]} rotation-x={0.07} renderOrder={cabinOrder}>
        <boxGeometry args={[1.82, 0.05, 1.6]} />
        <meshBasicMaterial color="#14131c" transparent />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.9, 0.84, -1.42]} rotation-x={0.07} renderOrder={glowOrder}>
          <boxGeometry args={[0.02, 0.02, 1.6]} />
          <meshBasicMaterial {...neon} color="#ff3cf0" />
        </mesh>
      ))}
      <mesh position={[0, 0.83, -1.42]} rotation-x={0.07} renderOrder={glowOrder}>
        <boxGeometry args={[0.04, 0.012, 1.4]} />
        <meshBasicMaterial {...neon} color="#3ef4ff" opacity={0.6} />
      </mesh>
      {/* Dashboard with a cyan strip and the driver's binnacle */}
      <mesh position={[0, 0.9, -0.72]} renderOrder={cabinOrder}>
        <boxGeometry args={[1.8, 0.22, 0.4]} />
        <meshBasicMaterial {...shell} />
      </mesh>
      <mesh position={[0, 1.012, -0.53]} renderOrder={glowOrder}>
        <boxGeometry args={[1.7, 0.005, 0.01]} />
        <meshBasicMaterial {...neon} color="#3ef4ff" opacity={0.5} />
      </mesh>
      <mesh position={[0.42, 1.03, -0.66]} renderOrder={cabinOrder}>
        <boxGeometry args={[0.4, 0.08, 0.18]} />
        <meshBasicMaterial {...shell} />
      </mesh>
      {/* Steering wheel */}
      <mesh position={[0.42, 0.95, -0.4]} rotation-x={-0.45} renderOrder={cabinOrder}>
        <torusGeometry args={[0.16, 0.02, 8, 28]} />
        <meshBasicMaterial color="#1c1c24" transparent />
      </mesh>
      {/* Pillars, windscreen header and door sills */}
      {pillar(-1)}
      {pillar(1)}
      <mesh position={[0, 1.52, -0.3]} renderOrder={cabinOrder}>
        <boxGeometry args={[1.6, 0.06, 0.1]} />
        <meshBasicMaterial {...shell} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.93, 0.88, 0.1]} renderOrder={cabinOrder}>
          <boxGeometry args={[0.08, 0.12, 1.3]} />
          <meshBasicMaterial {...shell} />
        </mesh>
      ))}
    </group>
  )
}
