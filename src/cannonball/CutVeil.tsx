// The veil of a cut (added by kaze): a black sphere around the driver's eyes that hides the world while the run
// skips the road between two stretches. PC, phones and VR alike. Mounted in the car group (not the body, so a crash's
// shake does not move it). It ignores the depth buffer, so everything drawn before it is covered however close to
// the eyes (cars alongside, the median, the road past the door sill). The cockpit is drawn after it (cabinOrder) and
// stays in sight; the HUD (1200) and the VR boards (1190, 1200) come on top.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, type Mesh, type MeshBasicMaterial } from 'three'
import { cockpit, cutVeil, type RunView } from './types'

/** The veil's place among the transparent things, and the cockpit's after it (every cockpit material is transparent) */
export const veilOrder = 1150
export const cabinOrder = 1160
/** Radius (m) around the eyes: clear of the cockpit, inside anything outside the car */
const radius = 2.8

export function CutVeil({ view }: { view: RunView }) {
  const mesh = useRef<Mesh>(null)
  useFrame(() => {
    const veil = mesh.current
    if (!veil) return
    const dark = view.cut ? cutVeil(view.cut) : 0
    veil.visible = dark > 0
    if (!veil.visible) return
    // core may replace cockpit.eye with the measured head position once seated.
    veil.position.set(cockpit.eye[0], cockpit.eye[1], cockpit.eye[2])
    ;(veil.material as MeshBasicMaterial).opacity = dark
  })
  return (
    <mesh ref={mesh} visible={false} renderOrder={veilOrder} frustumCulled={false} raycast={() => {}}>
      <sphereGeometry args={[radius, 24, 16]} />
      <meshBasicMaterial color="#000000" side={BackSide} transparent opacity={0} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  )
}
