import { Interactable } from '@xrift/world-components'
import { metre, posterSize, type Rect } from './howto'

// Development: &hotspots tints the click targets so their placement can be checked.
const showHotspots = () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('hotspots')

/** An invisible click target over a button painted on the poster */
export function Hotspot(props: { id: string; rect: Rect; label: string; act: () => void }) {
  const { id, rect, label, act } = props
  const x = (rect.x + rect.w / 2 - posterSize.width / 2) * metre
  const y = (posterSize.height / 2 - rect.y - rect.h / 2) * metre
  const visible = showHotspots()
  return (
    <Interactable id={id} onInteract={act} interactionText={label}>
      <mesh position={[x, y, 0.018]}>
        <planeGeometry args={[rect.w * metre, rect.h * metre]} />
        {visible ? (
          <meshBasicMaterial color="#ff00ff" transparent opacity={0.35} depthWrite={false} />
        ) : (
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        )}
      </mesh>
    </Interactable>
  )
}
