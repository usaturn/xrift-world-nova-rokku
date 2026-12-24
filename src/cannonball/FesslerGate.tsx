import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, SRGBColorSpace } from 'three'
import { Batch, type XYZ } from '../build'
import { gateS } from './fessler'
import { FesslerCrest } from './FesslerCrest'
import { glowTexture } from './models'
import type { Run } from './run'

const sides = [-1, 1]
const gold = '#ffcd66', bronze = '#a35b32', ivory = '#ffe2af', lamp = '#fff7cc'
const marble = '#9a8ba1', slate = '#3a3455', shadow = '#241e39', roof = '#163451'
const towerX = 15, opening = 9.2

// A stepped gold lozenge surrounding a faceted ruby.
function jewel(b: Batch, x: number, y: number, z: number, r: number) {
  const face = Math.sign(z)
  b.rod([x, y, z], [x, y, z + face * 0.17], r, gold, 4, r * 0.84)
  b.rod([x, y, z + face * 0.17], [x, y, z + face * 0.36], r * 0.63, '#fc295a', 4, 0.04)
}

// Elliptical vault, seen from the road in both directions. The ribs step out of the
// masonry on both faces and repeat along the soffit as the driver passes underneath.
function vault(b: Batch, lights: Batch) {
  const steps = 32
  const point = (i: number, radius: number, z: number): XYZ => {
    const angle = i * Math.PI / steps
    return [Math.cos(angle) * radius, 8.5 + Math.sin(angle) * radius * 0.6, z]
  }
  const color = new Color()
  for (let i = 0; i < steps; i++) {
    const band = (r: number, z: number, outer: number, back: number, tint: string) =>
      b.quad(point(i, r, z), point(i + 1, r, z), point(i + 1, outer, back), point(i, outer, back), color.set(tint))
    band(opening, -4, opening, 4, i % 2 ? slate : '#453d5e')
    for (const z of [-3.6, -1.2, 1.2, 3.6]) {
      band(opening, z - 0.24, 9, z - 0.12, bronze)
      band(9, z - 0.12, 9, z + 0.12, lamp)
      band(9, z + 0.12, opening, z + 0.24, gold)
    }
    for (const side of sides) {
      const a = point(i, opening, side * 4), c = point(i + 1, opening, side * 4)
      b.quad(a, c, [c[0], 18.7, c[2]], [a[0], 18.7, a[2]], color.set(slate))
      // The cut stone blocks sit between two projecting gold mouldings.
      band(opening, side * 4, 9, side * 4.6, bronze)
      band(9, side * 4.6, 9.4, side * 4.65, gold)
      band(9.4, side * 4.65, 9.7, side * 4.2, ivory)
      band(9.7, side * 4.2, 10.8, side * 4.2, i % 2 ? marble : '#c8b69f')
      band(10.8, side * 4.2, 11.1, side * 4.6, bronze)
      band(11.1, side * 4.6, 11.4, side * 4.6, gold)
      band(11.4, side * 4.6, 11.4, side * 4, shadow)
      b.rod(point(i, 9.64, side * 4.24), point(i, 10.85, side * 4.24), 0.05, slate, 4)
      if (i % 2) lights.card(...point(i, 9.17, side * 4.75), 2, 2, 0, undefined, '#ffa646')
    }
  }
  for (const side of sides) {
    jewel(b, 0, 14.92, side * 4.65, 1.1)
    for (const x of [-8.15, 8.15]) jewel(b, x, 14.7, side * 4.04, 0.91)
    for (const z of [-3.6, -1.2, 1.2, 3.6]) {
      b.box(side * 9.16, 4.25, z, 0.4, 8.5, 0.55, bronze)
      b.box(side * 8.93, 4.25, z, 0.08, 8.5, 0.23, lamp)
    }
    for (const y of [1.6, 2, 7.6]) b.box(side * 9.1, y, 0, 0.38, 0.11, 8, gold)
    for (const z of [-2.4, 0, 2.4]) {
      for (let j = 0; j < 3; j++) {
        b.box(side * 9.15, 3 + j * 1.8, z, 0.15, 1.72, 1.72, j % 2 ? marble : '#796983')
      }
    }
  }
}

function pinnacle(b: Batch, lights: Batch, x: number, y: number, z: number, size: number) {
  const height = size * 2.25
  const top: XYZ = [x, y + height, z]
  b.rod([x, y - 0.85, z], [x, y, z], size, gold, 8)
  b.rod([x, y, z], top, size, roof, 8, 0)
  for (const t of [0.16, 0.42]) {
    b.rod([x, y + height * t, z], [x, y + height * t + 0.18, z], size * (1 - t) + 0.12, bronze, 8)
  }
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    b.rod([x + Math.cos(angle) * size, y, z + Math.sin(angle) * size], top, 0.075, gold, 4, 0.025)
  }
  b.rod(top, [x, top[1] + 1.4, z], 0.25, gold, 8, 0.04)
  b.rod(top, [x, top[1] + 0.52, z], 0.32, lamp, 8, 0.22)
  lights.card(x, top[1] + 0.2, z + 0.4, 3, 3, 0, undefined, gold)
}

