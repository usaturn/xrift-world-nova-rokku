import type { SharedWorldStorage } from '@xrift/world-components'

export type Score = { id: string; at: number; name: string; points: number; invincible?: boolean }
export const historySize = 4

export function playerName(name: string) {
  // Keep a single line even for names containing control or bidi override characters.
  const cleaned = name.replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g, '').trim()
  return Array.from(cleaned).slice(0, 32).join('') || 'ゲスト'
}

// Both instance messages and public world storage may contain malformed data.
export function recentScores(current: Score[], incoming: unknown[], now: number): Score[] {
  const entries = new Map(current.map((row) => [row.id, row]))
  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue
    const { id, at, name, points, invincible } = item as Score
    if (
      typeof id !== 'string' ||
      !id ||
      id.length > 64 ||
      entries.has(id) ||
      !Number.isSafeInteger(at) ||
      at < 0 ||
      at > now + 10000 ||
      typeof name !== 'string' ||
      name.length > 128 ||
      !Number.isSafeInteger(points) ||
      points < 0
    )
      continue
    entries.set(id, { id, at, name: playerName(name), points, ...(invincible === true && { invincible }) })
  }
  return [...entries.values()].sort((a, b) => b.at - a.at || a.id.localeCompare(b.id)).slice(0, historySize)
}

// Reserve a separate slot for each finish, even when two players finish together.
// Keep the number of world storage keys bounded for each game.
export async function saveScore(shared: SharedWorldStorage, game: string, score: Score) {
  const prefix = 'harpo.' + game + '.'
  const sequence = await shared.increment(prefix + 'sequence', 1)
  await shared.set(prefix + (sequence % historySize), score)
}

export async function readScores(shared: SharedWorldStorage, game: string) {
  const prefix = 'harpo.' + game + '.'
  const rows = await shared.list()
  return rows.filter(({ key }) => key.startsWith(prefix)).map(({ value }) => value)
}
