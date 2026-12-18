// Rows of lamps for the storefront: the cabinet's pillar LEDs and the marquee's bulbs.
// One InstancedMesh, recoloured every frame by `color(i, t, out)`; an optional additive halo per lamp.
// Unlit and with no light sources, so adding them never recompiles the scene's lit materials.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BoxGeometry, Color, InstancedMesh, Object3D, PlaneGeometry, SphereGeometry } from 'three'
import { glowTexture } from '../cannonball/models'

export type Lamp = readonly [x: number, y: number, z: number]

const ignore = () => {}
const dummy = new Object3D()

type Props = {
  points: readonly Lamp[]
  /** Write lamp i's colour at time t (seconds) into `out`. Black is off */
  color: (i: number, t: number, out: Color) => void
  /** Box [w, h, d] (m), or a sphere's radius */
  size: readonly [number, number, number] | number
  /** Width of the additive glow card around each lamp (m); omit for none */
  halo?: number
}

export function Bulbs({ points, color, size, halo }: Props) {
  const lamps = useRef<InstancedMesh>(null)
  const glows = useRef<InstancedMesh>(null)
  const geometry = useMemo(
    () => (typeof size === 'number' ? new SphereGeometry(size, 10, 8) : new BoxGeometry(size[0], size[1], size[2])),
    [size],
  )
  const card = useMemo(() => new PlaneGeometry(1, 1), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => card.dispose(), [card])
  useLayoutEffect(() => {
    points.forEach(([x, y, z], i) => {
      dummy.position.set(x, y, z)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      lamps.current?.setMatrixAt(i, dummy.matrix)
      if (halo) {
        dummy.position.z += 0.012
        dummy.scale.setScalar(halo)
        dummy.updateMatrix()
        glows.current?.setMatrixAt(i, dummy.matrix)
      }
    })
    if (lamps.current) lamps.current.instanceMatrix.needsUpdate = true
    if (glows.current) glows.current.instanceMatrix.needsUpdate = true
  }, [points, halo])
  const tint = useMemo(() => new Color(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const mesh = lamps.current
    if (!mesh) return
    for (let i = 0; i < points.length; i++) {
      color(i, t, tint)
      mesh.setColorAt(i, tint)
      glows.current?.setColorAt(i, tint.multiplyScalar(0.55))
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    if (glows.current?.instanceColor) glows.current.instanceColor.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh ref={lamps} args={[geometry, undefined, points.length]} raycast={ignore} frustumCulled={false}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
      {halo ? (
        <instancedMesh ref={glows} args={[card, undefined, points.length]} raycast={ignore} frustumCulled={false}>
          <meshBasicMaterial
            map={glowTexture()}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            toneMapped={false}
            fog={false}
          />
        </instancedMesh>
      ) : null}
    </group>
  )
}
