import type { RunView } from './types'
import { marks } from './course'

export function newChase() {
  const start = marks.base[0]
  return {
    ax5: { s: start + 65, x: 1.8, speed: 61 },
    wing: { s: start - 16, x: 5.4, speed: 74 },
    emp: 0, cooldown: 0, capture: 0, burning: false,
  }
}
export type Chase = ReturnType<typeof newChase>

export function canPulse(chase: Chase, s: number) {
  return !chase.cooldown && Math.abs(chase.ax5.s - s) <= 55
}

/** The escort follows the fugitive. Cut off the front or pin it alongside while the escort closes from behind. */
export function pursue(chase: Chase, view: RunView, dt: number) {
  const { ax5, wing } = chase
  chase.emp = Math.max(0, chase.emp - dt)
  chase.cooldown = Math.max(0, chase.cooldown - dt)
  chase.burning = !chase.emp && view.elapsed % 9 < 3
  const move = (v: number, target: number, rate: number) => v + Math.max(-rate * dt, Math.min(rate * dt, target - v))
  const lane = [1.8, -1.8, -5.4, -1.8, 1.8, 5.4][Math.floor(view.elapsed / 3.5) % 6]
  const gap = ax5.s - view.s
  const cutOff = gap < -4 && gap > -15 && Math.abs(view.x - ax5.x) < 2.4
  if (!chase.emp) ax5.x = move(ax5.x, lane, 3.4)
  ax5.speed = move(ax5.speed, cutOff ? Math.min(view.speed, 65) : chase.emp ? 55 : chase.burning ? 86 : 69, 15)
  ax5.s += ax5.speed * dt
  wing.speed = move(wing.speed, Math.max(20, Math.min(91, ax5.speed + (ax5.s - wing.s - 7) * 1.7)), 22)
  wing.s = Math.min(ax5.s - 5, wing.s + wing.speed * dt)
  wing.x = move(wing.x, ax5.x, 5)
  const support = ax5.s - wing.s < 13 && Math.abs(wing.x - ax5.x) < 2.7
  const beside = Math.abs(gap) < 6 && Math.abs(view.x - ax5.x) < 4.3
  const boxed = support && (cutOff || beside)
  chase.capture = Math.min(1, Math.max(0, chase.capture + (boxed ? (chase.emp ? 1.6 : 0.85) : -0.5) * dt))
  return chase.capture >= 1
}
