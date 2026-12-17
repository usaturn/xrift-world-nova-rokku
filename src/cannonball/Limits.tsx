// The street gang LIMITS on the road (added by limits): what the Meshy models do not carry. A toxic
// yellow-green underglow on the road under each member, the LIMITS plates on the tail and flanks, and a flag
// on a pole that whips in the wind (gold for the head). Mounted by Hazards inside the course group.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { course } from './course'
import { acid, gild, paintFlag, paintPlate } from './limitsArt'
import { gangLooks, gangModel, glowTexture } from './models'
import type { Run } from './run'
import { roadPoint, type RoadFrame } from './types'

const pool = 6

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

export function LimitsGang({ run }: { run: Run }) {
  const rigs = useRef<(T.Group | null)[]>([])
  const art = useMemo(() => {
    const plate = [false, true].map((head) => canvasTexture(512, 128, (c) => paintPlate(c, head)))
    const flag = [false, true].map((head) => canvasTexture(256, 160, (c) => paintFlag(c, head)))
    const plateMaterials = plate.map((map) => new T.MeshBasicMaterial({ map, side: T.DoubleSide, toneMapped: false }))
    const flagMaterials = flag.map((map) => new T.MeshBasicMaterial({ map, side: T.DoubleSide, toneMapped: false }))
    const glowMaterials = [acid, gild].map(
      (color) =>
        new T.MeshBasicMaterial({
          map: glowTexture(),
          color,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          toneMapped: false,
          opacity: 0.7,
        }),
    )
    return { plate, flag, plateMaterials, flagMaterials, glowMaterials }
  }, [])
  useEffect(
    () => () => {
      for (const list of [art.plate, art.flag]) for (const map of list) map.dispose()
      for (const list of [art.plateMaterials, art.flagMaterials, art.glowMaterials]) for (const m of list) m.dispose()
    },
    [art],
  )
  const scratch = useMemo(() => ({ frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame, point: { x: 0, y: 0, z: 0 } }), [])

  useFrame(() => {
    const { frame, point } = scratch
    let used = 0
    for (const car of run.cars) {
      if (!car.active || !car.gang || used >= pool) continue
      const rig = rigs.current[used++]
      if (!rig) continue
      const model = gangModel(car)
      const look = gangLooks[model]
      const head = car.gang === 'head' ? 1 : 0
      const bike = model === 'limits-bike'
      roadPoint(course, car.s, car.x, 0, frame, point)
      rig.visible = true
      rig.position.set(point.x, point.y, point.z)
      rig.rotation.set(0, frame.yaw - car.yaw, 0)
      const [glow, rear, left, right, pole, pivot] = rig.children as [T.Mesh, T.Mesh, T.Mesh, T.Mesh, T.Mesh, T.Group]
      const pulse = 0.75 + 0.25 * Math.sin(run.t * 7 + car.id)
      glow.material = art.glowMaterials[head]
      glow.scale.set((look.half * 2 + 1.6) * (bike ? 1.4 : 1), look.length + 1.4, 1)
      ;(glow.material as T.MeshBasicMaterial).opacity = car.role === 'down' ? 0.25 : 0.75 * pulse
      rear.material = art.plateMaterials[head]
      rear.position.set(0, look.plate[0], look.plate[1] + 0.03)
      rear.scale.set(bike ? 0.6 : 1.6, bike ? 0.15 : 0.4, 1)
      for (const [side, plate] of [
        [-1, left],
        [1, right],
      ] as const) {
        plate.visible = !bike
        plate.material = art.plateMaterials[head]
        plate.position.set(side * (look.half + 0.08), 0.72, 0.1)
        plate.rotation.set(0, (side * Math.PI) / 2, 0)
        plate.scale.set(1.9, 0.48, 1)
      }
      // Flag pole at the left rear corner, the flag trailing and whipping.
      const top = look.height + (bike ? 0.5 : 0.35)
      pole.position.set(-(look.half * 0.75), top / 2, look.length / 2 - 0.5)
      pole.scale.set(1, top, 1)
      pivot.position.set(-(look.half * 0.75), top - 0.25, look.length / 2 - 0.5)
      pivot.rotation.set(0, Math.sin(run.t * 9 + car.id) * 0.25 + Math.sin(run.t * 23 + car.id) * 0.06, 0)
      const flag = pivot.children[0] as T.Mesh
      flag.material = art.flagMaterials[head]
    }
    for (let i = used; i < pool; i++) {
      const rig = rigs.current[i]
      if (rig) rig.visible = false
    }
  })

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
          <mesh rotation-x={-Math.PI / 2} position-y={0.06} renderOrder={2} material={art.glowMaterials[0]}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh material={art.plateMaterials[0]}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh material={art.plateMaterials[0]}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh material={art.plateMaterials[0]}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.05, 1, 0.05]} />
            <meshBasicMaterial color="#20241a" />
          </mesh>
          <group>
            <mesh position={[0, 0, 0.5]} rotation-y={Math.PI / 2} material={art.flagMaterials[0]}>
              <planeGeometry args={[1, 0.62]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}
