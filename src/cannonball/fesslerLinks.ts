import type { Course, RoadFrame } from './types'

// The two junctions are on the right of the main road. Each ramp makes one
// right turn: out towards the border, or back onto the southbound carriageway.
export const forkS = 5122
export const rejoinS = 6820
export const entryLength = 300
export const exitLength = 300

const radius = 96
const arc = radius * Math.PI / 2
export const exitTurn = exitLength - arc

// Measure from the main road outwards, tracing the returning ramp backwards.
// A quarter circle and a tangent give exact travel distances without a lookup table.
function ramp(base: Course, anchor: number, direction: 1 | -1, distance: number, out: RoadFrame) {
  if (distance <= 0) return base.sample(anchor + direction * distance, out)
  const angle = Math.min(distance, arc) / radius
  const forward = direction * radius * Math.sin(angle)
  const right = radius * (1 - Math.cos(angle)) + Math.max(0, distance - arc)
  // Follow the grade across the junction, then climb to a level viaduct.
  const t = Math.min(1, Math.max(0, (distance - 60) / 160))
  const y = base.sample(anchor + forward, out).y
  base.sample(anchor, out)
  const cos = Math.cos(out.yaw), sin = Math.sin(out.yaw)
  out.x += cos * right - sin * forward
  out.z -= sin * right + cos * forward
  out.y = y + 6 * t * t * (3 - 2 * t)
  out.yaw -= direction * angle
  return out
}

/** Metres since leaving the main road at the fork, extending straight under the entry veil. */
export function entryFrame(base: Course, d: number, out: RoadFrame) {
  return ramp(base, forkS, 1, d, out)
}

/** Metres since leaving the city, merging smoothly into the main road at rejoinS. */
export function exitFrame(base: Course, d: number, out: RoadFrame) {
  return ramp(base, rejoinS, -1, exitLength - d, out)
}
