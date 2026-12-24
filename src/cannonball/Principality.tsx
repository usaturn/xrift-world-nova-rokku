import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, DoubleSide, Group, SRGBColorSpace } from 'three'
import { Batch, type XYZ } from '../build'
import { cityFrame, enter, leave, waypoints } from './fessler'
import { ads, billboard } from './fesslaArt'
import type { Run } from './run'

const gold = '#ffd273'
const ice = '#78ffef'
const frame = (s: number) => cityFrame(s, { x: 0, y: 0, z: 0, yaw: 0 })
function point(s: number, offset: number, up: number): XYZ {
  const f = frame(s)
  return [f.x + Math.cos(f.yaw) * offset, up, f.z - Math.sin(f.yaw) * offset]
}

function buildCity() {
  const city = new Batch(), signs = new Batch()
  const panels = [...waypoints, ...ads]
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = panels.length * 256
  const c = canvas.getContext('2d')!
  panels.forEach((_, i) => {
    c.save()
    c.translate(0, i * 256)
    const stop = waypoints[i]
    if (stop) {
      c.fillStyle = '#0a1933'
      c.fillRect(0, 0, 1024, 256)
      c.strokeStyle = gold
      c.lineWidth = 6
      c.strokeRect(9, 9, 1006, 238)
      c.textAlign = 'center'
      c.font = 'bold 104px sans-serif'
      c.fillStyle = '#fff6de'
      c.fillText(stop.name, 512, 130, 920)
      c.font = 'bold 52px sans-serif'
      c.fillStyle = ice
      c.fillText('↑   ' + stop.en + '   ↑', 512, 211, 940)
    } else billboard(c, i - waypoints.length)
    c.restore()
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  function sign(s: number, x: number, y: number, width: number, tile: number) {
    signs.card(...point(s, x, y), width, width / 4, frame(s).yaw - Math.sign(x) * 0.42)
    signs.region(0.002, 1 - (tile + 0.995) / panels.length, 0.998, 1 - (tile + 0.005) / panels.length)
  }
  const box = (s: number, x: number, y: number, w: number, h: number, d: number, color: string) =>
    city.box(...point(s, x, y), w, h, d, color, frame(s).yaw)
  const sea = frame(6200)
  city.box(sea.x, -5, sea.z, 2400, 1, 2400, '#0d2a44')
  for (let s = enter - 54; s < leave + 170; s += 3) {
    const strip = (x: number, y: number, x2: number, y2: number, tint: string) =>
      city.quad(point(s, x, y), point(s + 3, x, y), point(s + 3, x2, y2), point(s, x2, y2), new Color(tint))
    strip(-9, 0, 9, 0, '#242537')
    if ((s - enter) % 12 === 0) {
      for (const x of [-3.6, 0, 3.6]) strip(x - 0.08, 0.018, x + 0.08, 0.018, '#cee1ff')
    }
    for (const side of [-1, 1]) {
      const x = side * 8.6
      strip(side * 7.3, 0.016, side * 7.5, 0.016, gold)
      strip(x, 0, x, 0.92, '#373650')
      strip(x, 0.78, x, 0.89, s < 5900 ? gold : ice)
      if ((s - enter) % 30 === 0) {
        box(s, x, 3.3, 0.2, 6.6, 0.2, '#64627f')
        box(s, x - side, 6.65, 2.4, 0.15, 0.4, '#ffefd0')
      }
    }
  }
  // Keep the skyline back from the inside of hairpins. Leave the quays and stadium open.
  const road = Array.from({ length: 500 }, (_, i) => frame(enter + i * 4))
  for (let s = enter + 12; s < leave; s += 26) {
    const platinum = s > 5660 && s < 6020
    for (const side of [-1, 1]) {
      if (s > 6020 && (side > 0 || s > 6450)) continue
      const x = side * (26 + 11 * Math.sin(s) ** 2)
      const [east, , south] = point(s, x, 0)
      if (road.some(p => Math.hypot(p.x - east, p.z - south) < 24)) continue
      const height = 18 + (platinum ? 92 : 54) * Math.sin(0.85 * s + side) ** 2
      const color = platinum ? gold : s % 3 ? '#916ddc' : ice
      box(s, x, height / 2 - 2, 18, height + 4, 17, platinum ? '#262544' : '#15172e')
      box(s, x, height, 18.4, 0.65, 17.4, color)
      for (let y = 4; y < height - 2; y += 3.5) {
        if (Math.sin(y * s) > -0.6) box(s, x, y, 18.2, 0.42, 17.2, color)
      }
      box(s, x - side * 9.1, height / 2, 0.22, height, 0.22, ice)
    }
  }
  for (let s = 6070; s < 6420; s += 64) {
    for (const x of [30, 46]) {
      box(s, x, 10, 1.3, 29, 1.3, '#db6140')
      city.rod(point(s, x, 22), point(s, 38, 35), 0.4, gold)
    }
    box(s, 42, 24, 52, 1.5, 2, '#e68c52')
    box(s, 18, 18, 0.2, 12, 0.2, '#998ea3')
    box(s, 18, 12, 4, 3, 8, '#348594')
    box(s, 38, 35, 1, 1, 1, '#ff4358')
  }
  // Stadium bowl, floodlit roof and ribs to the north of the final straight.
  const [cx, , cz] = point(6648, -69, 0)
  function rim(i: number, radius: number, height: number): XYZ {
    const angle = i * Math.PI / 32
    return [cx + Math.cos(angle) * radius * 1.26, height, cz + Math.sin(angle) * radius]
  }
  for (let i = 0; i < 64; i++) {
    city.quad(rim(i, 32, -4), rim(i + 1, 32, -4), rim(i + 1, 47, 26), rim(i, 47, 26), new Color('#41496d'))
    city.rod(rim(i, 32, -4), rim(i, 48, 27), 0.34, '#cebefe')
    city.rod(rim(i, 48, 27), rim(i + 1, 48, 27), 0.85, ice)
    if (i % 4 === 0) city.rod(rim(i, 48, 27), rim(i, 48, 33), 0.32, gold)
  }
  waypoints.forEach((stop, i) => {
    const s = i ? stop.s - 18 : enter + 86
    for (const side of [-1, 1]) box(s, side * 9.6, 5, i ? 0.6 : 2, i ? 10 : 22, 1.5, gold)
    box(s, 0, 10, 21, 0.4, 1.4, gold)
    sign(s, 0, 8.1, 15, i)
  })
  for (const [s, x, i] of [[5290, -16, 2], [5520, 16, 0], [5650, -16, 1], [5790, 16, 1], [5980, -16, 0], [6360, 16, 2], [6735, -16, 0]]) {
    box(s, x, 3, 0.65, 10, 0.65, '#777394')
    sign(s, x, 7.2, 15, waypoints.length + i)
  }
  return { geometry: city.finish(), boards: signs.finish(), texture }
}

const gate = frame(enter + 86)
export function Principality({ run }: { run: Run }) {
  const { geometry, boards, texture } = useMemo(buildCity, [])
  const doors = useRef<Group>(null)
  const group = useRef<Group>(null)
  useEffect(() => () => texture.dispose(), [texture])
  useFrame(() => {
    const s = run.view.s
    if (group.current) group.current.visible = s > enter - 10 && s < leave + 30
    if (!doors.current) return
    const open = Math.min(1, Math.max(0, (s - enter) / 64))
    doors.current.children.forEach((panel, i) => { panel.position.x = (i ? 1 : -1) * (4.5 + 9 * open) })
  })
  return <group ref={group}>
    <mesh geometry={geometry}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} /></mesh>
    <mesh geometry={boards}><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
    <group ref={doors} position={[gate.x, 3, gate.z]} rotation-y={gate.yaw}>
      {[-1, 1].map(side => <group key={side}>
        <mesh><boxGeometry args={[9, 6, 0.5]} /><meshBasicMaterial color="#422054" /></mesh>
        <mesh position={[0, 0, 0.29]}><boxGeometry args={[8.8, 0.45, 0.1]} /><meshBasicMaterial color={gold} /></mesh>
      </group>)}
    </group>
  </group>
}
