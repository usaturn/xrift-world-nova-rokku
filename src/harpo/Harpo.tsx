import { useState, type ComponentType } from 'react'
import { useTeleport, type TeleportDestination } from '@xrift/world-components'
import { shopCenter, type Point } from '../layout'
import { ayaCount, starMode, type StarMode } from '../stars'
import { Launcher } from './Launcher'
import { useScores } from './useScores'
import { DeadSignal } from './DeadSignal'

export const harpoZ = shopCenter(5)
export const lobby: TeleportDestination = { position: [2.8, 0.01, harpoZ], yaw: 270 }

export type PlayProps = {
  bank: number
  sound: boolean
  mode: StarMode
  stock?: number
  finish: (earned: number, stock?: number) => void
}

export type Game = {
  id: string
  title: string
  subtitle: string
  instructions: string
  art: string
  start: TeleportDestination
  Play: ComponentType<PlayProps>
}

const games: Game[] = [
  {
    title: 'DEAD SIGNAL',
    id: 'dead-signal',
    art: 'harpo/night.webp',
    subtitle: '六区封鎖',
    instructions: '上を向いて攻撃で武器切替  /  紫電で倒すと得点3倍  /  一撃で終了',
    start: { position: [1, 0.01, harpoZ], yaw: 180 },
    Play: DeadSignal,
  },
]

// Game selection, wallet and placement belong to the arcade, outside individual runs.
export function useHarpo(sound: boolean, position: Point, scale: number, lit: ReadonlySet<number>) {
  const { teleport } = useTeleport()
  const [bank, setBank] = useState(0)
  // A new run restores the last remaining special charges for the selected game.
  const [stock, setStock] = useState<Record<string, number>>({})
  const [selected, select] = useState(0)
  // Only the stars at the start count. A change during play applies to the next run.
  const mode = starMode(lit)
  const [run, play] = useState<{ mode: StarMode } | null>(null)
  const game = games[selected]
  const { scores, record } = useScores(game.id)
  function move({ position: [x, y, z], yaw }: TeleportDestination) {
    teleport({ position: [position[0] + x * scale, position[1] + y * scale, position[2] + z * scale], yaw })
  }
  function start() {
    move(game.start)
    play({ mode })
  }
  function finish(earned: number, remaining?: number) {
    if (remaining !== undefined) setStock((prev) => ({ ...prev, [game.id]: remaining }))
    setBank((value) => value + earned)
    move(lobby)
    play(null)
    record(earned, run?.mode === 'invincible')
  }
  return {
    playing: !!run,
    arcade: run ? (
      <game.Play mode={run.mode} sound={sound} bank={bank} stock={stock[game.id]} finish={finish} />
    ) : (
      <Launcher
        game={game}
        scores={scores}
        aya={ayaCount(lit)}
        mode={mode}
        bank={bank}
        start={start}
        z={harpoZ}
        next={games.length > 1 ? () => select((selected + 1) % games.length) : undefined}
      />
    ),
  }
}
