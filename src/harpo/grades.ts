// The wallet holds unconverted points for the whole visit, including earlier runs.
export const pointsPerGrade = 10
export const weaponGrade = (points: number) => 1 + Math.floor(points / pointsPerGrade)

const rangeGrowth = (grade: number) => (grade - 1) / (grade + 4)

// Damage grows every level. Keep the sweep within melee range and in front of the player.
export function bladeStats(grade: number) {
  const growth = rangeGrowth(grade)
  return { power: grade + 3, reach: 2.6 + 2 * growth, halfAngle: ((48 + 36 * growth) * Math.PI) / 180 }
}

// Higher grades keep getting quicker, with diminishing returns for long sessions.
export function interval(base: number, grade: number) {
  return base * (0.38 + 0.62 / (1 + 0.35 * (grade - 1)))
}

// The first upgrade widens a near miss by 1/6. Even long visits stay below twice the initial radius.
export function hitScale(grade: number) {
  return 1 + rangeGrowth(grade)
}
