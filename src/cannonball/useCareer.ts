import { useCallback, useEffect, useRef, useState } from 'react'
import { useUsers, useWorldStorage } from '@xrift/world-components'
import { baseSetup, divisions, freshProfile, leaders, type Entry } from './records'
import { openCareer, rankings } from './careerStorage'
import { course } from './course'
import type { Result } from './types'

export function useCareer() {
  const { localUser } = useUsers()
  const { player, shared } = useWorldStorage()
  const id = localUser?.isGuest === false ? localUser.id : undefined
  const [setup, configure] = useState(baseSetup)
  const [profile, setProfile] = useState(freshProfile)
  const [unread, setUnread] = useState<ReadonlySet<string>>(new Set())
  const [board, setBoard] = useState<Entry[]>([])
  const [status, setStatus] = useState('読み込み中')
  const visit = useRef<ReturnType<typeof openCareer> | null>(null)

  useEffect(() => {
    configure(baseSetup)
    const session = openCareer(player, shared, id, course.checkpoints.length, (current, message, marks) => {
      setProfile(current)
      setUnread(marks)
      setStatus(message)
    })
    visit.current = session
    return session.close
  }, [player, shared, id])

  function refresh() {
    void rankings(shared).then((rows) => {
      setBoard((prev) => leaders([...prev, ...rows], divisions))
    }).catch(() => console.warn('KAZE のランキングを取得できませんでした'))
  }
  useEffect(refresh, [shared])

  function record(result: Result) {
    const race = result.race
    const entries = race?.divisions.map((category) => ({
      id: id ?? 'guest', name: localUser?.displayName ?? '', category, ms: race.times.total,
    })) ?? []
    setBoard((prev) => leaders([...prev, ...entries], divisions))
    void visit.current?.record(result, entries)
  }
  const read = useCallback((page: string) => {
    void visit.current?.read(page)
  }, [])
  return { setup, configure, profile, board, record, status, refresh, unread, read }
}

export type Career = ReturnType<typeof useCareer>
