// The biker union 新星狂走會 on the road (added by shinsei): what turns an ordinary car or bike into a 族車.
// Tall banners (のぼり) on poles at the tail that whip in the wind, long chrome exhausts raked up and back
// (竹槍マフラー) with a flame at the tips when the rider guns it (ハンス's truck gets two stacks behind the cab), and a
// violet glow on the road under each rider. The paint and the red lamps are in Traffic. Mounted by Hazards inside
// the course group.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { course } from './course'
import { glowTexture } from './models'
import type { Run } from './run'
import { crimson, noboriText, paintNobori, rose, violet } from './shinseiArt'
import { carSize, roadPoint, type Car, type RoadFrame } from './types'

const pool = 8

function canvasTexture(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

type Crew = NonNullable<Car['crew']>
const accents: Record<Crew, string> = { wall: violet, raider: violet, hans: crimson, queen: rose }

/** Where the dressing goes on each body: pole spots [x, z], pole base and height, flag size, pipes */
function fit(car: Car) {
  const size = carSize[car.kind]
  const half = size.width / 2
  if (car.kind === 'bike')
    return { poles: [[0, size.length / 2 - 0.25]], base: 0.85, pole: 1.7, flag: 0.42, pipes: [[-0.17, 0.5, 0.85], [0.17, 0.5, 0.85]], pipe: 0.9, rake: 0.75, stacks: false }
  if (car.kind === 'truck')
    return { poles: [[-half + 0.2, size.length / 2 - 0.3], [half - 0.2, size.length / 2 - 0.3]], base: size.height - 0.1, pole: 1.6, flag: 0.55, pipes: [[-1.15, 1.9, -size.length / 2 + 2.3], [1.15, 1.9, -size.length / 2 + 2.3]], pipe: 2.9, rake: 1.45, stacks: true }
  const base = car.kind === 'compact' ? 1.5 : size.height * 0.7
  return {
    poles: [[-half + 0.22, size.length / 2 - 0.35], [half - 0.22, size.length / 2 - 0.35]],
    base,
    pole: 1.75,
    flag: 0.5,
    pipes: [[-half + 0.38, 0.45, size.length / 2 - 0.05], [half - 0.38, 0.45, size.length / 2 - 0.05]],
    pipe: 1.45,
    rake: 0.95,
    stacks: false,
  }
}

export function ShinseiCrew({ run }: { run: Run }) {
  const rigs = useRef<(T.Group | null)[]>([])
  const art = useMemo(() => {
    const kinds: Crew[] = ['wall', 'hans', 'queen']
    const flags = new Map<string, T.MeshBasicMaterial>()
    const maps: T.Texture[] = []
    for (const crew of kinds)
      for (const second of [false, true]) {
        const map = canvasTexture(128, 448, (c) => paintNobori(c, noboriText(crew, second), accents[crew]))
        maps.push(map)
        flags.set(crew + (second ? '2' : '1'), new T.MeshBasicMaterial({ map, side: T.DoubleSide, toneMapped: false }))
      }
    const glows = new Map<string, T.MeshBasicMaterial>()
    for (const crew of kinds)
      glows.set(
        crew,
        new T.MeshBasicMaterial({
          map: glowTexture(),
          color: accents[crew],
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          toneMapped: false,
          opacity: 0.7,
        }),
      )
    const flame = new T.MeshBasicMaterial({
      map: glowTexture(),
      color: '#ff7a2a',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
    const chrome = new T.MeshBasicMaterial({ color: '#c9ccd8' })
    const tips = new Map<string, T.MeshBasicMaterial>()
    for (const crew of kinds) tips.set(crew, new T.MeshBasicMaterial({ color: accents[crew], toneMapped: false }))
    const pole = new T.MeshBasicMaterial({ color: '#1b1622' })
    const pipe = new T.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0)
    const ring = new T.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0)
    const plane = new T.PlaneGeometry(1, 1)
    return { flags, maps, glows, flame, chrome, tips, pole, pipe, ring, plane }
  }, [])
  useEffect(
    () => () => {
      for (const map of art.maps) map.dispose()
      for (const list of [art.flags, art.glows, art.tips]) for (const m of list.values()) m.dispose()
      for (const m of [art.flame, art.chrome, art.pole]) m.dispose()
      for (const g of [art.pipe, art.ring, art.plane]) g.dispose()
    },
    [art],
  )
  const scratch = useMemo(() => ({ frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame, point: { x: 0, y: 0, z: 0 }, speeds: new Float32Array(64) }), [])

  useFrame(() => {
    const { frame, point, speeds } = scratch
    let used = 0
    for (const car of run.cars) {
      if (!car.active || !car.crew || used >= pool) continue
      const rig = rigs.current[used++]
      if (!rig) continue
      const look = fit(car)
      const crew = car.crew === 'raider' ? 'wall' : car.crew
      const size = carSize[car.kind]
      roadPoint(course, car.s, car.x, 0, frame, point)
      rig.visible = true
      rig.position.set(point.x, point.y, point.z)
      rig.rotation.set(0, frame.yaw - car.yaw, 0)
      const [glow, poleA, flagA, poleB, flagB, pipeA, pipeB, tipA, tipB, fireA, fireB] = rig.children as T.Mesh[]
      const down = car.role === 'down'
      // Underglow
      glow.material = art.glows.get(crew)!
      glow.scale.set(size.width + (car.kind === 'bike' ? 1.4 : 1.6), size.length + 1.4, 1)
      ;(glow.material as T.MeshBasicMaterial).opacity = down ? 0.2 : 0.55 + 0.2 * Math.sin(run.t * 6 + car.id)
      // Banners on poles at the tail, trailing and whipping
      const polesList = look.poles
      ;[
        [poleA, flagA, 0],
        [poleB, flagB, 1],
      ].forEach(([pole, flag, k]) => {
        const spot = polesList[k as number]
        const p = pole as T.Mesh
        const f = flag as T.Mesh
        p.visible = f.visible = !!spot
        if (!spot) return
        const [x, z] = spot
        p.position.set(x, look.base, z)
        p.scale.set(0.035, look.pole, 0.035)
        const fh = look.flag * 3.5
        f.material = art.flags.get(crew + (k ? '2' : '1'))!
        f.scale.set(look.flag, fh, 1)
        const sway = Math.sin(run.t * 8 + car.id + (k as number) * 1.3) * 0.22 + Math.sin(run.t * 21 + car.id) * 0.05
        // The flag hangs from the pole by its front edge and streams back and out (so it reads from behind).
        const side = x === 0 ? (car.id % 2 ? 1 : -1) : Math.sign(x)
        const a = 0.9 + sway
        const dx = side * Math.sin(a),
          dz = Math.cos(a)
        f.rotation.set(0, Math.atan2(dz, -dx), 0)
        f.position.set(x + dx * look.flag * 0.5, look.base + look.pole - fh / 2 - 0.05, z + dz * look.flag * 0.5)
      })
      // 竹槍: two chrome pipes raked up and back from the tail (stacks behind the cab on the truck)
      const speeding = car.speed > speeds[car.id % 64] + 0.03
      speeds[car.id % 64] = car.speed
      ;[
        [pipeA, tipA, fireA, 0],
        [pipeB, tipB, fireB, 1],
      ].forEach(([pipe, tip, fire, k]) => {
        const [x, y, z] = look.pipes[k as number]
        const p = pipe as T.Mesh
        const r = car.kind === 'bike' ? 0.035 : car.kind === 'truck' ? 0.09 : 0.05
        const tilt = look.stacks ? 0 : Math.PI / 2 - look.rake
        p.material = art.chrome
        p.position.set(x, y, z)
        p.rotation.set(tilt, 0, 0)
        p.scale.set(r, look.pipe, r)
        const ex = Math.sin(tilt) * look.pipe,
          ey = Math.cos(tilt) * look.pipe
        const t2 = tip as T.Mesh
        t2.material = art.tips.get(crew)!
        t2.position.set(x, y + ey - 0.06 * Math.cos(tilt), z + ex - 0.06 * Math.sin(tilt))
        t2.rotation.set(tilt, 0, 0)
        t2.scale.set(r * 1.5, 0.14, r * 1.5)
        const fl = fire as T.Mesh
        const burning = !down && (speeding || car.job === -2 || Math.random() < 0.06)
        fl.visible = burning
        if (burning) {
          const s = (car.kind === 'truck' ? 1.1 : 0.55) * (0.6 + Math.random() * 0.7)
          fl.position.set(x, y + ey + 0.1, z + ex + 0.1)
          fl.scale.set(s, s, s)
          fl.rotation.set(0, -(frame.yaw - car.yaw), 0)
        }
      })
    }
    for (let i = used; i < pool; i++) {
      const rig = rigs.current[i]
      if (rig) rig.visible = false
    }
  })

  const firstFlag = art.flags.get('wall1')!
  return (
    <group>
      {Array.from({ length: pool }, (_, i) => (
        <group
          key={i}
          visible={false}
          ref={(group) => {
            rigs.current[i] = group
          }}
        >
          <mesh geometry={art.plane} rotation-x={-Math.PI / 2} position-y={0.06} renderOrder={2} material={art.glows.get('wall')} />
          <mesh geometry={art.pipe} material={art.pole} />
          <mesh geometry={art.plane} material={firstFlag} />
          <mesh geometry={art.pipe} material={art.pole} />
          <mesh geometry={art.plane} material={firstFlag} />
          <mesh geometry={art.pipe} material={art.chrome} />
          <mesh geometry={art.pipe} material={art.chrome} />
          <mesh geometry={art.ring} material={art.tips.get('wall')} />
          <mesh geometry={art.ring} material={art.tips.get('wall')} />
          <mesh geometry={art.plane} material={art.flame} renderOrder={5} visible={false} />
          <mesh geometry={art.plane} material={art.flame} renderOrder={5} visible={false} />
        </group>
      ))}
    </group>
  )
}
