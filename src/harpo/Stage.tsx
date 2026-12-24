// The low stage in front of the cabinet, shown while a game is being chosen: CANNONBALL's player car turning on a
// turntable, DEAD SIGNAL's barricade with beacons, tape and reaching hands. Everything stays under the poster's
// lower edge as seen from the lobby, and none of it takes a click: taps fall through to START behind it.
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three'
import { side } from '../build'
import { glowTexture, useBody } from '../cannonball/models'
import { playerCar } from '../cannonball/types'
import { surface, text } from '../stream/art'
import { clockNow, swapClock, type Theme } from './theme'

const ignore = () => {}

/** Turn off raycasting for everything under the group, so the stage never blocks the poster */
function useUnclickable(ref: RefObject<Group | null>) {
  useLayoutEffect(() => {
    ref.current?.traverse((object) => {
      object.raycast = ignore
    })
  })
}

/** Rise from 0.2 to 1 with a slight overshoot, after a game switch */
function rise(since: number) {
  const k = Math.min(1, Math.max(0, (since - 0.15) / 0.45))
  if (k >= 1) return 1
  const back = 1.7
  const e = 1 + (back + 1) * (k - 1) ** 3 + back * (k - 1) ** 2
  return 0.2 + 0.8 * e
}

function Glow({ position, size, color, opacity = 0.8, rotation }: { position: [number, number, number]; size: [number, number]; color: string; opacity?: number; rotation?: [number, number, number] }) {
  return (
    <mesh position={position} rotation={rotation} raycast={ignore}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={glowTexture()} color={color} transparent opacity={opacity} depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} />
    </mesh>
  )
}

/** The player's car, at model scale, turning on a lit turntable */
function Turntable({ theme, paint }: { theme: Theme; paint: number }) {
  const car = useBody(paint)
  const spin = useRef<Group>(null)
  useFrame((_, delta) => {
    if (spin.current) spin.current.rotation.y += delta * 0.4
  })
  return (
    <group>
      <mesh position={[0, 0.16, 0]} raycast={ignore}>
        <cylinderGeometry args={[0.44, 0.46, 0.04, 40]} />
        <meshBasicMaterial color="#1c1430" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.182, 0]} rotation-x={-Math.PI / 2} raycast={ignore}>
        <ringGeometry args={[0.41, 0.44, 48]} />
        <meshBasicMaterial color={theme.accent} toneMapped={false} side={DoubleSide} />
      </mesh>
      <Glow position={[0, 0.142, 0]} size={[1.3, 1.3]} color={theme.accent2} opacity={0.55} rotation={[-Math.PI / 2, 0, 0]} />
      <group ref={spin} position={[0, 0.18, 0]} scale={0.2}>
        <mesh geometry={car.geometry} material={car.material} raycast={ignore} />
      </group>
      <Plaque />
    </group>
  )
}

/** A small card on the stage's front edge */
function Plaque() {
  const map = useMemo(() => {
    const c = surface(256, 64)
    c.fillStyle = '#0d0620'
    c.fillRect(0, 0, 256, 64)
    c.fillStyle = '#ff3fd4'
    c.fillRect(0, 0, 256, 3)
    text(c, playerCar.maker, 128, 18, 18, '#3ef4ff', 230, true)
    text(c, playerCar.model, 128, 45, 28, '#f3e9ff', 230, true)
    const texture = new CanvasTexture(c.canvas)
    texture.colorSpace = SRGBColorSpace
    return texture
  }, [])
  return (
    <mesh position={[0, 0.09, 0.455]} rotation-x={-0.35} raycast={ignore}>
      <planeGeometry args={[0.32, 0.08]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  )
}

function stripes(c: CanvasRenderingContext2D, w: number, h: number, a: string, b: string, step: number) {
  c.fillStyle = a
  c.fillRect(0, 0, w, h)
  c.fillStyle = b
  for (let x = -h; x < w + h; x += step * 2) {
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + step, 0)
    c.lineTo(x + step - h, h)
    c.lineTo(x - h, h)
    c.closePath()
    c.fill()
  }
}

function useBarricadeArt() {
  return useMemo(() => {
    const rail = surface(256, 32)
    stripes(rail, 256, 32, '#f2efe6', '#d0141e', 22)
    const tape = surface(512, 48)
    stripes(tape, 512, 48, '#ffd21a', '#16120a', 18)
    tape.fillStyle = '#ffd21a'
    tape.fillRect(0, 10, 512, 28)
    text(tape, '立入禁止  ／  KEEP OUT  ／  六区封鎖', 256, 25, 20, '#16120a', 490, true)
    return [rail, tape].map((c) => {
      const texture = new CanvasTexture(c.canvas)
      texture.colorSpace = SRGBColorSpace
      return texture
    })
  }, [])
}

