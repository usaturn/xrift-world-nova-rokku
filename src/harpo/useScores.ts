import { useCallback, useEffect, useState } from 'react'
import { useInstanceEvent, useServerClock, useUsers, useWorldStorage } from '@xrift/world-components'
import { playerName, readScores, recentScores, saveScore, type Score } from './scores'

const empty: Score[] = []

export function useScores(game: string) {
  const { localUser } = useUsers()
  const { shared } = useWorldStorage()
  const { now } = useServerClock()
  const [boards, setBoards] = useState<Record<string, Score[]>>({})
  const merge = useCallback(
    (rows: unknown[]) => {
      const time = now()
      setBoards((prev) => ({ ...prev, [game]: recentScores(prev[game] ?? [], rows, time) }))
    },
    [game, now],
  )
  const announce = useInstanceEvent<Score>('harpo-score-' + game, ({ payload }) => merge([payload]))
  useEffect(() => {
    let active = true
    void readScores(shared, game)
      .then((rows) => {
        if (active) merge(rows)
      })
      .catch(() => {
        // An unavailable store must not clear results received in the meantime.
      })
    return () => {
      active = false
    }
  }, [game, shared, merge])

  function record(points: number, invincible: boolean) {
    const at = Math.floor(now())
    const row = {
      id: at.toString(36) + '-' + Math.random().toString(36).slice(2),
      name: playerName(localUser?.displayName ?? ''),
      at,
      points,
      ...(invincible && { invincible }),
    }
    merge([row])
    announce(row)
    // Guests can play and share results live, but XRift only permits signed-in writes.
    if (import.meta.env.DEV || localUser?.isGuest === false) {
      void saveScore(shared, game, row).catch(() => {
        console.warn('ハーポ・ドライブの記録を保存できませんでした。')
      })
    }
  }
  return { scores: boards[game] ?? empty, record }
}
