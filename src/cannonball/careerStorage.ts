import type { PlayerWorldStorage, SharedWorldStorage } from '@xrift/world-components'
import { divisions, freshProfile, leaders, mergeProfiles, readProfile, settle, type Entry, type Profile } from './records.ts'
import type { Result } from './types'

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
  show: (profile: Profile, status: string) => void,
) {
  let active = true
  let profile = freshProfile()
  let loaded = false
  let personal = id ? '読み込み中' : 'ゲスト・入場中のみ'
  let unsent: Entry[] = []
  const update = () => {
    if (active) show(profile, personal + (unsent.length ? '・順位未送信' : ''))
  }
  async function load() {
    try {
      const stored = await player.get(key)
      if (!active) return
      profile = mergeProfiles(readProfile(stored, gateCount), profile)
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
      await player.set(key, profile)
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
    record(result: Result, entries: Entry[]) {
      profile = settle(profile, result)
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
