import { useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { useMemo } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { riversideBags, riversideCabinet, shelves } from './layout'

type Placement = [x: number, y: number, z: number, angle: number, scale: number]
const east = Math.PI / 2
const [bagX, , bagZ] = riversideBags
const placements: Record<string, Placement[]> = {
  carton: [
    [3.73, 0, 5.94, -0.11, 1.06],
    [4.34, 0, 5.99, 1.3, 1.13],
    [-4.87, 0, 11.56, 1.37, 1.15],
    [-4.86, 0.586, 11.55, 1.62, 0.92],
  ],
  boxes: [
    [3.76, 0.54, 5.94, 0.08, 0.99],
    [4.84, 0, 6.31, 0.54, 1.02],
    [4.99, 0, -10.81, 2.31, 1.06],
  ],
  bag: [
    [bagX - 0.08, 0, bagZ - 0.08, 1.05, 1.16],
    [bagX + 0.28, 0, bagZ + 0.12, -0.2, 0.81],
    [4.8, 0, -13.21, 0.52, 1.17],
  ],
  cabinet: [
    [riversideCabinet[0], 0, riversideCabinet[2], -east, 1.04],
    [-5.11, 0, 12.5, east, 1.04],
    [5.11, 0, -5.747, -east, 1.04],
  ],
  cooler: shelves.map(([s, i]): Placement => [s * 5.65, 4.54, 8.88 - 6 * i, -s * east, 1.23]),
  fern: [
    [-3.7, -0.49, 40.8, 0.46, 4.4],
    [2.45, -0.42, 40.5, 2.6, 4.9],
    [10.2, -0.48, 40.9, 1.9, 5.7],
  ],
}

export function StreetProps() {
  const { baseUrl } = useXRift()
  const files = Object.keys(placements)
  const models = useLoader(
    GLTFLoader,
    files.map((key) => baseUrl + 'valley/' + key + '.glb'),
  )
  // Static clones share the geometry and texture buffers, including in the reflection pass.
  const street = useMemo(() => {
    const group = new T.Group()
    for (const [i, name] of Object.keys(placements).entries()) {
      for (const [x, y, z, yaw, size] of placements[name]) {
        const item = models[i].scene.clone()
        item.position.set(x, y, z)
        item.rotation.y = yaw
        item.scale.setScalar(size)
        group.add(item)
      }
    }
    return group
  }, [models])
  return (
    <>
      <primitive object={street} />
      <pointLight position={[3.1, 2.1, 6.23]} intensity={9} distance={4} color="#ff955b" />
      <pointLight position={[-3.5, 1.84, 10.3]} intensity={7} distance={4} color="#67e2ff" />
    </>
  )
}
