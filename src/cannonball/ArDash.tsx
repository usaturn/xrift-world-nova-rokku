// VR boards for Cannonball, mounted as a child of the player's car group so they ride with the seat:
//   a dashboard just below the line of sight with the instruments, wallet, wanted level, action hint and radar,
//   a radio above the windshield and a banner just below it for the countdown, warnings and result.
// Outside XR it renders nothing: ArHud covers screens.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, LinearFilter, SRGBColorSpace, type Group } from 'three'
import { course as defaultCourse } from './course'
import { comms, createMemo, paintHud, repaintGap } from './hudArt'
import type { HudProps } from './ArHud'
import { cockpit, cutFrozen } from './types'

const tilt = (-25 * Math.PI) / 180

function board(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = LinearFilter
  return { pen, map, memo: createMemo(), last: -1 }
}

export function ArDash({ view, course = defaultCourse }: HudProps): ReactElement | null {
  const [vr, setVr] = useState(false)
  const group = useRef<Group>(null)
  const boards = useMemo(() => ({ dash: board(1024, 512), banner: board(1024, 256), radio: board(1024, 180) }), [])
  useEffect(
    () => () => {
      boards.dash.map.dispose()
      boards.banner.map.dispose()
      boards.radio.map.dispose()
    },
    [boards],
  )

  useFrame(({ clock, gl }) => {
    const presenting = gl.xr.isPresenting
    if (presenting !== vr) setVr(presenting)
    if (!presenting) return
    // core may replace cockpit.eye with the measured head position once seated.
    group.current?.position.set(cockpit.eye[0], cockpit.eye[1], cockpit.eye[2])
    const t = clock.elapsedTime
    const { dash, banner, radio } = boards
    if (t - radio.last >= 1 / 30) {
      radio.last = t
      const { pen } = radio
      pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height)
      if (!view.paused && !cutFrozen(view.cut) && (view.phase === 'race' || view.phase === 'countdown')) {
        pen.globalAlpha = view.signal
        comms(pen, 0, 2, pen.canvas.width, pen.canvas.height - 4, view, t)
      }
      radio.map.needsUpdate = true
    }
    if (t - dash.last >= 1 / 15) {
      dash.last = t
      paintHud(dash.pen, view, course, 'dash', t, dash.memo)
      dash.map.needsUpdate = true
    }
    // The banner is mostly empty: repaint fast only while something on it moves.
    const gap = repaintGap(view, banner.memo, t)
    if (t - banner.last >= (gap < 1 / 20 ? gap : 1 / 6)) {
      banner.last = t
      paintHud(banner.pen, view, course, 'banner', t, banner.memo)
      banner.map.needsUpdate = true
    }
  })

  if (!vr) return null
  return (
    <group ref={group} position={cockpit.eye}>
      <mesh position={[0, -0.38, -0.85]} rotation={[tilt, 0, 0]} raycast={() => {}} renderOrder={1200}>
        <planeGeometry args={[0.8, 0.4]} />
        <meshBasicMaterial map={boards.dash.map} transparent depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 3.78, -9]} rotation={[0.4, 0, 0]} raycast={() => {}} renderOrder={1190}>
        <planeGeometry args={[5.7, 1]} />
        <meshBasicMaterial map={boards.radio.map} transparent depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      {/* 2.7 m above the eye, about 17° up: over the cars ahead and their tags rather than in front of them */}
      <mesh position={[0, 2.7, -9]} raycast={() => {}} renderOrder={1190}>
        <planeGeometry args={[4, 1]} />
        <meshBasicMaterial map={boards.banner.map} transparent depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
