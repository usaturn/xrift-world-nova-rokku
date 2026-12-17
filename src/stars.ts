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

const blueberryStars = starsOf('ブルーベリー')
const amadeusStars = starsOf('アマデウス')
const quincyStars = starsOf('クインシー・ジョーンズ')

export type StarMode = 'invincible' | 'dance' | 'finisher' | undefined

// The game's guard stars decide invincibility. The other modes need exactly their own stars lit.
export function starMode(lit: ReadonlySet<number>, guard: Guard): StarMode {
  const total = starTotal(guard.artist)
  const own = starCount(lit, guard.artist)
  if (total > 0 && own === total && (!guard.only || lit.size === own)) return 'invincible'
  const blueberry = litIn(lit, blueberryStars)
  if (blueberry > 0 && blueberry === blueberryStars.length && lit.size === blueberry) return 'finisher'
  if (litIn(lit, amadeusStars) === 1 && litIn(lit, quincyStars) === 1 && lit.size === 2) return 'dance'
  return undefined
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
