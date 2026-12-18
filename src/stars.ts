// Shared by the sign painter, street geometry and per-visitor progress.
const series = [
  ['star0', 'アマデウス', 5, '#833448'],
  ['star1', 'ブルーベリー', 6, '#3b437c'],
  ['star2', '結城あや', 8, '#823e6b'],
  ['star3', 'クインシー・ジョーンズ', 4, '#0b5454'],
  ['star4', 'アイリーン・タミヤ', 7, '#a32d5a'],
  ['star5', 'ジェニファー・ロックウェル', 9, '#165f8c'],
] as const

// Radii are in pixels on a 256 px tile. Longer names use two lines and a wider disc.
export const artists = series.map(([tile, name, points, color]) => {
  const split = name.indexOf('・') + 1
  return { tile, name, points, color, split, inner: split ? 0.72 : 0.58, radius: split ? 78 : 66 }
})

export const starSize = 1.02
export const stars = Array.from({ length: 12 }, (_, row) =>
  [-1, 1].map((side) => {
    // The two pavements begin half a series apart.
    const offset = side < 0 ? 0 : Math.floor(artists.length / 2)
    const artist = (row + offset) % artists.length
    const { tile, name, points, inner, radius } = artists[artist]
    return { tile, name, points, inner, radius, artist, x: side * 2.27, z: 5 - row * 2.62 }
  }),
).flat()

export type Artist = (typeof artists)[number]['name']
const starsOf = (name: Artist) => stars.flatMap((star, index) => (star.name === name ? [index] : []))
const litIn = (lit: ReadonlySet<number>, indices: readonly number[]) => indices.filter((index) => lit.has(index)).length

/** How many stars of this artist are inlaid in the street, and how many of them are lit */
export const starTotal = (name: Artist) => starsOf(name).length
export const starCount = (lit: ReadonlySet<number>, name: Artist) => litIn(lit, starsOf(name))
export const artistIndex = (name: Artist) => artists.findIndex((artist) => artist.name === name)

/**
 * The artist whose stars make a game invincible. `only`: every other star must be dark,
 * otherwise these stars win over the rest. `tint`: their glow on the street while the game is selected.
 */
export type Guard = { artist: Artist; only: boolean; tint: string }

/** DEAD SIGNAL's modes: 《とどめの一撃》 and 《死の舞踏》 */
export type DeadSignalMode = 'finisher' | 'dance'
/** CANNONBALL's modes: 《神の御言葉》, 《天罰》, 《脱出》 and 《突破》 */
export type CannonballMode = 'oracle' | 'judgment' | 'escape' | 'breakthrough'
export type StarMode = 'invincible' | DeadSignalMode | CannonballMode | undefined

/** A mode besides invincibility: exactly this many stars of each listed artist lit, and no other star */
export type StarRule<M extends DeadSignalMode | CannonballMode = DeadSignalMode | CannonballMode> = {
  mode: M
  needs: readonly (readonly [Artist, number])[]
}

const alone = <M extends CannonballMode>(mode: M, artist: Artist): StarRule<M> => ({ mode, needs: [[artist, starTotal(artist)]] })

// Each game has its own combinations; one game's stars do nothing in the other.
export const deadSignalRules: readonly StarRule<DeadSignalMode>[] = [
  { mode: 'finisher', needs: [['ブルーベリー', starTotal('ブルーベリー')]] },
  {
    mode: 'dance',
    needs: [
      ['アマデウス', 1],
      ['クインシー・ジョーンズ', 1],
    ],
  },
]
// Decided with the owner: all of one artist's stars and nothing else. Blueberry's stars give no mode here.
export const cannonballRules: readonly StarRule<CannonballMode>[] = [
  alone('oracle', 'アマデウス'),
  alone('judgment', 'アイリーン・タミヤ'),
  alone('escape', 'クインシー・ジョーンズ'),
  alone('breakthrough', '結城あや'),
]

const matches = (lit: ReadonlySet<number>, { needs }: StarRule) =>
  needs.every(([artist, count]) => count > 0 && starCount(lit, artist) === count) &&
  lit.size === needs.reduce((sum, [, count]) => sum + count, 0)

// The game's guard stars decide invincibility. The other modes need exactly their own stars lit.
export function starMode(lit: ReadonlySet<number>, guard: Guard, rules: readonly StarRule[]): StarMode {
  const total = starTotal(guard.artist)
  const own = starCount(lit, guard.artist)
  if (total > 0 && own === total && (!guard.only || lit.size === own)) return 'invincible'
  return rules.find((rule) => matches(lit, rule))?.mode
}

type Feet = { x: number; y: number; z: number }

// Feet further than this above or below the pavement are off the stars.
const reach = 0.35
const radius2 = (starSize / 2) ** 2
const onStar = (index: number, { x, y, z }: Feet) =>
  Math.abs(y) <= reach && (stars[index].x - x) ** 2 + (stars[index].z - z) ** 2 <= radius2

// Each step onto a star turns it on or off. Standing, moving on it or stepping off changes nothing.
// Include the short path between frames when walking. A teleport must not toggle a whole street.
export function lightStars(lit: ReadonlySet<number>, feet: Feet, previous?: Feet): ReadonlySet<number> {
  if (Math.abs(feet.y) > reach) return lit
  const dx = (previous?.x ?? feet.x) - feet.x
  const dz = (previous?.z ?? feet.z) - feet.z
  const length2 = dx * dx + dz * dz
  const walk = length2 > 0 && length2 < 4 && Math.abs(previous?.y ?? 0) <= reach
  let next: Set<number> | undefined
  for (let i = 0; i < stars.length; i++) {
    if (previous && onStar(i, previous)) continue
    const x = stars[i].x - feet.x,
      z = stars[i].z - feet.z
    const t = walk ? Math.min(1, Math.max(0, (dx * x + dz * z) / length2)) : 0
    if ((x - dx * t) ** 2 + (z - dz * t) ** 2 > radius2) continue
    next ??= new Set(lit)
    if (!next.delete(i)) next.add(i)
  }
  return next ?? lit
}
