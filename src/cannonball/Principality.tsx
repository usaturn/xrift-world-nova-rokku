import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, DoubleSide, Group, SRGBColorSpace } from 'three'
import { Batch, type XYZ } from '../build'
import { cityFrame, enter, gateS, leave, waypoints } from './fessler'
import { FesslerCrest } from './FesslerCrest'
import { ads, billboard } from './fesslaArt'
import type { Run } from './run'

const gold = '#ffd273'
const ice = '#78ffef'
const frame = (s: number) => cityFrame(s, { x: 0, y: 0, z: 0, yaw: 0 })
function point(s: number, offset: number, up: number, back = 0): XYZ {
  const f = frame(s)
  const cos = Math.cos(f.yaw), sin = Math.sin(f.yaw)
  return [f.x + cos * offset + sin * back, up, f.z - sin * offset + cos * back]
}

const gate = frame(gateS)
const towers = [-12.5, 12.5]

// Stepped gatehouses with gold-edged standards facing the approach. The doors slide behind the standards.
function gatehouses(city: Batch) {
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) =>
    city.box(...point(gateS, x, y, z), w, h, d, color, gate.yaw)
  for (const x of towers) {
    box(x, 6.8, 0, 7.2, 14, 5, '#343255')
    box(x, 1, 0, 7.7, 2, 5.6, '#75628b')
    box(x, 2, 0, 7.8, 0.22, 5.7, gold)
    for (const side of [-1, 1]) {
      box(x + side * 3.2, 8, 2.5, 0.55, 12, 0.7, '#e5d8be')
      box(x + side * 3.2, 8, 2.9, 0.1, 12, 0.1, gold)
    }
    for (let i = 0; i < 3; i++) {
      box(x, 14 + i, 0, 7.8 - i * 2, 1, 5.6 - i, '#615376')
      box(x, 14.5 + i, 0, 8 - i * 2, 0.16, 5.8 - i, gold)
    }
    city.rod(point(gateS, x, 16.5), point(gateS, x, 21), 1.6, gold, 4, 0.04)
    // The same pentagonal pennant, inset in velvet to leave a narrow gold piping.
    for (const inset of [0, 0.16]) {
      const edge = 2.8 - inset
      const p = (dx: number, y: number) => point(gateS, x + dx, y, 3 + inset)
      const color = new Color(inset ? '#680f31' : gold)
      const tip = p(0, 2.6 + inset * 1.5)
      city.quad(p(-edge, 4.6), p(edge, 4.6), p(edge, 13 - inset), p(-edge, 13 - inset), color)
      city.quad(p(-edge, 4.6), p(edge, 4.6), tip, tip, color)
    }
  }
}

// The road and tower faces share the sign atlas. Keep the night lights stable across retries.
function asphalt(c: CanvasRenderingContext2D) {
  const pavement = c.createLinearGradient(0, 0, 1024, 0)
  for (let x = 0; x <= 1024; x += 16) {
    const glow = Math.exp(-Math.abs(Math.min(x, 1024 - x) - 67) / 58)
    const tire = Math.cos(x / 16.3) ** 4
    pavement.addColorStop(x / 1024, `rgb(${30 + 34 * glow - 5 * tire}, ${31 + 23 * glow - 6 * tire}, ${48 + 44 * glow - 8 * tire})`)
  }
  c.fillStyle = pavement
  c.fillRect(0, 0, 1024, 256)
  let seed = 3247
  const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 24000; i++) {
    c.fillStyle = i % 2 ? '#acc8ec16' : '#02021842'
    c.fillRect(noise() * 1024, noise() * 256, 1 + noise() * 3, 1 + noise() * 2)
  }
}

function windows(c: CanvasRenderingContext2D) {
  c.fillStyle = '#161932'
  c.fillRect(0, 0, 1024, 256)
  for (let i = 0; i < 40; i++) {
    for (let j = 0; j < 3; j++) {
      const lit = Math.sin(i * 7 + j * 33) > 0.14
      c.fillStyle = lit ? ['#6979ab', '#dfad85', '#5db4c6'][(i + j) % 3] : '#282443'
      c.fillRect(5 + i * 25.5, 13 + j * 84, 19, 62)
      c.fillStyle = '#16152a88'
      c.fillRect(5 + i * 25.5, 32 + j * 84, 19, 3)
    }
  }
}

