import type { PlayerWorldStorage, SharedWorldStorage } from '@xrift/world-components'
import { divisions, freshProfile, leaders, mergeProfiles, readProfile, settle, type Entry, type Profile } from './records.ts'
import type { Result } from './types'
import { discoveries } from './discoveries.ts'

const key = 'kaze.career'
const prefix = 'kaze.times.'
const array = (x: unknown): unknown[] => Array.isArray(x) ? x : []

// Spread writers over a bounded number of keys. Each shard only needs its top five per division.
function shard(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return prefix + (hash % 64)
}

export async function rankings(shared: SharedWorldStorage) {
  const items = await shared.list()
  return items.flatMap(({ key, value }) => key.startsWith(prefix) ? array(value) : [])
}

/** One visit. Results affect the next run immediately, including while the first read is in flight.
 * Keep independent queues so a slow or unavailable ranking service cannot hold up personal progress. */
export function openCareer(
  player: PlayerWorldStorage,
  shared: SharedWorldStorage,
  id: string | undefined,
  gateCount: number,
  show: (profile: Profile, status: string, unread: ReadonlySet<string>) => void,
) {
  let active = true
  let profile = freshProfile()
  let unread = new Set<string>()
  let loaded = false
  let personal = id ? '読み込み中' : 'ゲスト・入場中のみ'
  let unsent: Entry[] = []
  const update = () => {
    if (active) show(profile, personal + (unsent.length ? '・順位未送信' : ''), unread)
  }
  async function load() {
    try {
      const stored = await player.get(key)
      if (!active) return
      const saved = readProfile(stored, gateCount)
      const local = profile
      profile = mergeProfiles(saved, profile)
      // Runs can settle before the initial read. Only keep gains beyond the
      // player's real progress. Old saves without badges start as read.
      const pending = (stored as { unread?: unknown } | null)?.unread
      const known = discoveries(freshProfile(), saved).marks
      const merged = discoveries(saved, profile).marks
      for (const mark of array(pending)) if (typeof mark === 'string' && known.has(mark)) merged.add(mark)
      // Keep acknowledgements made in the shop while the read was pending.
      if (local.played) {
        for (const mark of discoveries(freshProfile(), local).marks) if (!unread.has(mark)) merged.delete(mark)
      }
      unread = merged
      loaded = true
      personal = '個人記録を同期'
    } catch {
      personal = '読込失敗・次の精算で再試行'
    }
    update()
  }
  async function save() {
    if (!active) return
    if (!loaded) await load()
    if (!active || !loaded) return // Never replace an unread save with this visit alone.
    try {
      await player.set(key, { ...profile, unread: [...unread] })
      personal = '個人記録を同期'
    } catch {
      personal = '保存失敗・次の精算で再試行'
    }
    update()
  }
  async function publish(entries: Entry[]) {
    if (!active || !id || (!unsent.length && !entries.length)) return
    const bucket = shard(id)
    const pending = leaders([...unsent, ...entries], divisions)
    try {
      const rows = array(await shared.get(bucket))
      if (!active) return
      await shared.set(bucket, leaders([...rows, ...pending], divisions))
      unsent = []
    } catch {
      unsent = pending
    }
    update()
  }
  update()
  let saves = id ? load() : Promise.resolve()
  let posts = Promise.resolve()
  return {
    read(page: string) {
      const remaining = new Set([...unread].filter(key => !key.startsWith(page + '/')))
      if (remaining.size === unread.size) return
      unread = remaining
      update()
      if (id && active) saves = saves.then(save)
      return saves
    },
    record(result: Result, entries: Entry[]) {
      const next = settle(profile, result)
      unread = new Set([...unread, ...discoveries(profile, next).marks])
      profile = next
      update()
      if (id && active) {
        saves = saves.then(save)
        posts = posts.then(() => publish(entries))
      }
      return Promise.all([saves, posts])
    },
    close() { active = false },
  }
}