/** A sawhorse barricade: two legs per side and a striped rail */
function Horse({ position, yaw, rail }: { position: [number, number, number]; yaw: number; rail: CanvasTexture }) {
  return (
    <group position={position} rotation-y={yaw}>
      {[-0.38, 0.38].map((x) =>
        [-1, 1].map((s) => (
          <mesh key={x + ':' + s} position={[x, 0.12, s * 0.05]} rotation-x={s * 0.3} raycast={ignore}>
            <boxGeometry args={[0.035, 0.26, 0.035]} />
            <meshBasicMaterial color="#6b6258" />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.24, 0]} raycast={ignore}>
        <boxGeometry args={[0.9, 0.08, 0.03]} />
        <meshBasicMaterial map={rail} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** A rotating red beacon: a lens and a light card sweeping round */
function Beacon({ position }: { position: [number, number, number] }) {
  const sweep = useRef<Group>(null)
  useFrame((_, delta) => {
    if (sweep.current) sweep.current.rotation.y += delta * 4
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.03, 0]} raycast={ignore}>
        <cylinderGeometry args={[0.05, 0.06, 0.06, 16]} />
        <meshBasicMaterial color="#1a1a1a" />
      </mesh>
      <mesh position={[0, 0.1, 0]} raycast={ignore}>
        <cylinderGeometry args={[0.042, 0.048, 0.08, 16]} />
        <meshBasicMaterial color="#ff2436" toneMapped={false} />
      </mesh>
      <group ref={sweep} position={[0, 0.1, 0]}>
        <Glow position={[0.22, 0, 0]} size={[0.5, 0.22]} color="#ff2436" opacity={0.9} rotation={[0, 0, 0]} />
        <Glow position={[0, 0, 0]} size={[0.3, 0.3]} color="#ff5050" opacity={0.6} />
      </group>
    </group>
  )
}

function handShape() {
  const s = new Shape()
  s.moveTo(-0.035, 0)
  s.lineTo(-0.04, 0.16)
  s.lineTo(-0.07, 0.24)
  s.lineTo(-0.055, 0.25)
  s.lineTo(-0.03, 0.2)
  s.lineTo(-0.035, 0.3)
  s.lineTo(-0.02, 0.31)
  s.lineTo(-0.01, 0.22)
  s.lineTo(-0.005, 0.32)
  s.lineTo(0.01, 0.32)
  s.lineTo(0.012, 0.22)
  s.lineTo(0.026, 0.3)
  s.lineTo(0.04, 0.29)
  s.lineTo(0.032, 0.2)
  s.lineTo(0.05, 0.25)
  s.lineTo(0.062, 0.23)
  s.lineTo(0.04, 0.15)
  s.lineTo(0.035, 0)
  s.closePath()
  return new ShapeGeometry(s)
}

/** Zombie hands reaching up over the stage's front edge, swaying slowly */
function Hands() {
  const geometry = useMemo(handShape, [])
  const refs = useRef<(Group | null)[]>([])
  const spots = [-1.4, -0.9, 0.95, 1.45]
  const scale = [0.75, 1, 0.9, 0.6]
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    refs.current.forEach((g, i) => {
      if (g) g.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.18
    })
  })
  return (
    <group>
      {spots.map((x, i) => (
        <group
          key={x}
          position={[x, 0.02, 0.4]}
          scale={scale[i]}
          ref={(g) => {
            refs.current[i] = g
          }}
        >
          <mesh geometry={geometry} scale={1.06} position={[0, -0.006, -0.002]} raycast={ignore}>
            <meshBasicMaterial color="#3dff8f" side={DoubleSide} toneMapped={false} />
          </mesh>
          <mesh geometry={geometry} raycast={ignore}>
            <meshBasicMaterial color="#050805" side={DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Floor lights: emergency green and a blinking red */
function Alarm() {
  const red = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const material = red.current?.material as MeshBasicMaterial | undefined
    if (material) material.opacity = Math.floor(clock.elapsedTime * 2) % 2 ? 0.15 : 0.7
  })
  return (
    <group>
      <Glow position={[0, 0.142, 0.1]} size={[2.6, 0.8]} color="#3dff8f" opacity={0.35} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh ref={red} position={[0, 0.143, -0.1]} rotation-x={-Math.PI / 2} raycast={ignore}>
        <planeGeometry args={[3, 0.9]} />
        <meshBasicMaterial map={glowTexture()} color="#ff2436" transparent opacity={0.6} depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

function Barricade() {
  const [rail, tape] = useBarricadeArt()
  return (
    <group>
      <Horse position={[-0.62, 0.14, -0.25]} yaw={0.25} rail={rail} />
      <Horse position={[0.62, 0.14, -0.25]} yaw={-0.25} rail={rail} />
      <Beacon position={[-1.12, 0.14, 0.1]} />
      <Beacon position={[1.12, 0.14, 0.1]} />
      <mesh position={[0, 0.25, 0.02]} rotation-z={-0.04} raycast={ignore}>
        <planeGeometry args={[1.5, 0.09]} />
        <meshBasicMaterial map={tape} side={DoubleSide} toneMapped={false} />
      </mesh>
      <Hands />
      <Alarm />
    </group>
  )
}

/**
 * The stage group sits at the cabinet's foot, facing the street: local +z is towards the lobby, x along the
 * shopfront. Both exhibits stay mounted; the selected one shows and rises after a switch.
 */
export function Stage({ theme, z, paint }: { theme: Theme; z: number; paint: number }) {
  const root = useRef<Group>(null)
  const turntable = useRef<Group>(null)
  const barricade = useRef<Group>(null)
  useUnclickable(root)
  useFrame(() => {
    const k = rise(clockNow() - swapClock.at)
    for (const [ref, kind] of [
      [turntable, 'turntable'],
      [barricade, 'barricade'],
    ] as const) {
      const g = ref.current
      if (!g) continue
      g.visible = theme.exhibit === kind
      g.scale.set(1, k, 1)
    }
  })
  return (
    <group ref={root} position={[4.96, 0, z]} rotation-y={-side}>
      {/* The plinth, with the game's colour along its front edge */}
      <mesh position={[0, 0.07, 0]} raycast={ignore}>
        <boxGeometry args={[3.9, 0.14, 0.88]} />
        <meshBasicMaterial color="#120610" />
      </mesh>
      <mesh position={[0, 0.12, 0.441]} raycast={ignore}>
        <planeGeometry args={[3.9, 0.02]} />
        <meshBasicMaterial color={theme.accent2} toneMapped={false} />
      </mesh>
      <group ref={turntable}>
        <Turntable paint={paint} theme={theme} />
      </group>
      <group ref={barricade}>
        <Barricade />
      </group>
    </group>
  )
}
