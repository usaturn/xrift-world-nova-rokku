// PLACEHOLDER owned by the course part: replace with the real road, scenery and sky.
import { course } from './course'

export function CourseScene() {
  return (
    <mesh position={[0, -0.05, -course.length / 2]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[course.lanes * course.laneWidth + 2, course.length]} />
      <meshBasicMaterial color="#2a2f3a" />
    </mesh>
  )
}
