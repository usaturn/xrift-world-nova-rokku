// The army's single pursuit car. Distances are metres, speeds m/s, timers in seconds of driving.
import type { Vehicle } from './run'
import type { Car, Jet, RunView } from './types'

export const tumbler = {
  minCash: 1000,
  escape: 300,
  jam: 2,
  top: 84,
  jetTop: 95,
  warning: 1,
  burn: 3,
  interval: 12,
  launchGap: 80,
  impactLock: 8,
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

export const narukami = { top: 380 / 3.6, cooling: 230 / 3.6, gap: 50, seconds: 2 }

/** Lead in metres required to shake off a pursuit car. */
export function escapeGap(car: Pick<Car, 'tier' | 'jet'>) {
  if (car.jet?.narukami) return narukami.gap
  return car.tier === 2 ? tumbler.escape : 200
}

export function updateJet(jet: Jet, t: number, gap: number) {
  if (jet.phase === 'warning' && t >= jet.ignition) jet.phase = 'firing'
  if (jet.phase === 'firing' && t >= jet.ignition + tumbler.burn) jet.phase = jet.narukami ? 'cooling' : 'idle'
  if (jet.phase === 'cooling' && t >= jet.ignition + tumbler.burn + 4) jet.phase = 'idle'
  // The warning may occupy the last second of the lockout, but ignition must satisfy both timers.
  const ready = jet.impactLock <= tumbler.warning && t + tumbler.warning >= jet.ignition + tumbler.interval
  if (jet.phase === 'idle' && ready && gap >= (jet.narukami ? -6 : tumbler.launchGap)) {
    jet.phase = 'warning'
    jet.ignition = t + tumbler.warning
  }
}

/** Predict lane changes on approach. From alongside, push towards the nearer barrier. If the driver
 * brakes and lets us pass, cut across the lane ahead. The driver can dodge the slower lateral move. */
export function tumblerTarget(car: Vehicle, view: RunView, lateral: number, beside: number) {
  const gap = view.s - car.s
  const side = view.x <= 0 ? 1 : -1
  if (car.jet?.narukami && car.jammed <= 0) {
    if (car.jet.phase === 'cooling') return { x: car.x, speed: narukami.cooling }
    if (car.jet.phase === 'warning') return { x: view.x + lateral * 0.65, speed: Math.min(tumbler.top, view.speed + 6) }
    // Commit to the warned lane. A late swerve lets the driver dodge the charge.
    if (car.jet.phase === 'firing') return { x: car.goal, speed: narukami.top }
  }
  const top = car.jammed > 0 ? tumbler.top - 15 : car.jet?.phase === 'firing' ? tumbler.jetTop : tumbler.top
  if (gap >= 30) return { x: view.x + lateral * 0.45, speed: top }
  if (gap >= 10) return { x: view.x + lateral * 0.25 + side * (beside + 0.4), speed: Math.min(top, view.speed + 12) }
  if (gap < -6) return { x: view.x, speed: Math.min(top, view.speed - 8) }
  return { x: view.x + side * (beside - 0.35), speed: Math.min(top, view.speed + gap) }
}
