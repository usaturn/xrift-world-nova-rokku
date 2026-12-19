import { useFrame } from '@react-three/fiber'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { CanvasTexture, MathUtils, Quaternion, SRGBColorSpace, Vector3, type Mesh } from 'three'
import { ghostSeats, type Point } from '../layout'
import { plate, surface, text } from '../stream/art'
import { drawBio } from '../stream/notes'
import { currentLine, stories, type Page, type FixedStory } from './dialogue'
import { isPerson } from './people'

const colors: Record<FixedStory, string> = {
  guitar: '#71ffb1',
  baker: '#ff88ca',
  guests: '#ff7c91',
  busy: '#b9d4ef',
  exchange: '#ffc762',
  eye: '#aaa1ff',
}

function balloon(page: Page) {
  const { story, index } = page
  const [speaker, speech, seat] = currentLine(page)
  const accent = isPerson(story) ? '#75ffe3' : seat !== undefined && seat % 2 ? '#68f5ff' : colors[story]
  const c = surface(960, 336)
  const bg = c.createLinearGradient(0, 0, 960, 300)
  bg.addColorStop(0, '#091222fa')
  bg.addColorStop(1, '#151026f5')
  plate(c, 6, 6, 948, 295, accent, 32)
  plate(c, 10, 10, 940, 287, bg, 28)
  c.fillStyle = accent
  c.beginPath()
  c.moveTo(424, 298)
  c.lineTo(455, 335)
  c.lineTo(514, 298)
  c.fill()
  for (let i = 0; i < 4; i++) {
    const h = [14, 32, 24, 11][i]
    plate(c, 42 + i * 11, 53 - h / 2, 6, h, accent, 3)
  }
  text(c, speaker, 104, 55, 36, accent)
  const total = stories[story].length
  if (isPerson(story)) {
    text(c, 'もう一度話すと別の噂', 514, 55, 28, '#c3d1e5', 290)
    text(c, `${index + 1} / ${total}`, 840, 55, 32, accent, 82)
  } else {
    for (let i = 0; i < total; i++) plate(c, 936 - (total - i) * 28, 49, 20, 8, i <= index ? accent : '#47506a', 4)
  }
  plate(c, 40, 91, 878, 2, '#56607a')
  c.translate(42, 104)
  c.scale(1.2, 1.2)
  drawBio(c, speech, 0, 0, 730, 146)
  const texture = new CanvasTexture(c.canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

const Dismiss = createContext<RefObject<(() => void) | null> | null>(null)

// Mount before the player takes key events in the capture phase. Leave clicks and taps
// to Interactable, and never prevent movement or other platform controls.
export function SpeechInput({ children }: { children: ReactNode }) {
  const dismiss = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    const close = () => dismiss.current?.()
    let unlockedClick: { x: number; y: number } | null = null
    const click = (event: MouseEvent) => {
      unlockedClick = document.pointerLockElement ? null : { x: event.clientX, y: event.clientY }
    }
    const move = (event: MouseEvent) => {
      if (!event.movementX && !event.movementY) return
      // Chromium may reset the cursor to the origin as pointer lock starts.
      // The delta reports the reset even when clientX/Y stay at the click.
      const warp = unlockedClick && event.movementX === -unlockedClick.x && event.movementY === -unlockedClick.y
      unlockedClick = null
      if (!warp) close()
    }
    const controller = new AbortController()
    const options = { capture: true, passive: true, signal: controller.signal }
    window.addEventListener('keydown', close, options)
    window.addEventListener('click', click, options)
    window.addEventListener('mousemove', move, options)
    window.addEventListener('wheel', close, options)
    window.addEventListener('touchmove', close, options)
    window.addEventListener('blur', close, { signal: controller.signal })
    return () => controller.abort()
  }, [])
  return <Dismiss.Provider value={dismiss}>{children}</Dismiss.Provider>
}

type Props = { page: Page; origin: Point; next: () => void; close: () => void }

