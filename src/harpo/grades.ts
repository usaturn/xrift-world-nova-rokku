// The wallet holds unconverted points for the whole visit, including earlier runs.
export const pointsPerGrade = 10
export const pistolGrade = (points: number) => 1 + Math.floor(points / pointsPerGrade)

// Higher grades keep getting quicker, with diminishing returns for long sessions.
export function interval(base: number, grade: number) {
  return base * (0.38 + 0.62 / (1 + 0.35 * (grade - 1)))
}
