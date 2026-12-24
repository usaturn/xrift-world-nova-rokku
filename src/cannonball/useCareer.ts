import { useEffect, useRef, useState } from 'react'
import { useUsers, useWorldStorage } from '@xrift/world-components'
import { baseSetup, divisions, freshProfile, leaders, readProfile, settle, type Entry } from './records'
import { course } from './course'
import type { Result } from './types'

const prefix = 'kaze.times.'
const key = 'kaze.career'
const array = (x: unknown): unknown[] => Array.isArray(x) ? x : []
// Spread writers over a bounded number of keys. Each shard only needs its top five per division.
function shard(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return prefix + (hash % 64)
}

export function useCareer() {
  const { localUser } = useUsers()
  const { player, shared } = useWorldStorage()
  const id = localUser?.id ?? 'guest'
  const signed = localUser?.isGuest === false
  const [setup, configure] = useState(baseSetup)
  const [profile, setProfile] = useState(freshProfile)
  const [board, setBoard] = useState<Entry[]>([])
  const [status, setStatus] = useState('読み込み中')
  const pending = useRef(Promise.resolve())

  useEffect(() => {
    let active = true
    configure(baseSetup)
    setProfile(freshProfile())
    setStatus(signed ? '読み込み中' : 'ゲスト・入場中のみ')
    if (signed) {
      void player.get(key).then((data) => {
        if (!active) return
        setProfile(readProfile(data, course.checkpoints.length))
        setStatus('個人記録を同期')
      }).catch(() => { if (active) setStatus('読込失敗・入場中のみ') })
    }
    return () => { active = false }
  }, [player, signed, id])

  function refresh() {
    void shared.list().then((items) => {
      const rows = items.flatMap(({ key, value }) => key.startsWith(prefix) ? array(value) : [])
      setBoard((prev) => leaders([...prev, ...rows], divisions))
    }).catch(() => console.warn('KAZE のランキングを取得できませんでした'))
  }
  useEffect(refresh, [shared])

  function record(result: Result) {
    const next = settle(profile, result)
    setProfile(next)
    const race = result.race
    const entries = (race?.divisions ?? []).map((category) => ({
      id, name: localUser?.displayName ?? '', category, ms: race!.times.total,
    }))
    setBoard((prev) => leaders([...prev, ...entries], divisions))
    if (!signed || status !== '個人記録を同期') return
    pending.current = pending.current.then(async () => {
      await player.set(key, next)
      if (!entries.length) return
      const bucket = shard(id)
      const rows = array(await shared.get(bucket))
      await shared.set(bucket, leaders([...rows, ...entries], divisions))
    }).catch(() => setStatus('保存失敗・入場中のみ'))
  }
  return { setup, configure, profile, board, record, status, refresh }
}

export type Career = ReturnType<typeof useCareer>
