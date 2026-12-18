// The shop's marquee: a bulb-lit HARPO DRIVE sign hung from the awning's front edge, in front of the cabinet.
// It stays during play (DEAD SIGNAL turns it to a red alarm). No light sources: the glow is additive cards.
import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { Color, SRGBColorSpace, TextureLoader } from 'three'
import { side } from '../build'
import { Bulbs, type Lamp } from './Bulbs'
import { clockNow, shop, swapClock, type Theme } from './theme'

const ignore = () => {}
const width = 4.3,
  height = 0.5,
  depth = 0.1

// 31 bulbs along the top and bottom, 3 on each end: 68.
const lamps: Lamp[] = []
for (let i = 0; i < 31; i++) {
  const x = -width / 2 + 0.095 + i * 0.137
  lamps.push([x, height / 2 - 0.045, depth / 2 + 0.01])
}
for (let i = 0; i < 3; i++) lamps.push([width / 2 - 0.05, height / 2 - 0.16 - i * 0.09, depth / 2 + 0.01])
for (let i = 30; i >= 0; i--) {
  const x = -width / 2 + 0.095 + i * 0.137
  lamps.push([x, -height / 2 + 0.045, depth / 2 + 0.01])
}
for (let i = 0; i < 3; i++) lamps.push([-width / 2 + 0.05, -height / 2 + 0.16 + i * 0.09, depth / 2 + 0.01])

const bulb = new Color(shop.bulb),
  dimBulb = new Color(shop.bulb).multiplyScalar(0.12),
  alarm = new Color('#ff2436'),
  flash = new Color()

export function Marquee({ theme, playing, z }: { theme: Theme; playing: boolean; z: number }) {
  const { baseUrl } = useXRift()
  const [face, metal] = useLoader(TextureLoader, [baseUrl + 'harpo/marquee.webp', baseUrl + 'harpo/metal.png'])
  useMemo(() => {
    face.colorSpace = SRGBColorSpace
    metal.colorSpace = SRGBColorSpace
  }, [face, metal])
  const accent = useMemo(() => new Color(theme.accent), [theme])
  const color = useMemo(
    () => (i: number, t: number, out: Color) => {
      if (playing) {
        // Alarm: the whole frame blinks red, the halves alternating.
        const on = Math.floor(t * 2.4 + (i < 34 ? 0 : 0.5)) % 2 === 0
        out.copy(on ? alarm : dimBulb)
        return
      }
      // A new game: 0.6 s of fast blinking in its accent.
      const since = clockNow() - swapClock.at
      if (since < 0.6) {
        out.copy(Math.floor(since * 16) % 2 ? accent : dimBulb)
        return
      }
      // The classic chase: one bulb in three lit, 8 steps a second.
      const lit = (i + Math.floor(t * 8)) % 3 === 0
      out.copy(lit ? bulb : flash.copy(bulb).multiplyScalar(0.28))
    },
    [playing, accent],
  )
  return (
    <group position={[4.4, 2.56, z]} rotation-y={-side}>
      <mesh raycast={ignore}>
        <boxGeometry args={[width, height, depth]} />
        <meshBasicMaterial map={metal} color="#3a2630" toneMapped={false} />
      </mesh>
      <mesh position-z={depth / 2 + 0.002} raycast={ignore}>
        <planeGeometry args={[width - 0.08, height - 0.08]} />
        <meshBasicMaterial color={shop.ground} toneMapped={false} />
      </mesh>
      <mesh position-z={depth / 2 + 0.004} raycast={ignore}>
        <planeGeometry args={[3.9, 0.39]} />
        <meshBasicMaterial map={face} transparent depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
      <Bulbs points={lamps} color={color} size={0.022} halo={0.11} />
      {/* Hangers up to the awning */}
      {[-1.6, 1.6].map((x) => (
        <mesh key={x} position={[x, height / 2 + 0.13, 0]} raycast={ignore}>
          <boxGeometry args={[0.025, 0.26, 0.025]} />
          <meshBasicMaterial color="#20161c" />
        </mesh>
      ))}
    </group>
  )
}