function buildCity() {
  // Cull distant stretches of the five-kilometre detour with the camera frustum.
  const span = 400
  const chunks = Array.from({ length: Math.ceil((leave - enter) / span) }, () => ({ city: new Batch(), signs: new Batch() }))
  const chunk = (s: number) => chunks[Math.max(0, Math.min(chunks.length - 1, Math.floor((s - enter) / span)))]
  const [, { s: sunrise }, { s: platinum }, { s: waterfront }, { s: stadium }] = waypoints
  const street = waypoints.length + ads.length
  const facade = street + 1
  const tiles = facade + 1
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = tiles * 256
  const c = canvas.getContext('2d')!
  for (let i = 0; i < tiles; i++) {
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
    } else if (i === street) asphalt(c)
    else if (i === facade) windows(c)
    else billboard(c, i - waypoints.length)
    c.restore()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  function region(signs: Batch, tile: number, u = 0.002, v = 0.998) {
    signs.region(u, 1 - (tile + 0.994) / tiles, v, 1 - (tile + 0.006) / tiles)
  }
  function sign(s: number, x: number, y: number, width: number, tile: number) {
    const { signs } = chunk(s)
    signs.card(...point(s, x, y), width, width / 4, frame(s).yaw - Math.sign(x) * 0.42)
    region(signs, tile)
  }
  const box = (s: number, x: number, y: number, w: number, h: number, d: number, color: string) =>
    chunk(s).city.box(...point(s, x, y), w, h, d, color, frame(s).yaw)
  const white = new Color('#ffffff')
  for (let s = enter - 54; s < leave + 170; s += 6) {
    const { city, signs } = chunk(s)
    const strip = (x: number, y: number, x2: number, y2: number, tint: string, length = 6) =>
      city.quad(point(s, x, y), point(s + length, x, y), point(s + length, x2, y2), point(s, x2, y2), new Color(tint))
    signs.quad(point(s, -9, 0), point(s, 9, 0), point(s + 6, 9, 0), point(s + 6, -9, 0), white)
    region(signs, street)
    if ((s - enter) % 12 === 0) {
      for (const x of [-3.6, 0, 3.6]) strip(x - 0.08, 0.018, x + 0.08, 0.018, '#cee1ff', 3)
    }
    for (const side of [-1, 1]) {
      const x = side * 8.6
      strip(side * 7.3, 0.016, side * 7.5, 0.016, gold)
      strip(x, -1, x, 0.92, '#373650')
      strip(x, 0.26, x, 0.33, '#9586bf')
      strip(x, 0.78, x, 0.89, s < platinum ? gold : ice)
      // Leave the sightline to both crests clear as the gate comes into view.
      if ((s - enter) % 30 === 0 && Math.abs(s - gateS) > 30) {
        box(s, x, 3.3, 0.2, 6.6, 0.2, '#64627f')
        box(s, x - side, 6.65, 2.4, 0.15, 0.4, '#ffefd0')
      }
    }
  }
  // Keep the skyline back from the inside of hairpins. Leave the quays and stadium open.
  const road = Array.from({ length: Math.ceil((leave - enter) / 4) + 1 }, (_, i) => frame(enter + i * 4))
  for (let s = enter + 12; s < leave; s += 26) {
    const { signs } = chunk(s)
    const highrise = s > sunrise + 180 && s < waterfront - 360
    for (const side of [-1, 1]) {
      if (side > 0 && s > waterfront - 360 && s < stadium - 680) continue
      if (side < 0 && s > stadium - 680 && s < stadium + 80) continue
      const x = side * (26 + 11 * Math.sin(s) ** 2)
      const [east, , south] = point(s, x, 0)
      if (road.some(p => (p.x - east) ** 2 + (p.z - south) ** 2 < 24 ** 2)) continue
      const height = 18 + (highrise ? 92 : 54) * Math.sin(0.85 * s + side) ** 2
      const color = highrise ? gold : s % 3 ? '#916ddc' : ice
      box(s, x, height / 2 - 2, 18, height + 4, 17, highrise ? '#262544' : '#15172e')
      box(s, x, height, 18.4, 0.65, 17.4, color)
      for (let y = 5; y < height - 4; y += 8) {
        const yaw = frame(s).yaw
        const u = ((s + y) % 3) / 4
        const [bx, by, bz] = point(s, x, y)
        signs.card(bx + 8.53 * Math.sin(yaw), by, bz + 8.53 * Math.cos(yaw), 17.7, 7.8, yaw)
        region(signs, facade, u, u + 0.49)
        signs.card(...point(s, x - side * 9.04, y), 16.8, 7.8, yaw - side * Math.PI / 2)
        region(signs, facade, 0.25, 0.74)
        box(s, x, y + 3.84, 18.2, 0.22, 17.2, color)
      }
      box(s, x - side * 9.1, height / 2, 0.22, height, 0.22, ice)
    }
  }
  for (let s = waterfront - 220; s < stadium - 760; s += 64) {
    const { city } = chunk(s)
    for (const x of [30, 46]) {
      box(s, x, 10, 1.3, 29, 1.3, '#db6140')
      city.rod(point(s, x, 22), point(s, 38, 35), 0.4, gold)
    }
    box(s, 42, 24, 52, 1.5, 2, '#e68c52')
    box(s, 18, 18, 0.2, 12, 0.2, '#998ea3')
    box(s, 18, 12, 4, 3, 8, '#348594')
    box(s, 38, 35, 1, 1, 1, '#ff4358')
    box(s, 35, -2, 39, 3, 18, '#39385a')
    for (let i = 0; i < 4; i++) {
      box(s + 5, 27 + 4 * i, 1, 3.9, 3, 6, ['#904362', '#386a91', '#dd8b31', '#295c83'][i])
    }
  }
  // Stadium bowl, floodlit roof and ribs to the north of the final straight.
  const { city } = chunk(stadium)
  const [cx, , cz] = point(stadium - 125, -69, 0)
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
  gatehouses(chunk(gateS).city)
  waypoints.forEach((stop, i) => {
    const s = i ? stop.s - 18 : gateS
    if (i) for (const side of [-1, 1]) box(s, side * 9.6, 5, 0.6, 10, 1.5, gold)
    box(s, 0, 10, 21, 0.4, 1.4, gold)
    sign(s, 0, 8.1, 15, i)
  })
  for (const [s, x, i] of [
    [gateS + 160, -16, 2], [sunrise - 250, 16, 0], [sunrise + 150, -16, 1],
    [platinum - 300, 16, 1], [platinum + 260, -16, 0], [waterfront + 640, 16, 2], [stadium + 130, -16, 0],
  ]) {
    box(s, x, 3, 0.65, 10, 0.65, '#777394')
    sign(s, x, 7.2, 15, waypoints.length + i)
  }
  return { chunks: chunks.map(({ city, signs }) => ({ geometry: city.finish(), boards: signs.finish() })), texture }
}

