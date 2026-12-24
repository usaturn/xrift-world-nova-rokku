// The army's single pursuit car. Distances are metres, speeds m/s, timers in seconds of driving.
import type { Vehicle } from './run'
import type { Jet, RunView } from './types'

export const tumbler = {
  neuro: 2,
  escape: 300,
  jam: 2,
  top: 84,
  jetTop: 95,
  warning: 1,
  burn: 3,
  interval: 12,
  launchGap: 80,
  impact: {
    truck: { speed: 52, recovery: 0.5 },
    armored: { speed: 28, recovery: 2 },
  },
}

export const armyRewards = {
  chasing: { title: 'OVERDRIVE', bonus: 50 },
  escaped: { title: 'GHOST DRIVER', bonus: 100 },
  down: { title: 'GOD SLAYER', bonus: 150 },
}

export function updateJet(jet: Jet, t: number, gap: number) {
  if (jet.phase === 'warning' && t >= jet.ignition) jet.phase = 'firing'
  if (jet.phase === 'firing' && t >= jet.ignition + tumbler.burn) jet.phase = 'idle'
  if (jet.phase === 'idle' && gap >= tumbler.launchGap && t + tumbler.warning >= jet.ignition + tumbler.interval) {
    jet.phase = 'warning'
    jet.ignition = t + tumbler.warning
  }
}

/** Predict lane changes on approach. From alongside, push towards the nearer barrier. If the driver
 * brakes and lets us pass, cut across the lane ahead. The driver can dodge the slower lateral move. */
export function tumblerTarget(car: Vehicle, view: RunView, lateral: number, beside: number) {
  const gap = view.s - car.s
  const side = view.x <= 0 ? 1 : -1
  const top = car.jammed > 0 ? tumbler.top - 15 : car.jet?.phase === 'firing' ? tumbler.jetTop : tumbler.top
  if (gap >= 30) return { x: view.x + lateral * 0.45, speed: top }
  if (gap >= 10) return { x: view.x + lateral * 0.25 + side * (beside + 0.4), speed: Math.min(top, view.speed + 12) }
  if (gap < -6) return { x: view.x, speed: Math.min(top, view.speed - 8) }
  return { x: view.x + side * (beside - 0.35), speed: Math.min(top, view.speed + gap) }
}
