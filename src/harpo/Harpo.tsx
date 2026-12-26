import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { useTeleport, type TeleportDestination } from '@xrift/world-components'
import { shopCenter, type Point } from '../layout'
import { cannonballRules, deadSignalRules, isCannonballMode, starMode, type Guard, type StarMode, type StarRule } from '../stars'
import { Launcher } from './Launcher'
import { useCareer } from '../cannonball/useCareer'
import { jobs } from '../cannonball/jobs'
import type { PreviewStyle } from '../cannonball/run'
import type { Profile, Setup } from '../cannonball/records'
import type { Result } from '../cannonball/types'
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
  setup?: Setup
  previewStyle?: PreviewStyle
  profile?: Profile
  report?: (result: Result, retry: boolean) => void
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
    instructions: 'ボタンに照準を合わせて選択　／　START で出発',
    guide: cannonballGuide,
    // Decided with the owner: only Jennifer Rockwell's stars, and nothing else lit.
    guard: { artist: 'ジェニファー・ロックウェル', only: true },
    modes: cannonballRules,
    away: true,
    Play: Cannonball,
  },
]

/** A preview URL selects Cannonball once and keeps its requested mode for every retry. */
function cannonballPreview(): { index: number; mode: StarMode; previewStyle?: PreviewStyle } | undefined {
  if (!import.meta.env.DEV) return
  const query = new URLSearchParams(window.location.search)
  if (!query.has('cannonball')) return
  const mode = query.get('mode')
  const at = query.get('cannonball')
  return {
    index: games.findIndex((game) => game.id === 'cannonball'),
    previewStyle: at === 'reverse' || at === 'fessler' || at === 'chorus' || at === 'hound' ? at : undefined,
    mode: mode === 'invincible' || isCannonballMode(mode) ? mode : undefined,
  }
}

// Game selection, wallet and placement belong to the arcade, outside individual runs.
export function useHarpo(sound: boolean, position: Point, scale: number) {
  const { teleport } = useTeleport()
  const [bank, setBank] = useState(0)
  // A new run restores the last remaining special charges for the selected game.
  const [stock, setStock] = useState<Record<string, number>>({})
  const [preview] = useState(cannonballPreview)
  const [choice, select] = useState<number | undefined>(() => {
    if (import.meta.env.DEV && !preview && new URLSearchParams(window.location.search).get('harpo') === 'kaze') {
      return games.findIndex((entry) => entry.id === 'cannonball')
    }
  })
  const selected = choice ?? preview?.index ?? 0
  const game = games[selected]
  // The poster and START use the same mode. Changes to the stars only affect the next run.
  const career = useCareer()
  // Selecting a game cancels the automatic start, but the URL still applies to every KAZE start.
  const activePreview = preview?.index === selected ? preview : undefined
  const previewStyle = activePreview?.previewStyle
  const reverse = game.id === 'cannonball' && (previewStyle ?? career.setup.style) === 'reverse'
  // Most steps only change the pavement. Keep each game's mode ready for a switch
  // without asking the whole street to render again for each individual star.
  const [modes, setModes] = useState<StarMode[]>([])
  const latestModes = useRef(modes)
  const updateStars = useCallback((lit: ReadonlySet<number>) => {
    const next = games.map((entry) => starMode(lit, entry.guard, entry.modes))
    if (next.every((value, i) => value === latestModes.current[i])) return
    latestModes.current = next
    setModes(next)
  }, [])
  const mode = reverse ? undefined : activePreview?.mode ?? modes[selected]
  const [lastDrive, setLastDrive] = useState<Result>()
  const [interrupted, setInterrupted] = useState<Result['failedJob']>()
  const [run, play] = useState<{ mode: StarMode; attempt?: number; previewStyle?: PreviewStyle } | null>(null)
  // Leaving the seat mid-run skips the results screen. Show the reason once on return to the cabinet.
  const notice = interrupted && !run && game.id === 'cannonball' && career.setup.job === interrupted.job
    ? `${jobs[interrupted.job][0]}　未達成（${interrupted.reason}）`
    : undefined
  useEffect(() => {
    if (!interrupted) return
    if (!notice) {
      setInterrupted(undefined)
      return
    }
    const timer = setTimeout(() => setInterrupted(undefined), 7000)
    return () => clearTimeout(timer)
  }, [interrupted, notice])
  const { scores, record } = useScores(game.id)
  function move({ position: [x, y, z], yaw }: TeleportDestination) {
    teleport({ position: [position[0] + x * scale, position[1] + y * scale, position[2] + z * scale], yaw })
  }
  function start() {
    if (preview) select(selected) // Cancel a pending auto-start even if the player exits immediately.
    if (game.start) move(game.start)
    play({ mode, previewStyle })
  }
  // Development: window.harpoStart() starts the selected game (pick it with window.harpo.pick first);
  // window.harpoMove(destination) teleports to a point given in Rokku's own coordinates.
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { harpoStart: start, harpoMove: move })
  })
  useEffect(() => {
    // A manual selection cancels the delayed start, even if the player switches back.
    if (!preview || choice !== undefined) return
    const timer = setTimeout(() => play((current) => current ?? { mode: preview.mode, previewStyle: preview.previewStyle }), 1500)
    return () => clearTimeout(timer)
  }, [preview, choice])
  function report(result: Result, retry: boolean) {
    if (!run?.previewStyle) {
      setLastDrive(result)
      setInterrupted(result.reason === 'quit' ? result.failedJob : undefined)
      career.record(result)
    }
    finish(result.earned, undefined, retry)
  }
  function finish(earned: number, remaining?: number, retry = false) {
    // Direct route previews are isolated from the wallet, shared scores and driver progress.
    if (!run?.previewStyle) {
      if (remaining !== undefined) setStock((prev) => ({ ...prev, [game.id]: remaining }))
      setBank((value) => value + earned)
      record(earned, run?.mode === 'invincible')
    }
    if (retry && run) return play({ ...run, attempt: (run.attempt ?? 0) + 1 })
    move(lobby)
    play(null)
  }
  return {
    lastDrive,
    updateStars,
    profile: career.profile,
    playing: !!run,
    away: !!run && !!game.away,
    // The marquee is the shop's: it stays lit over the street while a game runs.
    arcade: (
      <group>
        <Marquee theme={game.theme} playing={!!run && !game.away} z={harpoZ} />
        {run ? (
          <game.Play key={run.attempt ?? 0} setup={career.setup} profile={career.profile} previewStyle={run.previewStyle} report={report} mode={run.mode} sound={sound} bank={bank} stock={stock[game.id]} finish={finish} />
        ) : (
          <Launcher
            career={career}
            notice={notice}
            games={games}
            index={selected}
            choose={select}
            previewStyle={previewStyle}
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
