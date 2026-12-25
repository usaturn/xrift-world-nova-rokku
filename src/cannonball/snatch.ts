import { cannonballBonuses, type StarMode } from '../stars'
import { reach, type Car, type RunView } from './types'

export const snatch = {
  ahead: 50, gap: 3.6, neuroGap: 1,
  flash: 230 / 3.6, overdrive: 270 / 3.6, kaze: 300 / 3.6,
  lightning: cannonballBonuses.lightning / 3.6,
  grace: 0.5, window: 5, cooldown: 0.1, boostDamage: 0.05,
}

export const tiers = {
  flash: { name: 'FLASH', color: '#3ef4ff', share: 0.25, minimum: 2 },
  neuro: { name: 'NEURO', color: '#ffd04f', share: 0.5, minimum: 4 },
  overdrive: { name: 'OVERDRIVE', color: '#c480ff', share: 0.75, minimum: 6 },
  kaze: { name: 'KAZE', color: '#ff3156', share: 1, minimum: 0 },
  lightning: { name: 'LIGHTNING', color: '#7ff4ff', share: 1, minimum: 0 },
}
export type SnatchTier = keyof typeof tiers

export function snatchRecord(mode: StarMode) {
  return {
    window: mode === 'judgment' ? cannonballBonuses.comboSeconds : snatch.window,
    counts: { flash: 0, neuro: 0, overdrive: 0, kaze: 0, lightning: 0 },
    rush: 0, best: 0, largest: 0, total: 0,
    last: null as { tier: SnatchTier; paid: number; age: number; rush: number } | null,
  }
}

export function enabled(view: RunView) {
  return view.setup?.style === 'normal'
}

export function scanned(view: RunView, car: Car) {
  return car.scan >= 1 || (view.mode === 'judgment' && view.boosting)
}

export function fullTake(band: (typeof tiers)[SnatchTier] | undefined) {
  return band?.share === 1
}

export function speedBand(view: RunView) {
  if (!enabled(view) || view.speed < snatch.flash) return
  if (view.mode === 'escape' && view.speed >= snatch.lightning) return tiers.lightning
  if (view.speed >= snatch.kaze) return tiers.kaze
  return view.speed >= snatch.overdrive ? tiers.overdrive : tiers.flash
}

/** At 300 the first pass opens RUSH. LIGHTNING can empty even the first car. */
export function targetBand(view: RunView, gap: number) {
  const band = speedBand(view)
  if (band === tiers.kaze && !view.snatch?.rush) return tiers.overdrive
  if (band === tiers.flash && gap <= snatch.neuroGap) return tiers.neuro
  return band
}

// Only the times at which each speed was last reached matter. Start afresh on every hook.
export function speedMemory(mode: StarMode) {
  let flash = -Infinity, overdrive = -Infinity, kaze = -Infinity, lightning = -Infinity
  return {
    sample(speed: number, time: number) {
      if (speed >= snatch.flash) flash = time
      if (speed >= snatch.overdrive) overdrive = time
      if (speed >= snatch.kaze) kaze = time
      if (mode === 'escape' && speed >= snatch.lightning) lightning = time
    },
    tier(time: number, gap: number, rush: number): SnatchTier | undefined {
      const since = time - snatch.grace
      if (lightning >= since) return 'lightning'
      if (rush && kaze >= since) return 'kaze'
      if (overdrive >= since) return 'overdrive'
      if (flash >= since) return gap <= snatch.neuroGap ? 'neuro' : 'flash'
    },
  }
}

export function extraTake(cash: number, tier: SnatchTier, mode: StarMode) {
  const { share, minimum } = tiers[tier]
  const fraction = mode === 'oracle' && tier === 'neuro' ? tiers.overdrive.share : share
  return Math.min(cash, Math.max(minimum, Math.ceil(cash * fraction)))
}

const rewards = [
  { cells: 0, copper: 0 },
  { cells: 0.5, copper: 2 },
  { cells: 1, copper: 5 },
  { cells: 1, copper: 10 },
  { cells: 1.5, copper: 20 },
]
export function rushReward(rush: number, mode: StarMode, tier: SnatchTier, gap: number) {
  const { cells, copper } = rewards[Math.min(rush, rewards.length) - 1]
  let bonus = copper
  if (mode === 'judgment') bonus *= 2
  if (tier === 'lightning' && rush >= 2) bonus += 10
  if (mode === 'oracle' && gap <= reach.neuro) bonus += cannonballBonuses.closeCopper
  return { cells, copper: bonus }
}