export function Principality({ run }: { run: Run }) {
  const { chunks, texture } = useMemo(buildCity, [])
  const doors = useRef<Group>(null)
  const group = useRef<Group>(null)
  useEffect(() => () => {
    for (const { geometry, boards } of chunks) {
      geometry.dispose()
      boards.dispose()
    }
    texture.dispose()
  }, [chunks, texture])
  useFrame(() => {
    const s = run.view.s
    if (group.current) group.current.visible = s > enter - 10 && s < leave + 30
    if (!doors.current) return
    const open = Math.min(1, Math.max(0, (s - enter) / 64))
    doors.current.children.forEach((panel, i) => { panel.position.x = (i ? 1 : -1) * (4.5 + 9 * open) })
  })
  return <group ref={group}>
    {chunks.map(({ geometry, boards }, i) => <group key={i}>
      <mesh geometry={geometry}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} /></mesh>
      <mesh geometry={boards}><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
    </group>)}
    {towers.map(x => <group key={x} position={point(gateS, x, 8, 3.2)} rotation-y={gate.yaw}>
      <FesslerCrest size={4.8} />
    </group>)}
    <group ref={doors} position={[gate.x, 3, gate.z]} rotation-y={gate.yaw}>
      {[-1, 1].map(side => <group key={side}>
        <mesh><boxGeometry args={[9, 6, 0.5]} /><meshBasicMaterial color="#422054" /></mesh>
        <mesh position={[0, 0, 0.29]}><boxGeometry args={[8.8, 0.45, 0.1]} /><meshBasicMaterial color={gold} /></mesh>
      </group>)}
    </group>
  </group>
}
