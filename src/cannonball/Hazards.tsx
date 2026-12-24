// Hazards drawn by core inside the course group: the SSS drone (wanted level 3+), the searchlight beams
// sweeping the road (spec 2.15, same towers and sweep as the rules in run.ts), and the roadblock's
// barricade (boards across the closed lanes; BLAKK HOUND cars, army APCs at the base, jeeps by the airfield:
// barricadeAt() in run.ts).
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { searchlightTower } from './course'
import { LimitsGang } from './Limits'
import { ShinseiCrew } from './Shinsei'
import { glowTexture, useModel } from './models'
import { barricadeAt, beamX, towers, type Barricade, type Run } from './run'
import { roadPoint, type RoadFrame } from './types'

/** Searchlight towers stand left of the road (course draws the towers, core the beams) */
const towerSpot = searchlightTower
/** Height of the flashing lamp on each barricade vehicle (the jeep's light bar is at 2.4 m, see the meshy3 report) */
const lampHeight: Record<Barricade, number> = { police: 1.9, apc: 3.9, jeep: 2.7 }
const beamPool = 6
const blockPool = 3

const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false } as const

export function Hazards({ run }: { run: Run }) {
  const drone = useRef<T.Group>(null)
  const beams = useRef<(T.Group | null)[]>([])
  const blocks = useRef<(T.Group | null)[]>([])
  const boards = useRef<T.InstancedMesh>(null)
  const droneModel = useModel('drone')
  const police = useModel('police')
  const apc = useModel('apc')
  const jeep = useModel('jeep')
  const map = glowTexture()
  const { course } = run
  const lights = useMemo(() => course.events.filter((event) => event.kind === 'searchlight'), [course])
  const scratch = useMemo(
    () => ({
      frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame,
      a: { x: 0, y: 0, z: 0 },
      b: { x: 0, y: 0, z: 0 },
      from: new T.Vector3(),
      to: new T.Vector3(),
      up: new T.Vector3(0, 1, 0),
      matrix: new T.Matrix4(),
      quaternion: new T.Quaternion(),
      position: new T.Vector3(),
      scale: new T.Vector3(),
    }),
    [],
  )
  // A cone 1 m long with its tip at the origin, opening along -Y; stretched toward the target each frame.
  const coneGeometry = useMemo(() => new T.ConeGeometry(1, 1, 20, 1, true).translate(0, -0.5, 0), [])
  const boardGeometry = useMemo(() => new T.BoxGeometry(1, 1.1, 0.25).translate(0, 0.55, 0), [])
  useEffect(
    () => () => {
      coneGeometry.dispose()
      boardGeometry.dispose()
    },
    [coneGeometry, boardGeometry],
  )

  useFrame(() => {
    const { view } = run
    const { frame, a, b, from, to, up, matrix, quaternion, position, scale } = scratch
    // Drone: hovers ahead and holds the player in a red cone.
    const d = drone.current
    if (d) {
      d.visible = !!view.drone
      if (view.drone) {
        roadPoint(run.course, view.drone.s, view.drone.x, view.drone.h, frame, a)
        d.position.set(a.x, a.y + Math.sin(run.t * 2.3) * 0.3, a.z)
        d.rotation.set(0.15 * Math.sin(run.t * 1.7), frame.yaw + Math.PI, 0.1 * Math.sin(run.t * 2.1))
        const cone = d.getObjectByName('spot')
        if (cone) {
          roadPoint(run.course, view.s, view.x, 0, frame, b)
          from.set(a.x, a.y, a.z)
          to.set(b.x, b.y, b.z)
          aim(cone, from, to, 2.4, d)
        }
      }
    }
    // Searchlights within sight.
    let used = 0
    for (const event of lights) {
      if (view.s < event.start - 600 || view.s > event.end + 100) continue
      towers(event).forEach((s, k) => {
        const beam = beams.current[used]
        if (!beam || s < view.s - 60 || s > view.s + 600) return
        used++
        beam.visible = true
        roadPoint(run.course, s, towerSpot.x, towerSpot.up, frame, a)
        roadPoint(run.course, s, beamX(k, run.t), 0, frame, b)
        from.set(a.x, a.y, a.z)
        to.set(b.x, b.y, b.z)
        const cone = beam.children[0]
        const pool = beam.children[1]
        aim(cone, from, to, 3, beam)
        pool.position.set(b.x, b.y + 0.06, b.z)
      })
    }
    for (let i = used; i < beamPool; i++) {
      const beam = beams.current[i]
      if (beam) beam.visible = false
    }
    // Barricade across the closed lanes.
    const block = view.roadblock
    const mesh = boards.current
    let count = 0
    let cars = 0
    if (block) {
      const openX = course.laneX(block.lane)
      const halfOpen = block.width / 2
      const who = barricadeAt(course, block.s)
      for (let lane = 0; !block.boardsOnly && lane < course.lanes; lane++) {
        if (lane === block.lane) continue
        const x = course.laneX(lane)
        const vehicle = blocks.current[cars++]
        if (vehicle) {
          vehicle.visible = true
          roadPoint(run.course, block.s + 3, x, 0, frame, a)
          vehicle.position.set(a.x, a.y, a.z)
          vehicle.rotation.set(0, frame.yaw + Math.PI / 2 + (lane - block.lane) * 0.15, 0)
          vehicle.children[0].visible = who === 'police'
          vehicle.children[1].visible = who === 'apc'
          vehicle.children[3].visible = who === 'jeep'
          vehicle.children[2].position.y = lampHeight[who]
        }
      }
      // Boards: one per meter of closed road, leaving the open gap.
      if (mesh)
        for (let x = -course.edge - 1.4; x <= course.edge + 1.4; x += 1.05) {
          if (Math.abs(x - openX) < halfOpen + 0.2 || count >= mesh.count) continue
          roadPoint(run.course, block.s, x, 0, frame, a)
          position.set(a.x, a.y, a.z)
          quaternion.setFromAxisAngle(up, frame.yaw)
          scale.set(1, 1, 1)
          matrix.compose(position, quaternion, scale)
          mesh.setMatrixAt(count++, matrix)
        }
    }
    if (mesh) {
      mesh.visible = count > 0
      for (let i = count; i < mesh.count; i++) mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0))
      mesh.instanceMatrix.needsUpdate = true
    }
    for (let i = cars; i < blockPool; i++) {
      const vehicle = blocks.current[i]
      if (vehicle) vehicle.visible = false
    }
    // Flashing beacons on the barricade vehicles.
    const flash = Math.floor(run.t * 6) % 2 === 0
    for (const vehicle of blocks.current) {
      const lamp = vehicle?.children[2] as T.Mesh | undefined
      if (lamp) (lamp.material as T.MeshBasicMaterial).color.set(flash ? '#ff2040' : '#2a60ff')
    }
  })

  const droneBody = droneModel.scene ? (
    <primitive object={droneModel.scene} scale={1.5} />
  ) : (
    <mesh geometry={droneModel.geometry} material={droneModel.material} scale={1.5} />
  )

  return (
    <group>
      <LimitsGang run={run} />
      <ShinseiCrew run={run} />
      <group ref={drone} visible={false}>
        {droneBody}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.6, 0.5, 0]} renderOrder={5}>
            <planeGeometry args={[0.9, 0.9]} />
            <meshBasicMaterial map={map} {...additive} color={side < 0 ? '#ff2040' : '#2a60ff'} side={T.DoubleSide} />
          </mesh>
        ))}
        <mesh name="spot" geometry={coneGeometry} renderOrder={3}>
          <meshBasicMaterial {...additive} color="#ff2a3a" opacity={0.09} side={T.DoubleSide} fog={false} />
        </mesh>
      </group>
      {Array.from({ length: beamPool }, (_, i) => (
        <group
          key={i}
          ref={(group) => {
            beams.current[i] = group
          }}
          visible={false}
        >
          <mesh geometry={coneGeometry} renderOrder={3}>
            <meshBasicMaterial {...additive} color="#dfefff" opacity={0.07} side={T.DoubleSide} fog={false} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} renderOrder={3}>
            <circleGeometry args={[3, 24]} />
            <meshBasicMaterial map={map} {...additive} color="#eef6ff" opacity={0.55} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={boards} args={[boardGeometry, undefined, 16]} frustumCulled={false} visible={false}>
        <meshBasicMaterial color="#d8282e" />
      </instancedMesh>
      {Array.from({ length: blockPool }, (_, i) => (
        <group
          key={i}
          ref={(group) => {
            blocks.current[i] = group
          }}
          visible={false}
        >
          <mesh geometry={police.geometry} material={police.material} />
          <mesh geometry={apc.geometry} material={apc.material} visible={false} />
          <mesh position={[0, 3.9, 0]} renderOrder={5}>
            <planeGeometry args={[1.4, 1.4]} />
            <meshBasicMaterial map={map} {...additive} color="#ff2040" side={T.DoubleSide} />
          </mesh>
          <mesh geometry={jeep.geometry} material={jeep.material} visible={false} />
        </group>
      ))}
    </group>
  )
}

const scratchInverse = new T.Matrix4()
const local = new T.Vector3()
const axis = new T.Vector3(0, -1, 0)

/** Points a unit cone (tip at the origin, opening along -Y) from `from` to `to`, both in course space */
function aim(cone: T.Object3D, from: T.Vector3, to: T.Vector3, radius: number, parent: T.Object3D) {
  parent.updateMatrixWorld()
  scratchInverse.copy(parent.matrix).invert()
  const tip = local.copy(from).applyMatrix4(scratchInverse)
  const end = to.clone().applyMatrix4(scratchInverse)
  const direction = end.sub(tip)
  const length = direction.length()
  cone.position.copy(tip)
  cone.quaternion.setFromUnitVectors(axis, direction.normalize())
  cone.scale.set(radius, length, radius)
}
