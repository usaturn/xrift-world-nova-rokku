import { carSize, type RunView } from './types'
import { course, marks } from './course'

export function newChase() {
  const start = marks.base[0]
  return {
    ax5: { s: start + 65, x: 1.8, speed: 61 },
    wing: { s: start - 16, x: 5.4, speed: 74 },
    emp: 0, cooldown: 0, capture: 0, burning: false,
  }
}
export type Chase = ReturnType<typeof newChase>

export const pulseRange = 55

export function canPulse(chase: Chase, s: number) {
  return !chase.cooldown && Math.abs(chase.ax5.s - s) <= pulseRange
}

const axLength = (carSize.player.length + carSize.police.length) / 2
const axWidth = (carSize.player.width + carSize.police.width) / 2

// Use the separation at the start of the tick to distinguish a rear impact from a lane change.
// The trailing driver brakes against a bumper. Side contact keeps both cars on the road.
function contact(view: RunView, other: Chase['ax5'], oldGap: number, length: number, width: number) {
  const side = Math.sign(other.x - view.x) || 1
  if (Math.abs(other.x - view.x) >= width) return
  if (oldGap >= length - 1e-6) {
    if (other.s - view.s < length) {
      view.s = other.s - length
      view.speed = Math.min(view.speed, other.speed)
    }
  } else if (oldGap <= -length + 1e-6) {
    if (view.s - other.s < length) {
      other.s = view.s - length
      other.speed = Math.min(other.speed, view.speed)
    }
  } else if (Math.abs(other.s - view.s) < length) {
    other.x = Math.max(-course.edge, Math.min(course.edge, view.x + side * width))
    view.x = other.x - side * width
  }
}

/** Cut off the front or pin the AX5 alongside while the escort closes from behind.
 * If EMP has stalled its boost, the escort can also flank while the player holds the rear. */
export function pursue(chase: Chase, view: RunView, dt: number) {
  const { ax5, wing } = chase
  const previous = view.s - view.speed * dt
  const oldGap = ax5.s - previous
  const oldWing = wing.s - previous
  chase.emp = Math.max(0, chase.emp - dt)
  chase.cooldown = Math.max(0, chase.cooldown - dt)
  chase.burning = !chase.emp && view.elapsed % 9 < 3
  const move = (v: number, target: number, rate: number) => v + Math.max(-rate * dt, Math.min(rate * dt, target - v))
  const lane = [1.8, -1.8, -5.4, -1.8, 1.8, 5.4][Math.floor(view.elapsed / 3.5) % 6]
  const blocked = oldGap < 0 && oldGap > -15 && Math.abs(view.x - ax5.x) < 2.4
  if (!chase.emp) ax5.x = move(ax5.x, lane, 3.4)
  const cruise = chase.emp ? 55 : chase.burning ? 86 : 69
  ax5.speed = move(ax5.speed, blocked ? Math.min(view.speed, cruise) : cruise, 15)
  ax5.s += ax5.speed * dt
  contact(view, ax5, oldGap, axLength, axWidth)

  // With EMP, the escort moves up to the near rear corner instead of following in line.
  const flank = chase.emp > 0 && ax5.s > view.s && Math.abs(view.x - ax5.x) < axWidth
  const flankX = ax5.x + (ax5.x > 0 ? -1 : 1) * course.laneWidth
  wing.x = move(wing.x, flank ? flankX : ax5.x, 5)
  const targetGap = flank ? axLength : 7
  wing.speed = move(wing.speed, Math.max(20, Math.min(91, ax5.speed + (ax5.s - wing.s - targetGap) * 1.7)), 22)
  wing.s = Math.min(ax5.s - axLength, wing.s + wing.speed * dt)
  contact(view, wing, oldWing, carSize.police.length, carSize.police.width)
  const gap = ax5.s - view.s
  const lateral = Math.abs(view.x - ax5.x)
  const support = ax5.s - wing.s < 13 && Math.abs(wing.x - ax5.x) < 2.7
  const cutOff = gap < 0 && gap > -15 && lateral < 2.4
  const beside = Math.abs(gap) < 6 && lateral >= axWidth - 1e-6 && lateral < 4.3
  const assisted = flank && gap < 8 && ax5.s - wing.s < 6 && Math.abs(wing.x - ax5.x) >= axWidth
  const boxed = assisted || (support && (cutOff || beside))
  chase.capture = Math.min(1, Math.max(0, chase.capture + (boxed ? (chase.emp ? 1.6 : 0.85) : -0.5) * dt))
  return chase.capture >= 1
}