export function Speech({ page, origin, next, close }: Props) {
  const dismiss = useContext(Dismiss)
  useLayoutEffect(() => {
    if (!dismiss) return
    dismiss.current = close
    return () => {
      dismiss.current = null
    }
  }, [dismiss, close])
  const initial = useRef<{ position: Vector3; rotation: Quaternion } | null>(null)
  const mesh = useRef<Mesh>(null)
  const map = useMemo(() => balloon(page), [page])
  useEffect(() => () => map.dispose(), [map])
  const point = useMemo(() => new Vector3(), [])
  const rotation = useMemo(() => new Quaternion(), [])
  const [, line, seat] = currentLine(page)
  const anchor = seat === undefined ? null : ghostSeats[seat]
  const elapsed = useRef(0)
  useFrame(({ camera, gl }, dt) => {
    const bubble = mesh.current
    if (!bubble?.parent) return
    const parent = bubble.parent
    // Also catch held keys, controller input and head turns. Compare to the opening
    // pose so slow movement adds up, allowing for physics and headset jitter.
    point.setFromMatrixPosition(camera.matrixWorld)
    rotation.setFromRotationMatrix(camera.matrixWorld)
    initial.current ??= { position: point.clone(), rotation: rotation.clone() }
    const start = initial.current
    const xr = gl.xr.isPresenting
    if (
      point.distanceTo(start.position) > (xr ? 0.02 : 0.005) ||
      rotation.angleTo(start.rotation) > MathUtils.degToRad(xr ? 1 : 0.05)
    ) {
      bubble.visible = false
      close()
      return
    }
    parent.worldToLocal(point)
    if (Math.hypot(point.x - origin[0], point.z - origin[2]) > (anchor ? 5.8 : 4.5)) {
      close()
      return
    }
    // A 3D billboard above the speaker. Keep the entire subtitle readable when
    // the next guest is outside the field of view, including on portrait phones.
    if (anchor) point.set(anchor.x, 1.62, anchor.z)
    else point.set(...origin)
    parent.localToWorld(point).applyMatrix4(camera.matrixWorldInverse)
    const depth = 1.4
    const projection = camera.projectionMatrix.elements
    const halfW = depth / projection[0],
      halfH = depth / projection[5]
    const w = Math.min(halfW * 1.84, halfH * 1.86, gl.xr.isPresenting ? 1.25 : Infinity)
    const h = w * 0.35
    const factor = depth / Math.max(0.05, -point.z)
    const range = halfW * 0.96 - w / 2
    const x = MathUtils.clamp(point.x * factor, -range, range)
    const y = MathUtils.clamp(point.y * factor + h / 2, h / 2 + halfH * 0.09, halfH * 0.87 - h / 2)
    bubble.position.copy(parent.worldToLocal(point.set(x, y, -depth).applyMatrix4(camera.matrixWorld)))
    // A walking speaker can face either way. Cancel its rotation before facing the camera.
    bubble.quaternion.setFromRotationMatrix(camera.matrixWorld).premultiply(parent.getWorldQuaternion(rotation).invert())
    bubble.scale.set(w, h, 1).divideScalar(parent.getWorldScale(point).x)
    // Keep a line visible after returning from a background tab.
    elapsed.current += Math.min(dt, 0.5)
    if (elapsed.current > 2.5 + line.length * 0.115) {
      elapsed.current = 0
      next()
    }
  })
  return (
    <mesh ref={mesh} name="rokku-speech" renderOrder={1100} frustumCulled={false} raycast={() => {}}>
      <planeGeometry />
      <meshBasicMaterial map={map} transparent depthWrite={false} depthTest={false} toneMapped={false} fog={false} />
    </mesh>
  )
}

function scrawl(lines: string[], color: string) {
  const c = surface(800, 360)
  c.translate(400, 180)
  c.transform(1, -0.07, -0.12, 1, 0, 0)
  c.shadowColor = '#02020c'
  c.shadowBlur = 8
  lines.forEach((line, i) => text(c, line, i ? 30 : -30, i ? 53 : -52, 76, color, 704, true))
  c.strokeStyle = color
  c.lineWidth = 6
  c.beginPath()
  c.moveTo(-98, 115)
  c.quadraticCurveTo(104, 97, 298, 115)
  c.lineTo(183, 126)
  c.stroke()
  return c.canvas
}

export function Graffiti({
  position,
  yaw,
  width,
  lines,
  color,
}: {
  position: Point
  yaw: number
  width: number
  lines: [string, string]
  color: string
}) {
  const [a, b] = lines
  const texture = useMemo(() => {
    const t = new CanvasTexture(scrawl([a, b], color))
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [a, b, color])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <group position={position} rotation-y={yaw}>
      <mesh position-z={-0.021}>
        <boxGeometry args={[width, width * 0.46, 0.04]} />
        <meshBasicMaterial color="#283043" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, width * 0.45]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  )
}
