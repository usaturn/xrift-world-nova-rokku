// The Cannonball hideout before the start: floor and wall colliders so the player can stand and walk
// before boarding, a shutter that rolls up during the countdown, and the three start lamps at s = 40.
// The static walls, signs and props are batched in scenery.ts.
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import type { RapierCollider } from '@react-three/rapier'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import { course, hideout, road, sample } from './course'
import type { Phase, RoadFrame } from './types'

export type SceneView = { s: number; phase?: Phase; countdown?: number }

const SHUTTER = 5.5

function frameAt(s: number) {
  return sample(s, { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame)
}

/** 0 = shut, 1 = fully open */
function opening(view?: SceneView) {
  if (!view?.phase || view.phase === 'boarding') return 0
  if (view.phase === 'countdown') return Math.min(1, Math.max(0, 1 - (view.countdown ?? 3) / 3))
  return 1
}

export function Hideout({ view }: { view?: SceneView }) {
  const { back, front, left, right, height } = hideout
  const mid = (back + front) / 2,
    depth = front - back,
    width = right - left,
    cx = (left + right) / 2
  // The road is straight and flat here, so one frame at the middle places everything
  const f = useMemo(() => frameAt(mid), [mid])
  const shutter = useRef<T.Mesh>(null)
  const gate = useRef<RapierCollider>(null)
  const lamps = useRef<(T.MeshBasicMaterial | null)[]>([])
  const start = useMemo(() => frameAt(40), [])
  const off = useMemo(() => new T.Color('#2a0808'), [])
  const red = useMemo(() => new T.Color('#ff2020'), [])
  const green = useMemo(() => new T.Color('#30ff60'), [])

  useFrame(() => {
    const open = opening(view)
    if (shutter.current) {
      shutter.current.position.y = SHUTTER / 2 + open * (SHUTTER - 0.4)
      shutter.current.scale.y = 1 - open * 0.92
    }
    gate.current?.setEnabled(open < 0.05)
    // Start lamps: one more red each second of the countdown, all green on GO
    const c = view?.phase === 'countdown' ? (view.countdown ?? 3) : null
    const racing = view?.phase === 'race' && view.s < 400
    lamps.current.forEach((m, i) => {
      if (!m) return
      if (racing) m.color.copy(green)
      else if (c !== null && c <= 3 - i) m.color.copy(red)
      else m.color.copy(off)
    })
  })

  // Local frame: x across the road, -z forward along it
  const local = (s: number, x: number): [number, number, number] => [x, 0, -(s - mid)]
  return (
    <group>
      <RigidBody type="fixed" colliders={false} position={[f.x, f.y, f.z]} rotation-y={f.yaw}>
        {/* 6 m thick like Rokku's ground: a slow frame (the physics step can reach 0.5 s) must not drop the player through */}
        <CuboidCollider args={[width / 2 + 1, 3, depth / 2 + 1]} position={[cx, -3, 0]} />
        <CuboidCollider args={[0.2, height / 2, depth / 2]} position={[left - 0.2, height / 2, 0]} />
        <CuboidCollider args={[0.2, height / 2, depth / 2]} position={[right + 0.2, height / 2, 0]} />
        <CuboidCollider args={[width / 2, height / 2, 0.2]} position={[cx, height / 2, -(back - mid) + 0.2]} />
        <CuboidCollider ref={gate} args={[width / 2, height / 2, 0.2]} position={local(front + 0.2, cx).map((v, i) => (i === 1 ? height / 2 : v)) as [number, number, number]} />
      </RigidBody>
      <group position={[f.x, f.y, f.z]} rotation-y={f.yaw}>
        <mesh ref={shutter} position={[cx, SHUTTER / 2, -(front - mid) - 0.1]}>
          <boxGeometry args={[width, SHUTTER, 0.18]} />
          <meshBasicMaterial color="#3a3842" />
        </mesh>
      </group>
      <group position={[start.x, start.y, start.z]} rotation-y={start.yaw}>
        {[-1, 0, 1].map((k, i) => (
          <mesh key={k} position={[(road.left - 0.8 + road.median) / 2 + k * 2.2, 6.9, 0.5]}>
            <circleGeometry args={[0.7, 20]} />
            <meshBasicMaterial
              ref={(m) => {
                lamps.current[i] = m
              }}
              color="#2a0808"
              toneMapped={false}
              side={T.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Where a player waiting in the hideout stands, course-local (for previews) */
export function hideoutSpot() {
  const g = course.garage
  const f = frameAt(g.s)
  return { x: f.x + Math.cos(f.yaw) * (g.x - 3), y: f.y, z: f.z - Math.sin(f.yaw) * (g.x - 3), yaw: f.yaw }
}
