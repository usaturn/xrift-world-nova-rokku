// DEV ONLY, owned by the course part. Mounted by World.tsx when the URL has ?course: ?course=<s in m>,
// ?course=<section id> (e.g. ?course=gate) or ?course=garage (inside the hideout). Shows the course without the game.
// Extra query parameters: &x=<lateral m, + = right> &h=<height above the road> &look=<degrees, + = left>
import { useFrame, useThree } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { useTeleport } from '@xrift/world-components'
import { CourseScene } from './CourseScene'
import { course } from './course'
import { courseOrigin, roadPoint, type RoadFrame } from './types'

function place(value: string | null, fallback: number) {
  if (value === 'garage') return course.garage.s
  const section = course.sections.find((x) => x.id === value)
  if (section) return section.start + 40
  return fallback
}

export function CoursePreview({ s: given }: { s: number }) {
  const { teleport } = useTeleport()
  const scene = useThree((root) => root.scene)
  const s = useMemo(() => place(new URLSearchParams(window.location.search).get('course'), given), [given])
  const spot = useMemo(() => {
    const query = new URLSearchParams(window.location.search)
    const num = (key: string, fallback: number) => {
      const n = Number(query.get(key) ?? NaN)
      return Number.isFinite(n) ? n : fallback
    }
    const f: RoadFrame = { x: 0, y: 0, z: 0, yaw: 0 }
    const p = roadPoint(course, s, num('x', s < 0 ? -6 : -1.8), num('h', 0), f, { x: 0, y: 0, z: 0 })
    return { p, yaw: f.yaw, look: num('look', 0) }
  }, [s])
  // Stand on a slab where the road is, since the course itself has no colliders.
  // The player may spawn after this mounts, so keep moving them there until they arrive.
  const retry = useRef({ next: 0, until: 60 })
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime
    if (t > retry.current.until || t < retry.current.next) return
    const { p, yaw, look } = spot
    const target = new T.Vector3(courseOrigin[0] + p.x, courseOrigin[1] + p.y + 0.3, courseOrigin[2] + p.z)
    if (camera.getWorldPosition(new T.Vector3()).distanceTo(target) < 30) return
    retry.current.next = t + 1
    teleport({ position: [target.x, target.y, target.z], yaw: (yaw * 180) / Math.PI + look })
  })
  // Night over the course, as Cannonball.tsx does while racing
  useEffect(() => {
    const background = scene.background,
      fog = scene.fog
    const look = course.lookAt(s, { background: '', fog: '', density: 0, accent: '' })
    scene.background = new T.Color(look.background)
    scene.fog = new T.FogExp2(look.fog, look.density)
    return () => {
      scene.background = background
      scene.fog = fog
    }
  }, [scene, s])
  return (
    <group position={courseOrigin}>
      <RigidBody type="fixed" colliders={false} position={[spot.p.x, spot.p.y - 0.5, spot.p.z]} rotation-y={spot.yaw}>
        <CuboidCollider args={[40, 0.5, 40]} />
      </RigidBody>
      <CourseScene />
    </group>
  )
}
