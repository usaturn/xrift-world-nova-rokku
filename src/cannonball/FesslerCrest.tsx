import { useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { SRGBColorSpace, TextureLoader } from 'three'

/** The gate standards, interceptors and their introduction share the same coat of arms. */
export function useFesslerCrest(enabled = true) {
  const { baseUrl } = useXRift()
  const [map] = useLoader(TextureLoader, enabled ? [baseUrl + 'cannonball/fessler-crest.png'] : [])
  if (map) map.colorSpace = SRGBColorSpace
  return map
}

export function FesslerCrest({ size }: { size: number }) {
  const map = useFesslerCrest()
  return (
    <mesh>
      <planeGeometry args={[size, size * map.image.height / map.image.width]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
