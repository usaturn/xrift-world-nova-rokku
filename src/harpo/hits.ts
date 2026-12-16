import { Ray, Sphere, Vector3 } from 'three'
import { hitScale, type bladeStats } from './grades.ts'
import { rangeToWall } from './streets.ts'
import type { Zombie } from './night.ts'

const zones = [
  [1.53, 0.28],
  [1.03, 0.39],
  [0.52, 0.32],
  [0.21, 0.2],
] as const

// Check the unexpanded centre as well as the point of impact. Otherwise a large
// hit zone could extend out of cover, especially behind the narrow signboards.
function visible(from: Vector3, to: Vector3) {
  const sight = new Ray(from)
  sight.lookAt(to)
  return rangeToWall(sight) >= from.distanceTo(to)
}

export function trace(ray: Ray, zombies: Zombie[], grade: number) {
  const floor = ray.direction.y < 0 ? -ray.origin.y / ray.direction.y : Infinity
  const surface = Math.min(floor, rangeToWall(ray))
  const sphere = new Sphere()
  const impact = new Vector3()
  const scale = hitScale(grade)
  const hits: { z: Zombie; distance: number; head: boolean }[] = []
  for (const z of zombies) {
    if (z.fall) continue
    for (const [y, radius] of zones) {
      sphere.center.set(z.x, y * z.size, z.z)
      sphere.radius = radius * z.size * scale
      if (!ray.intersectSphere(sphere, impact)) continue
      const distance = ray.origin.distanceTo(impact)
      if (distance < surface && visible(ray.origin, sphere.center)) hits.push({ z, distance, head: y > 1.4 })
      break
    }
  }
  hits.sort((a, b) => a.distance - b.distance)
  return { hits, surface }
}

// Sweep horizontally so a slight tilt of the camera doesn't miss a shorter target.
export function inSweep(ray: Ray, z: Zombie, { reach, halfAngle }: ReturnType<typeof bladeStats>) {
  if (z.fall) return false
  const dx = z.x - ray.origin.x,
    dz = z.z - ray.origin.z
  const distance = Math.hypot(dx, dz)
  const above = Math.max(0, ray.origin.y - 1.8 * z.size)
  if (distance * distance + above * above > reach * reach) return false
  const { x: forwardX, z: forwardZ } = ray.direction
  const projection = dx * forwardX + dz * forwardZ
  if (projection < distance * Math.hypot(forwardX, forwardZ) * Math.cos(halfAngle)) return false
  return visible(ray.origin, new Vector3(z.x, z.size, z.z))
}

export function withinBlast(center: Vector3, radius: number, z: Zombie) {
  if (z.fall) return false
  const body = new Vector3(z.x, z.size, z.z)
  return body.distanceToSquared(center) <= radius * radius && visible(center, body)
}
