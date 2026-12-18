import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Interactable, useTeleport, useUsers } from '@xrift/world-components'
import { BackSide, Ray, Vector3, type Group, type Mesh } from 'three'
import { createNight, exitLook, exitDelay } from './night'
import { useGameKeys } from './PauseKey'
import { useCues } from './sounds'
import { SpecialWave } from './SpecialWave'
import { Blast } from './Blast'
import { Horde } from './Horde'
import { NightHud } from './NightHud'
import type { PlayProps } from './Harpo'
import { secrets, unlock } from '../unlocks'

export function DeadSignal({ bank, sound, mode, stock, finish }: PlayProps) {
  const { getLocalMovement } = useUsers()
  const camera = useThree((root) => root.camera)
  const { teleport } = useTeleport()
  const [paused, setPaused] = useState(false)
  const cue = useCues(sound, paused)
  const playCue = useRef(cue)
  useEffect(() => {
    playCue.current = cue
  }, [cue])
  const [game] = useState(() => {
    const night = createNight(
      bank,
      (event) => {
        playCue.current(event)
        // The visitor's first wave-5 clear opens the hidden STREAM track. Later clears only show the clear.
        if (event === 'clear' && unlock('dead-signal')) {
          night.state.unlocked = secrets['dead-signal'].title
          playCue.current('unlock')
        }
      },
      Math.random,
      mode,
      stock,
    )
    return night
  })
  // Development: window.deadSignal is the running game, for browser checks (e.g. reaching the wave-5 clear).
  useEffect(() => {
    if (!import.meta.env.DEV) return
    Object.assign(window, { deadSignal: game })
    return () => {
      delete (window as unknown as { deadSignal?: unknown }).deadSignal
    }
  }, [game])
  const root = useRef<Group>(null)
  const trigger = useRef<Mesh>(null)
  const player = useMemo(() => new Vector3(), [])
  const aim = useMemo(() => new Ray(), [])

  const anchor = useMemo(() => new Vector3(), [])
  const togglePause = useCallback(() => {
    const wasPaused = game.state.paused
    game.togglePause()
    if (game.state.paused === wasPaused) return
    const { x, y, z } = getLocalMovement().position
    if (game.state.paused) anchor.set(x, y, z)
    else if (Math.hypot(anchor.x - x, anchor.z - z) > 0.05) {
      // XRift still owns locomotion. Resume at the spot where combat stopped.
      teleport({ position: anchor.toArray() })
    }
    setPaused(game.state.paused)
  }, [game, getLocalMovement, anchor, teleport])

  useGameKeys(useMemo(() => ({ Space: togglePause }), [togglePause]))

  function fire() {
    if (!root.current) return
    camera.getWorldPosition(aim.origin)
    root.current.worldToLocal(aim.origin)
    camera.getWorldDirection(aim.direction)
    // At the feet, an early interaction pauses. Waiting for the exit prompt ends the run.
    if (game.state.paused || (aim.direction.y < exitLook && game.state.exitHold < exitDelay)) togglePause()
    else game.fire(aim)
  }

  useFrame(({ camera, gl }, delta) => {
    if (!root.current || !trigger.current) return
    const { x, y, z } = getLocalMovement().position
    if (!game.state.paused) root.current.worldToLocal(player.set(x, y, z))
    camera.getWorldPosition(trigger.current.position)
    root.current.worldToLocal(trigger.current.position)
    trigger.current.scale.setScalar(gl.xr.isPresenting ? 1.3 : 0.24)
    if (game.tick(player, delta, camera.getWorldDirection(aim.direction).y))
      finish(game.state.score, game.state.grenades)
  })

  return (
    <group ref={root}>
      {/* A nearby interaction surface keeps XRift's native click, touch button and VR trigger
          available even when the target is beyond the platform's interaction range. */}
      <Interactable id="harpo-fire" interactionText={paused ? '再開' : '攻撃'} onInteract={fire}>
        <mesh ref={trigger}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} side={BackSide} />
        </mesh>
      </Interactable>
      <Horde state={game.state} />
      <Blast state={game.state} />
      <SpecialWave state={game.state} />
      <NightHud state={game.state} player={player} />
    </group>
  )
}
