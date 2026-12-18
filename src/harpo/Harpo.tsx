import { useEffect, useState, type ComponentType } from 'react'
import { useTeleport, type TeleportDestination } from '@xrift/world-components'
import { shopCenter, type Point } from '../layout'
import { cannonballRules, deadSignalRules, isCannonballMode, starMode, type Guard, type StarMode, type StarRule } from '../stars'
import { Launcher } from './Launcher'
import { useScores } from './useScores'
import { DeadSignal } from './DeadSignal'
import { Cannonball } from '../cannonball/Cannonball'
import { cannonballGuide, deadSignalGuide, type GuideSection } from './guides'
import { cannonballTheme, deadSignalTheme, type Theme } from './theme'
import { Marquee } from './Marquee'
import { course } from '../cannonball/course'
import { gameName } from '../cannonball/types'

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
  /** One line under START */
  instructions: string
  /** The how-to pages behind the poster's 遊び方 button */
  guide: readonly GuideSection[]
  /** Whose stars make this game invincible */
  guard: Guard
  /** The game's other star modes: which stars must be lit, and nothing else */
  modes: readonly StarRule[]
  art: string
  /** Logo image (transparent webp), on its own plane over the poster */
  logo: string
  /** Colours, motion, cues and the stage's exhibit */
  theme: Theme
  /** The poster's strip: a tag, and a line of text or a chain of stops (first and last named) */
  strip: { tag: string; note?: string; line?: string; stops?: readonly string[] }
  /** Where the run starts. Omit when the game places the player itself (Cannonball seats them in a car) */
  start?: TeleportDestination
  /** Played far from Rokku: the street's rain is silenced while it runs */
  away?: boolean
  Play: ComponentType<PlayProps>
}

const games: Game[] = [
  {
    title: 'DEAD SIGNAL',
    id: 'dead-signal',
    art: 'harpo/night.webp',
    logo: 'harpo/logo-dead-signal.webp',
    theme: deadSignalTheme,
    strip: { tag: '封鎖情報', line: '六区 全域封鎖中 ── 群れは夜明けまで止まらない' },
    subtitle: '六区封鎖',
    instructions: '上を向いて攻撃で武器切替  /  紫電で倒すと得点3倍  /  一撃で終了',
    guide: deadSignalGuide,
    // Decided with the owner: all of Amadeus's stars, whatever else is lit.
    guard: { artist: 'アマデウス', only: false },
    modes: deadSignalRules,
    start: { position: [1, 0.01, harpoZ], yaw: 180 },
    Play: DeadSignal,
  },
  {
    title: gameName.title,
    id: 'cannonball',
    art: 'harpo/cannonball.webp',
    logo: 'harpo/logo-cannonball.webp',
    theme: cannonballTheme,
    strip: {
      tag: 'ROUTE',
      note: (course.mapLength / 1000).toFixed(1) + ' km',
      stops: course.sections.map((section) => section.name),
    },
    subtitle: gameName.subtitle,
    instructions: '横をかすめて奪え  /  並んで TAP でテザー  /  ゲートで送金  /  Space で一時停止',
    guide: cannonballGuide,
    // Decided with the owner: only Jennifer Rockwell's stars, and nothing else lit.
    guard: { artist: 'ジェニファー・ロックウェル', only: true },
    modes: cannonballRules,
    away: true,
    Play: Cannonball,
  },
]

// Development: ?cannonball opens the arcade with Cannonball selected and starts it after 1.5 s.
const autoStart = () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('cannonball')
/** Development: &mode=<id> starts that run in one of CANNONBALL's hidden modes (breakthrough, escape, judgment,
 *  oracle) or invincible, without lighting the stars */
function devMode(): StarMode {
  const mode = new URLSearchParams(window.location.search).get('mode')
  return mode === 'invincible' || isCannonballMode(mode) ? mode : undefined
}
const firstGame = () => (autoStart() ? Math.max(0, games.findIndex((game) => game.id === 'cannonball')) : 0)

// Game selection, wallet and placement belong to the arcade, outside individual runs.
export function useHarpo(sound: boolean, position: Point, scale: number, lit: ReadonlySet<number>) {
  const { teleport } = useTeleport()
  const [bank, setBank] = useState(0)
  // A new run restores the last remaining special charges for the selected game.
  const [stock, setStock] = useState<Record<string, number>>({})
  const [selected, select] = useState(firstGame)
  const game = games[selected]
  // Only the stars at the start count. A change during play applies to the next run.
  const mode = starMode(lit, game.guard, game.modes)
  const [run, play] = useState<{ mode: StarMode } | null>(null)
  const { scores, record } = useScores(game.id)
  function move({ position: [x, y, z], yaw }: TeleportDestination) {
    teleport({ position: [position[0] + x * scale, position[1] + y * scale, position[2] + z * scale], yaw })
  }
  function start() {
    if (game.start) move(game.start)
    play({ mode })
  }
  // Development: window.harpoStart() starts the selected game (pick it with window.harpo.pick first);
  // window.harpoMove(destination) teleports to a point given in Rokku's own coordinates.
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { harpoStart: start, harpoMove: move })
  })
  useEffect(() => {
    if (!autoStart()) return
    const timer = setTimeout(() => play((current) => current ?? { mode: devMode() }), 1500)
    return () => clearTimeout(timer)
  }, [])
  function finish(earned: number, remaining?: number) {
    if (remaining !== undefined) setStock((prev) => ({ ...prev, [game.id]: remaining }))
    setBank((value) => value + earned)
    move(lobby)
    play(null)
    record(earned, run?.mode === 'invincible')
  }
  return {
    playing: !!run,
    away: !!run && !!game.away,
    // The marquee is the shop's: it stays lit over the street while a game runs.
    arcade: (
      <group>
        <Marquee theme={game.theme} playing={!!run && !game.away} z={harpoZ} />
        {run ? (
          <game.Play mode={run.mode} sound={sound} bank={bank} stock={stock[game.id]} finish={finish} />
        ) : (
          <Launcher
            games={games}
            index={selected}
            choose={select}
            mode={mode}
            scores={scores}
            bank={bank}
            sound={sound}
            start={start}
            z={harpoZ}
          />
        )}
      </group>
    ),
  }
}