function tower(b: Batch, lights: Batch, side: number) {
  const x = side * towerX
  b.box(x, 9.6, 0, 11.6, 20, 8, slate)
  b.box(side * 24.8, 5.8, 0, 10, 12, 6, shadow)
  for (const y of [1, 11.5]) {
    b.box(side * 24.8, y, 0, 10.2, 1.05, 6.8, marble)
    b.box(side * 24.8, y + 0.52, 0, 10.4, 0.17, 7, gold)
  }
  // The lantern above each tower has a ring of warm, mullioned windows.
  b.rod([x, 19.3, 0], [x, 24, 0], 4.4, shadow, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.5) * Math.PI / 6
    for (const dx of [-0.39, 0.39]) {
      b.box(x + Math.sin(a) * 4.3 + Math.cos(a) * dx, 21.9, Math.cos(a) * 4.3 - Math.sin(a) * dx, 0.54, 2.95, 0.12, ivory, a)
    }
  }
  pinnacle(b, lights, x, 24, 0, 4.9)
  pinnacle(b, lights, side * 27.4, 12.8, 0, 2.45)

  for (const face of sides) {
    // Fluted columns framing the hanging standards, then slender piers along the wings.
    for (const offset of [10.4, 19.6, 22.8, 26, 29.2]) {
      const cx = side * offset, main = offset < 21
      const z = face * (main ? 4.85 : 3.5)
      const radius = main ? 0.83 : 0.45
      const h = main ? 16.2 : 10.6
      b.box(cx, 1.1, z, radius * 2.9, 2.35, radius * 2.9, marble)
      b.rod([cx, 2.1, z], [cx, h, z], radius, '#e2c9b6', 12, radius * 0.82)
      for (const y of [2.25, 2.66, h - 0.46, h]) {
        b.rod([cx, y - 0.13, z], [cx, y + 0.13, z], radius * 1.28, gold, 12)
      }
      if (main) {
        for (const dx of [-0.34, 0, 0.34]) {
          b.rod([cx + dx, 2.7, z + face * 0.8], [cx + dx, h - 0.5, z + face * 0.65], 0.056, ivory, 4)
        }
        b.box(cx, h + 0.5, z, 2.45, 0.92, 2.45, marble)
        pinnacle(b, lights, cx, h + 1.2, z, 1.32)
      } else {
        const wx = cx - side * 1.6
        b.box(wx, 6.4, face * 3.13, 1.38, 6.9, 0.22, '#ffa859')
        b.box(wx, 6.4, face * 3.3, 0.16, 7, 0.16, bronze)
        for (const y of [5.5, 8]) b.box(wx, y, face * 3.3, 1.44, 0.18, 0.16, bronze)
      }
    }
    for (const y of [1, 15.4, 18.6]) {
      b.box(x, y, face * 4, 11.8, 1.25, 1.15, marble)
      b.box(x, y + 0.65, face * 4, 12, 0.18, 1.34, gold)
    }
    for (let dx = -3; dx <= 3; dx++) b.box(x + dx, 16.95, face * 4.12, 0.49, 1.98, 0.38, '#69607b')
    jewel(b, x, 17, face * 4.33, 0.9)
    b.rod([x - 3.9, 14.7, face * 5.1], [x + 3.9, 14.7, face * 5.1], 0.17, gold)
    for (const inset of [0, 0.16]) {
      const w = 3.32 - inset
      const z = face * (5 + inset)
      const silk = new Color(inset ? '#951134' : gold)
      const tip: XYZ = [x, 2.25 + 1.5 * inset, z]
      const left: XYZ = [x - w, 4.75, z], right: XYZ = [x + w, 4.75, z]
      b.quad(left, right, [x + w, 14.65, z], [x - w, 14.65, z], silk)
      b.quad(left, right, tip, tip, silk)
    }
    for (const dx of [-2.85, 2.85]) b.box(x + dx, 9.75, face * 5.2, 0.07, 9.55, 0.05, gold)
    for (const dx of [-1, 1]) {
      b.rod([x + dx * 2.85, 4.98, face * 5.2], [x, 3, face * 5.2], 0.05, gold, 4)
    }
    b.rod([x, 2.3, face * 5], [x, 1.6, face * 5], 0.13, gold, 6, 0.31)
    // Lanterns projecting towards the carriageway.
    const lx = side * 10.4, lz = face * 6.5
    b.box(lx, 3, face * 5.8, 0.28, 0.28, 1.65, bronze)
    b.rod([lx, 3, lz], [lx, 4.9, lz], 0.44, lamp, 8, 0.6)
    b.rod([lx, 4.9, lz], [lx, 5.65, lz], 0.75, gold, 8, 0.05)
    lights.card(lx, 4, lz + face * 0.7, 4.8, 6, 0, undefined, '#ff9a39')
  }
}

