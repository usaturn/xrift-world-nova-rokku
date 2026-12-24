// The two interceptors fly above traffic. All effects live in course space, so they follow
// the bends and are occluded by the cockpit and other vehicles in either eye.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import { FesslerCrest } from './FesslerCrest'
import { glowTexture, useModel } from './models'
import type { Run } from './run'
import { guardOffset, guardRadius, roadPoint } from './types'

const pink = 0xff208e, gold = 0xffc447, ice = 0x45ffef, white = 0xfff3d4
const sides = [-1, 1]
const additive = { blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false } as const

export function BorderGuard({ run }: { run: Run }) {
  const body = useModel('fessler-guard')
  const patrol = useRef<T.Group>(null)
  const pair = useRef<T.Group>(null)
  const streaks = useRef<T.InstancedMesh>(null)
  const lights = useRef<T.InstancedMesh>(null)
  const scratch = useMemo(() => ({
    frame: { x: 0, y: 0, z: 0, yaw: 0 },
    a: new T.Vector3(), b: new T.Vector3(), muzzle: new T.Vector3(), aim: new T.Vector3(),
    up: new T.Vector3(0, 1, 0), direction: new T.Vector3(), center: new T.Vector3(), scale: new T.Vector3(),
    matrix: new T.Matrix4(), rotation: new T.Quaternion(), facing: new T.Quaternion(), color: new T.Color(),
  }), [])
  useFrame(({ camera }) => {
    const units = pair.current, lines = streaks.current, halos = lights.current
    if (!patrol.current || !units || !lines || !halos) return
    const { guard, s } = run.view
    patrol.current.visible = !!guard
    if (!guard) return
    const { charge, pulse, target } = guard
    const { frame, a, b, muzzle, aim, up, direction, center, scale, matrix, rotation, facing, color } = scratch
    const t = run.t
    camera.getWorldQuaternion(facing)
    lines.count = halos.count = 0
    // One draw call for all the light bars, targeting marks, beam and sparks; one for their soft halos.
    const line = (from: T.Vector3, to: T.Vector3, radius: number, tint: number, strength = 1) => {
      direction.subVectors(to, from)
      scale.set(radius, direction.length(), radius)
      rotation.setFromUnitVectors(up, direction.normalize())
      center.lerpVectors(from, to, 0.5)
      lines.setMatrixAt(lines.count, matrix.compose(center, rotation, scale))
      lines.setColorAt(lines.count++, color.setHex(tint).multiplyScalar(strength))
    }
    const glow = (point: T.Vector3, size: number, tint: number) => {
      halos.setMatrixAt(halos.count, matrix.compose(point, facing, scale.setScalar(size)))
      halos.setColorAt(halos.count++, color.setHex(tint))
    }
    for (const side of sides) {
      const car = units.children[side < 0 ? 0 : 1]
      const distance = side < 0 ? guard.left : guard.right
      roadPoint(run.course, distance, side * guardOffset, 3.9 + 0.08 * Math.sin(3 * t + side), frame, car.position)
      car.rotation.set(0, frame.yaw + side * 0.08, side * 0.045, 'YXZ')
      car.updateMatrix()
      for (const wing of sides) {
        const bright = Math.sin(12 * t + side) * wing > 0
        a.set(wing * 0.6, 0.82, 2.46).applyMatrix4(car.matrix)
        glow(a, bright ? 1.6 : 0.55, wing < 0 ? pink : gold)
        // The lift jets sweep back under the hull.
        a.set(wing * 0.62, 0, 1.03).applyMatrix4(car.matrix)
        b.set(wing * 0.76, -0.62, 3.5 + 0.28 * Math.sin(t * 20 + wing)).applyMatrix4(car.matrix)
        line(a, b, 0.05, pink)
        line(a, b, 0.16, pink, 0.13)
        glow(a, 1.35, pink)
      }
      if (side === guard.side) muzzle.set(0, 0.18, 2.46).applyMatrix4(car.matrix)
    }

    if (charge > 0) {
      // Draw both edges of the locked strip on the actual road. Only point to reachable escape lanes.
      for (const side of sides) {
        const x = target + side * guardRadius
        roadPoint(run.course, s + 3, x, 0.1, frame, a)
        for (let d = 7; d <= 27; d += 4) {
          roadPoint(run.course, s + d, x, 0.1, frame, b)
          line(a, b, 0.06, pink)
          line(a, b, 0.19, pink, 0.14)
          a.copy(b)
        }
        if (Math.abs(x) >= run.course.edge) continue
        for (let i = 0; i < 2; i++) {
          const tip = x + side * (0.6 + i * 0.59 + 0.22 * Math.sin(t * 9))
          roadPoint(run.course, s + 11, tip, 1.05, frame, a)
          for (const end of sides) {
            roadPoint(run.course, s + 11, tip - side * 0.4, 1.05 + end * 0.4, frame, b)
            line(a, b, 0.065, gold)
          }
        }
      }
      roadPoint(run.course, s + 14 - 5 * charge, target, 0.35, frame, aim)
      line(muzzle, aim, 0.012 + 0.02 * charge, pink)
      glow(muzzle, 0.75 + 3 * charge, pink)
      glow(aim, 1.1 + charge, gold)
    } else if (pulse > 0) {
      // The beam sweeps back towards the hood, then breaks into an expanding ring and a fan of sparks.
      const age = 1 - pulse
      const tint = guard.hit ? pink : ice
      roadPoint(run.course, s + 9 - 3 * age, target, 0.35, frame, aim)
      if (pulse > 0.45) {
        const power = (pulse - 0.45) / 0.55
        line(muzzle, aim, 0.12 * power, white)
        line(muzzle, aim, 0.26 * power, pink)
        line(muzzle, aim, 0.5 * power, pink, 0.23)
        glow(muzzle, 4 * power, gold)
      }
      glow(aim, 5 * pulse, tint)
      const radius = 0.4 + 5 * age
      a.set(aim.x + radius, aim.y, aim.z)
      for (let i = 1; i <= 32; i++) {
        const theta = i * Math.PI / 16
        b.set(aim.x + Math.cos(theta) * radius, aim.y, aim.z + Math.sin(theta) * radius)
        line(a, b, 0.12 * pulse, tint)
        a.copy(b)
      }
      for (let i = 0; i < 32; i++) {
        const angle = i * 2.4
        const lift = 1 + (i * 17 % 31) * 0.19
        const speed = 2 + (i * 7 % 13) * 0.27
        const vx = Math.cos(angle) * speed, vz = Math.sin(angle) * speed
        const tip = age + 0.17 * pulse
        a.set(aim.x + vx * age, aim.y + age * (lift - 4 * age), aim.z + vz * age)
        b.set(aim.x + vx * tip, aim.y + tip * (lift - 4 * tip), aim.z + vz * tip)
        line(a, b, 0.04 * pulse, i % 3 ? gold : tint)
      }
    }
    for (const mesh of [lines, halos]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <group ref={patrol} visible={false}>
      <group ref={pair}>
        {sides.map(side => (
          <group key={side}>
            <mesh geometry={body.geometry} material={body.material} dispose={null} />
            <group position={[0, 1.45, 2.5]} rotation-x={0.16}>
              <FesslerCrest size={1.2} />
            </group>
          </group>
        ))}
      </group>
      <instancedMesh ref={streaks} args={[undefined, undefined, 80]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 6, 1, true]} />
        <meshBasicMaterial {...additive} />
      </instancedMesh>
      <instancedMesh ref={lights} args={[undefined, undefined, 10]} frustumCulled={false}>
        <planeGeometry />
        <meshBasicMaterial {...additive} map={glowTexture()} />
      </instancedMesh>
    </group>
  )
}
