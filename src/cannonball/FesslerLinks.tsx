import { useEffect, useMemo } from 'react'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, SRGBColorSpace } from 'three'
import { Batch, type XYZ } from '../build'
import { course } from './course'
import { entryFrame, entryLength, exitFrame, exitLength, exitTurn } from './fesslerLinks'
import { glowTexture } from './models'

const gold = '#ffcf62', ice = '#67fff1', red = '#ff2445', white = '#fff8db'
const sides = [-1, 1]
const boards = [
  ['公国正門', 'FESSLER MAIN GATE', gold],
  ['本線へ右折', 'TURN RIGHT', ice],
  ['出口専用', 'EXIT ONLY', white],
  ['進入禁止', 'NO ENTRY', red],
] as const

function signTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256 * boards.length
  const c = canvas.getContext('2d')!
  boards.forEach(([name, en, accent], i) => {
    c.save()
    c.translate(0, 256 * i)
    c.fillStyle = accent === red ? '#600c21' : '#09223b'
    c.fillRect(0, 0, 1024, 256)
    c.strokeStyle = accent
    c.lineWidth = 7
    c.strokeRect(10, 10, 1004, 236)
    c.textAlign = 'center'
    c.font = 'bold 119px sans-serif'
    c.fillStyle = white
    c.fillText(name, 400, 139, 730)
    c.font = 'bold 56px sans-serif'
    c.fillStyle = accent === red ? white : accent
    c.fillText(en, 400, 216, 730)
    if (i < 2) {
      c.lineWidth = 32
      c.beginPath()
      c.moveTo(806, 206)
      c.lineTo(806, 149)
      c.quadraticCurveTo(806, 102, 853, 102)
      c.lineTo(960, 102)
      c.moveTo(891, 40)
      c.lineTo(957, 102)
      c.lineTo(891, 166)
      c.stroke()
    } else {
      c.fillStyle = red
      c.beginPath()
      c.arc(886, 128, 91, 0, 2 * Math.PI)
      c.fill()
      c.fillStyle = white
      c.fillRect(817, 112, 138, 32)
    }
    c.restore()
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

function buildLink(entry: boolean, unlocked: boolean) {
  const deck = new Batch(), signs = new Batch(), lights = new Batch()
  const color = new Color()
  const accent = entry ? gold : ice
  const end = (entry ? entryLength : exitLength) + 96
  const tunnel = end - 144
  // Build both links outwards from the main road. Positive x is always the driver's right.
  const frame = (d: number) => {
    const out = { x: 0, y: 0, z: 0, yaw: 0 }
    return entry ? entryFrame(course, d, out) : exitFrame(course, exitLength - d, out)
  }
  const point = (d: number, x: number, y: number): XYZ => {
    const f = frame(d)
    return [f.x + x * Math.cos(f.yaw), f.y + y, f.z - x * Math.sin(f.yaw)]
  }
  const box = (d: number, x: number, y: number, w: number, h: number, depth: number, tint: string) =>
    deck.box(...point(d, x, y), w, h, depth, tint, frame(d).yaw)
  const strip = (d: number, x: number, y: number, x1: number, y1: number, tint: string) =>
    deck.quad(point(d, x, y), point(d, x1, y1), point(d + 3, x1, y1), point(d + 3, x, y), color.set(tint))
  const panel = (at: XYZ, tile: number, width: number, yaw: number) => {
    signs.card(...at, width, width / 4, yaw)
    signs.region(0, 1 - (tile + 0.995) / boards.length, 1, 1 - (tile + 0.005) / boards.length)
  }
  const board = (d: number, tile: number) => {
    panel(point(d, 0, 6.7), tile, 13.6, frame(d).yaw)
    for (const side of sides) box(d, side * 8.3, 4.3, 0.35, 8.6, 0.42, '#62647c')
    box(d, 0, 8.6, 17.2, 0.42, 0.65, boards[tile][2])
  }

  for (let d = 0; d < end; d += 3) {
    // The first 60 m share the paved junction. Begin the bridge before the
    // outer corner of the deck leaves the far carriageway.
    if (d >= 60) {
      strip(d, -8.6, 0.04, 8.6, 0.04, '#222434')
      strip(d, -8.6, -1.15, 8.6, -1.15, '#151722')
      if (d % 12 === 0) for (const x of [-3.6, 0, 3.6]) strip(d, x - 0.09, 0.06, x + 0.09, 0.06, '#cbd8e6')
      if (d >= 96 && d % 48 === 0) {
        box(d, 0, -1.65, 16.8, 1.1, 2.7, '#343647')
        for (const side of sides) box(d, side * 5, -10.2, 2.4, 16.2, 2.4, '#292b3a')
      }
    }
    for (const side of sides) {
      if (side < 0 && d < 60) continue
      const x = side * 8.6
      strip(d, side * 7.25, 0.06, side * 7.43, 0.06, accent)
      strip(d, x, -1.15, x, 1.1, '#44485e')
      strip(d, x, 1.1, x - side * 0.36, 1.1, '#8990ac')
      strip(d, x - side * 0.36, 1.1, x - side * 0.36, 0, '#3a3956')
      strip(d, x - side * 0.37, 0.72, x - side * 0.37, 0.87, accent)
      if (d >= tunnel) {
        strip(d, x, 1.1, x, 9, '#18162a')
        strip(d, x, 9, 0, 9, '#111120')
        if (d % 12 === 0) {
          box(d, x, 5, 0.52, 8, 0.36, accent)
          box(d, side * 4.3, 9, 8.6, 0.45, 0.36, accent)
        }
      } else if (d >= 90 && d % 30 === 0) {
        box(d, x, 3.6, 0.24, 7.2, 0.24, '#6f7188')
        box(d, x - side, 7.2, 2.2, 0.24, 0.44, white)
        lights.card(...point(d, x - side, 7.2), 5, 2.5, frame(d).yaw, undefined, accent)
      }
    }
  }
  box(end, 0, 4.5, 17.3, 9.1, 0.5, '#08081b')

  // Approach arrows follow the pavement, with chevrons on the outside of the bend.
  const flow = entry ? 1 : -1
  const bend = exitLength - exitTurn
  const arrows = entry ? [18, 36, 54] : [bend + 24, bend, bend - 24]
  if (unlocked) for (const d of arrows) {
    for (const x of entry ? [5.4] : [-5.4, -1.8, 1.8, 5.4]) {
      for (const side of sides) {
        const tip = point(d + flow * 3, x, 0.09)
        const back = point(d + flow, x, 0.09)
        deck.quad(tip, point(d - flow * 3, x + side * 1.4, 0.09),
          point(d - flow * 5, x + side * 1.4, 0.09), back, color.set(accent))
      }
    }
  }
  for (let d = 78; d < 153; d += 9) {
    const x = -8.1
    box(d, -8.4, 2.15, 0.34, 2.4, 3.6, '#111523')
    for (const side of sides) {
      deck.rod(point(d + flow, x, 2.15), point(d - flow, x, 2.15 + side), 0.19, accent, 5)
    }
  }
  if (entry) board(66, unlocked ? 0 : 3)
  else {
    board(108, 1)
    // The wrong-way warning faces only main-road traffic, not drivers leaving the city.
    panel(point(72, -11.5, 4.6), unlocked ? 2 : 3, 11.2, frame(0).yaw - 1.05)
    box(72, -11.5, 1.6, 0.4, 3.2, 0.4, '#62647c')
  }
  if (!unlocked) {
    for (const y of [0.45, 2.15]) box(66, 0, y, 16.8, 0.32, 0.4, red)
    for (let x = -7; x <= 7; x += 2) {
      for (const side of sides) deck.rod(point(66, x + side * 0.8, 0.5), point(66, x - side * 0.8, 2.1), 0.14, red)
      lights.card(...point(66, x, 2.2), 4, 2.4, frame(66).yaw, undefined, red)
    }
  }
  return { deck: deck.finish(), signs: signs.finish(), lights: lights.finish() }
}

export function FesslerLinks({ unlocked }: { unlocked: boolean }) {
  const ramps = useMemo(() => [buildLink(true, unlocked), buildLink(false, unlocked)], [unlocked])
  const map = useMemo(signTexture, [])
  useEffect(() => () => map.dispose(), [map])
  useEffect(() => () => {
    for (const { deck, signs, lights } of ramps) {
      deck.dispose()
      signs.dispose()
      lights.dispose()
    }
  }, [ramps])
  return <group>
    {ramps.map(({ deck, signs, lights }, i) => <group key={i}>
      <mesh geometry={deck}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} /></mesh>
      <mesh geometry={signs}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
      <mesh geometry={lights}>
        <meshBasicMaterial vertexColors map={glowTexture()} blending={AdditiveBlending} transparent depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>)}
  </group>
}