function buildGate() {
  const stone = new Batch(), lights = new Batch()
  vault(stone, lights)
  for (const side of sides) tower(stone, lights, side)
  stone.box(0, 18.3, 0, 19, 4.2, 8.36, shadow)
  for (const y of [16.32, 20.3]) {
    stone.box(0, y, 0, 19.1, 0.36, 9.2, gold)
    stone.box(0, y + 0.25, 0, 19.4, 0.16, 9.4, ivory)
  }
  // Gilded coronet with a ruby centre above the lintel.
  stone.rod([0, 20.5, 0], [0, 21.4, 0], 3.9, gold, 12, 4.1)
  stone.rod([0, 21.4, 0], [0, 23.6, 0], 3.62, '#9c102f', 12, 2)
  for (const face of sides) jewel(stone, 0, 21.6, face * 4.2, 0.98)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    const tip: XYZ = [4 * Math.sin(a), 24.6 + (i % 2 ? 0 : 1.2), 4 * Math.cos(a)]
    stone.rod([3.5 * Math.sin(a), 21, 3.5 * Math.cos(a)], tip, 0.85, gold, 6, 0.13)
    stone.rod(tip, [tip[0], tip[1] + 0.55, tip[2]], 0.44, lamp, 8, 0.14)
  }
  return { stone: stone.finish(), lights: lights.finish() }
}

function inscription() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 192
  const c = canvas.getContext('2d')!
  c.fillStyle = '#12162f'
  c.fillRect(0, 0, 1024, 192)
  c.textAlign = 'center'
  c.font = 'bold 104px serif'
  c.fillStyle = ivory
  c.fillText('フェスラー公国', 512, 106, 1000)
  c.font = 'bold 43px serif'
  c.fillStyle = gold
  c.fillText('P R I N C I P A L I T Y   O F   F E S S L E R', 512, 168, 970)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

function buildDoor() {
  const door = new Batch()
  door.box(0, 4.2, 0, opening, 8.4, 0.42, shadow)
  for (const z of sides) {
    for (const y of [0.4, 1.3, 7, 8]) door.box(0, y, z * 0.24, opening, 0.16, 0.16, gold)
    for (let i = -4; i <= 4; i++) {
      door.box(i, 4.2, z * 0.24, 0.08, 8.3, 0.15, bronze)
      const mid: XYZ = [i + 0.5, 4.2, z * 0.36]
      door.rod([i - 0.5, 1.4, z * 0.36], mid, 0.1, gold, 4)
      door.rod(mid, [i - 0.5, 7, z * 0.36], 0.1, gold, 4)
    }
    for (const x of [-4.45, 4.45]) door.box(x, 4.2, z * 0.32, 0.2, 8.4, 0.19, lamp)
  }
  return door.finish()
}

export function FesslerGate({ run }: { run: Run }) {
  const { stone, lights } = useMemo(buildGate, [])
  const door = useMemo(buildDoor, [])
  const title = useMemo(inscription, [])
  const doors = useRef<Group>(null)
  useEffect(() => () => {
    stone.dispose()
    lights.dispose()
    door.dispose()
    title.dispose()
  }, [stone, lights, door, title])
  useFrame(() => {
    if (!doors.current) return
    // Slide into the towers from 100 m out. Even at full speed all lanes are open with 45 m to spare.
    const progress = Math.min(1, Math.max(0, (run.view.s - gateS + 100) / 55))
    const open = progress * progress * (3 - 2 * progress)
    doors.current.visible = progress < 1
    doors.current.children.forEach((panel, i) => { panel.position.x = sides[i] * opening * (0.5 + open) })
  })
  return <group>
    <mesh geometry={stone}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} /></mesh>
    <mesh geometry={lights}>
      <meshBasicMaterial map={glowTexture()} vertexColors transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} forceSinglePass toneMapped={false} />
    </mesh>
    {sides.map(face => <group key={face} rotation-y={face > 0 ? 0 : Math.PI}>
      <mesh position={[0, 18.4, 4.23]}>
        <planeGeometry args={[17.6, 3.3]} />
        <meshBasicMaterial map={title} toneMapped={false} />
      </mesh>
      {sides.map(side => <group key={side} position={[side * towerX, 9.3, 5.23]}>
        <FesslerCrest size={5.5} />
      </group>)}
    </group>)}
    <group ref={doors}>
      {sides.map(side => <mesh key={side} geometry={door} scale-x={side}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>)}
    </group>
  </group>
}
