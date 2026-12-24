import { useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { SRGBColorSpace, TextureLoader } from 'three'

/** The gate standards and both interceptors share the same transparent coat of arms. */
export function FesslerCrest({ size }: { size: number }) {
  const { baseUrl } = useXRift()
  const map = useLoader(TextureLoader, baseUrl + 'cannonball/fessler-crest.png')
  map.colorSpace = SRGBColorSpace
  return (
    <mesh>
      <planeGeometry args={[size, size * map.image.height / map.image.width]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
