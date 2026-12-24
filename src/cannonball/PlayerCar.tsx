// The player's car. Its group is moved every tick (sync.current), and the Seat inside it follows,
// so the seated player's view rides along. The group only follows the road's position, height and
// heading plus a small steering yaw (spec 2.5); roll, shake and the wreck's spin go on the body only
// (in VR the spin stays off the seat too, and the seated body does not shake, so the cabin never jitters next to
// the eyes). Once seated, the exterior model gives way to the cabin (Cockpit.tsx: hood, dashboard, gauges, doors,
// floor, console, seats, roll bar, a steering wheel that turns and lamps that follow the run). Effects (underglow,
// headlights, nitro, wind streaks, sparks, smoke) hang off the same group.
import { useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { Seat, type SeatControlInput, type SeatOccupant } from '@xrift/world-components'
import { course } from './course'
import { Cockpit } from './Cockpit'
import { glowTexture, useBody } from './models'
import { boostSpeed, type Run } from './run'
import { cabinOrder } from './CutVeil'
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
  const model = useBody(run.view.setup?.paint, !!run.view.chase)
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
        // Seated in VR the body holds still too: the cabin shaking right next to the eyes makes people sick.
        const shake = cutFrozen(view.cut) || (xr && seated) ? 0 : run.car.shake * 0.06
        body.current.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6, 0)
        const roll = xr ? 0 : Math.max(-0.07, Math.min(0.07, -run.car.lat * 0.012))
        body.current.rotation.set(0, xr ? -run.car.spin : 0, roll)
      }
      // Smoke from under the hood once the body is badly damaged.
      const puff = smoke.current
      if (puff) {
        const thick = Math.max(0, (view.damage - 0.5) * 2)
        // Hidden behind a cut's veil: it is drawn above the cockpit (see renderOrder), where the veil would not cover it.
        puff.visible = thick > 0 && !view.cut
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
  }, [run, sync, scratch, car, gl, seated])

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
        {seated && <Cockpit run={run} />}
      </group>
      <instancedMesh ref={smoke} args={[undefined, undefined, puffs]} frustumCulled={false} visible={false} renderOrder={cabinOrder + 2}>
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
