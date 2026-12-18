// Snatch effects: bundles of cash (and attaché cases for a jackpot or the gold truck) fly from the robbed
// car to the player's car. Reads run.loot, which the rules fill; drawn inside the course group.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { course } from './course'
import { useModel } from './models'
import type { Loot as Fling, Run } from './run'
import { carSize, cutFrozen, roadPoint, type RoadFrame } from './types'

const pool = { cash: 28, case: 10 }
const flight = 0.5

type Piece = { live: boolean; car: number; age: number; s: number; x: number; up: number; delay: number; spin: number; side: number }

export function Loot({ run }: { run: Run }) {
  const cash = useModel('cash')
  const box = useModel('case')
  const meshes = useRef<Record<Fling['kind'], T.InstancedMesh | null>>({ cash: null, case: null })
  const state = useMemo(
    () => ({
      seen: -1,
      pieces: {
        cash: Array.from({ length: pool.cash }, (): Piece => ({ live: false, car: -1, age: 0, s: 0, x: 0, up: 0, delay: 0, spin: 0, side: 0 })),
        case: Array.from({ length: pool.case }, (): Piece => ({ live: false, car: -1, age: 0, s: 0, x: 0, up: 0, delay: 0, spin: 0, side: 0 })),
      },
      frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame,
      a: { x: 0, y: 0, z: 0 },
      matrix: new T.Matrix4(),
      quaternion: new T.Quaternion(),
      euler: new T.Euler(),
      position: new T.Vector3(),
      scale: new T.Vector3(),
    }),
    [],
  )

  useFrame((_, delta) => {
    const { view } = run
    // Paused (added by pause) or behind a cut's veil: the pieces hang where they are.
    const dt = run.paused || cutFrozen(view.cut) ? 0 : Math.min(delta, 0.05)
    // Launch new pieces from the car they were taken from.
    for (const fling of run.loot) {
      if (fling.id <= state.seen) continue
      state.seen = fling.id
      const car = run.cars[fling.car]
      const pieces = state.pieces[fling.kind]
      for (let n = 0; n < fling.count; n++) {
        const piece = pieces.find((p) => !p.live)
        if (!piece) break
        piece.live = true
        piece.car = car.id
        piece.age = 0
        piece.s = car.s
        piece.x = car.x
        piece.up = carSize[car.kind].height + 0.2
        piece.delay = n * 0.08
        piece.spin = (Math.random() - 0.5) * 14
        piece.side = (Math.random() - 0.5) * 1.2
      }
    }
    const { frame, a, matrix, quaternion, euler, position, scale } = state
    for (const kind of ['cash', 'case'] as const) {
      const mesh = meshes.current[kind]
      if (!mesh) continue
      let count = 0
      for (const piece of state.pieces[kind]) {
        if (!piece.live) continue
        piece.age += dt
        const t = (piece.age - piece.delay) / flight
        if (t >= 1) {
          piece.live = false
          continue
        }
        const k = Math.max(0, t)
        // From the robbed car (followed while it is on the road) toward the windscreen, in an arc.
        const car = run.cars[piece.car]
        if (car.active) {
          piece.s = car.s
          piece.x = car.x
        }
        const s = piece.s + (view.s - 0.6 - piece.s) * k
        const x = piece.x + (view.x + piece.side * (1 - k) - piece.x) * k
        const up = piece.up + (1.25 - piece.up) * k + Math.sin(Math.PI * k) * 1.6
        roadPoint(course, s, x, up, frame, a)
        position.set(a.x, a.y, a.z)
        euler.set(piece.age * piece.spin, frame.yaw + piece.age * piece.spin * 0.7, 0)
        quaternion.setFromEuler(euler)
        scale.setScalar((kind === 'cash' ? 4 : 2.2) * (1 - 0.6 * k))
        matrix.compose(position, quaternion, scale)
        mesh.setMatrixAt(count++, matrix)
      }
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <instancedMesh
        key={'cash' + cash.loaded}
        ref={(mesh) => {
          meshes.current.cash = mesh
          if (mesh) mesh.count = 0
        }}
        args={[cash.geometry, cash.material, pool.cash]}
        frustumCulled={false}
      />
      <instancedMesh
        key={'case' + box.loaded}
        ref={(mesh) => {
          meshes.current.case = mesh
          if (mesh) mesh.count = 0
        }}
        args={[box.geometry, box.material, pool.case]}
        frustumCulled={false}
      />
    </group>
  )
}
