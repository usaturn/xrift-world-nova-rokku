import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Interactable, useUsers } from '@xrift/world-components'
import { BackSide, Ray, Vector3, type Group, type Mesh } from 'three'
import { createNight } from './night'
import { useCues } from './sounds'
import { Blast } from './Blast'
import { Horde } from './Horde'
import { NightHud } from './NightHud'
import type { PlayProps } from './Harpo'

export function DeadSignal({ bank, sound, invincible, stock, finish }: PlayProps) {
  const { getLocalMovement } = useUsers()
  const camera = useThree((root) => root.camera)
  const cue = useCues(sound)
  const playCue = useRef(cue)
  useEffect(() => {
    playCue.current = cue
  }, [cue])
  const [game] = useState(() => createNight(bank, (event) => playCue.current(event), Math.random, invincible, stock))
  const root = useRef<Group>(null)
  const trigger = useRef<Mesh>(null)
  const player = useMemo(() => new Vector3(), [])
  const aim = useMemo(() => new Ray(), [])

  function fire() {
    if (!root.current) return
    camera.getWorldPosition(aim.origin)
    root.current.worldToLocal(aim.origin)
    camera.getWorldDirection(aim.direction)
    game.fire(aim)
  }

  useFrame(({ camera, gl }, delta) => {
    if (!root.current || !trigger.current) return
    const { x, y, z } = getLocalMovement().position
    root.current.worldToLocal(player.set(x, y, z))
    camera.getWorldPosition(trigger.current.position)
    root.current.worldToLocal(trigger.current.position)
    trigger.current.scale.setScalar(gl.xr.isPresenting ? 1.3 : 0.24)
    if (game.tick(player, delta, camera.getWorldDirection(aim.direction).y))
      finish(game.state.kills, game.state.grenades)
  })

  return (
    <group ref={root}>
      {/* A nearby interaction surface keeps XRift's native click, touch button and VR trigger
          available even when the target is beyond the platform's interaction range. */}
      <Interactable id="harpo-fire" interactionText="発射" onInteract={fire}>
        <mesh ref={trigger}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} side={BackSide} />
        </mesh>
      </Interactable>
      <Horde state={game.state} />
      <Blast state={game.state} />
      <NightHud state={game.state} player={player} />
    </group>
  )
}
