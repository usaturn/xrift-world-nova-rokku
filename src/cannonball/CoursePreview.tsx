// DEV ONLY, owned by the course part. Mounted by World.tsx when the URL has ?course (optionally ?course=<s in m>).
// Shows the course without the game so the scenery can be checked before core lands.
import { useEffect } from 'react'
import { useTeleport } from '@xrift/world-components'
import { CourseScene } from './CourseScene'
import { course } from './course'
import { courseOrigin, type RoadFrame } from './types'

export function CoursePreview({ s }: { s: number }) {
  const { teleport } = useTeleport()
  useEffect(() => {
    const f: RoadFrame = { x: 0, y: 0, z: 0, yaw: 0 }
    course.frame(s, f)
    teleport({ position: [courseOrigin[0] + f.x, courseOrigin[1] + f.y + 0.3, courseOrigin[2] + f.z], yaw: (f.yaw * 180) / Math.PI })
  }, [s, teleport])
  return (
    <group position={courseOrigin}>
      <CourseScene />
    </group>
  )
}
