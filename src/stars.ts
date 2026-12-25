// Shared by the sign painter, street geometry and per-visitor progress.
const series = [
  ['star0', 'アマデウス', 5, '#a9610f', '#ffa929'],
  ['star1', 'ブルーベリー', 6, '#392dbe', '#7570ff'],
  ['star2', '結城あや', 8, '#a9238a', '#ff52d7'],
  ['star3', 'クインシー・ジョーンズ', 4, '#157f35', '#2bee65'],
  ['star4', 'アイリーン・タミヤ', 7, '#b41828', '#ff3d4a'],
  ['star5', 'ジェニファー・ロックウェル', 9, '#086f9b', '#1fcbff'],
] as const

// Radii are in pixels on a 256 px tile. Longer names use two lines and a wider disc.
export const artists = series.map(([tile, name, points, color, glow]) => {
  const split = name.indexOf('・') + 1
  return { tile, name, points, color, glow, split, inner: split ? 0.72 : 0.58, radius: split ? 78 : 66 }
})

export const starSize = 1.02
export const stars = Array.from({ length: 12 }, (_, row) =>
  [-1, 1].map((side) => {
    // The two pavements begin half a series apart.
    const offset = side < 0 ? 0 : Math.floor(artists.length / 2)
    const artist = (row + offset) % artists.length
    const { tile, name, points, glow, inner, radius } = artists[artist]
    return { tile, name, points, glow, inner, radius, artist, x: side * 2.27, z: 5 - row * 2.62 }
  }),
).flat()

export type Artist = (typeof artists)[number]['name']
const starsOf = (name: Artist) => stars.flatMap((star, index) => (star.name === name ? [index] : []))
const litIn = (lit: ReadonlySet<number>, indices: readonly number[]) => indices.filter((index) => lit.has(index)).length

/** How many stars of this artist are inlaid in the street, and how many of them are lit */
export const starTotal = (name: Artist) => starsOf(name).length
export const starCount = (lit: ReadonlySet<number>, name: Artist) => litIn(lit, starsOf(name))

/**
 * The artist whose stars make a game invincible. `only`: every other star must be dark,
 * otherwise these stars win over the rest. Each star glows in its artist's colour, matching
 * the tile inlay; the inlays never indicate which mode they unlock.
 */
export type Guard = { artist: Artist; only: boolean }

/** DEAD SIGNAL's modes: 《とどめの一撃》 and 《死の舞踏》 */
export type DeadSignalMode = 'finisher' | 'dance'
/** CANNONBALL's hidden modes: バキューム, チェイン, ブーストアップ and 強行突破 */
export type CannonballMode = 'oracle' | 'judgment' | 'escape' | 'breakthrough'
export type StarMode = 'invincible' | DeadSignalMode | CannonballMode | undefined

/** Shared by the driving rules and the effect descriptions on the poster and HUD. */
export const cannonballBonuses = { nitroDuration: 3, comboSeconds: 12, neuro: 9, lightning: 350, closeCopper: 10 } as const

/**
 * CANNONBALL's hidden modes, for the poster and the run: the name, the mark shown when the effect fires,
 * the colour, and the line under START. The how-to pages leave them out on purpose.
 */
export const cannonballModeInfo: Record<CannonballMode, { name: string; flash: string; color: string; line: string; snatchLine?: string }> = {
  breakthrough: { name: '強行突破', flash: '《突破》', color: '#ffb36b', line: 'ニトロで周囲をテイクダウン・検問無傷' },
  escape: {
    name: 'ブーストアップ', flash: '《脱出》', color: '#7ff4ff', line: `ニトロ持続 ${cannonballBonuses.nitroDuration} 倍・最高速アップ`,
    snatchLine: `ニトロ持続 ${cannonballBonuses.nitroDuration} 倍・${cannonballBonuses.lightning} km/h で初回から全額`,
  },
  judgment: {
    name: 'チェイン', flash: '《天罰》', color: '#ffa5e2', line: `コンボ ${cannonballBonuses.comboSeconds} 秒・ニトロ中は広くかすめ取る`,
    snatchLine: `コンボと RUSH が ${cannonballBonuses.comboSeconds} 秒・連続ボーナス額2倍`,
  },
  oracle: {
    name: 'バキューム', flash: '《神の御言葉》', color: '#ffd76e', line: `ニューロ ×${cannonballBonuses.neuro}・輸送車を一気に吸う`,
    snatchLine: `ニューロ ×${cannonballBonuses.neuro}・至近距離の高速奪取で +${cannonballBonuses.closeCopper} C`,
  },
}
/** Invincibility keeps its plain name */
export const invincibleInfo = { name: '無敵', color: '#46c8ff' }
/** One of CANNONBALL's four hidden modes (not invincibility, not DEAD SIGNAL's): also checks a value from a URL */
export const isCannonballMode = (mode: unknown): mode is CannonballMode =>
  typeof mode === 'string' && Object.prototype.hasOwnProperty.call(cannonballModeInfo, mode)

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
