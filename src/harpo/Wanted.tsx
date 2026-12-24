import { useMemo, useEffect } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { shopCenter } from '../layout'
import { plate, surface, text } from '../stream/art'

/** Visitor-specific overlays on the arcade pillar and the low wall of the underground passage. */
export function Wanted() {
  const [notice, tag] = useMemo(() => {
    const p = surface(320, 896)
    plate(p, 0, 0, 320, 896, '#f52d35')
    plate(p, 12, 12, 296, 872, '#180c12')
    text(p, 'B H   /   05', 160, 74, 34, '#ffa583', 280, true)
    text(p, 'WANTED', 160, 170, 67, '#ff4239', 272, true)
    Array.from('指名手配').forEach((s, i) => text(p, s, 160, 288 + i * 117, 100, '#fff1cf', 120, true))
    text(p, 'AX5', 160, 736, 67, '#ffbc53', 260, true)
    text(p, '鳴雷追跡記録  /  LOST', 160, 821, 26, '#fff1cf', 270, true)
    const g = surface(640, 320)
    g.setTransform(1, -0.14, -0.27, 1, 30, 60)
    text(g, 'KAZE', 328, 123, 201, '#fa3184', 600, true)
    text(g, 'KAZE', 318, 113, 201, '#70fff4', 600, true)
    text(g, '雷より速く。', 340, 245, 64, '#fffcad', 500, true)
    return [p, g].map(c => {
      const texture = new CanvasTexture(c.canvas)
      texture.colorSpace = SRGBColorSpace
      return texture
    })
  }, [])
  useEffect(() => () => { notice.dispose(); tag.dispose() }, [notice, tag])
  return <group>
    <mesh position={[5.16, 1.55, shopCenter(5) - 2.5]} rotation-y={-Math.PI / 2}>
      <planeGeometry args={[0.37, 1.04]} />
      <meshBasicMaterial map={notice} toneMapped={false} />
    </mesh>
    <mesh position={[-3.09, 0.47, 4.168]} rotation-y={Math.PI / 2}>
      <planeGeometry args={[1.17, 0.59]} />
      <meshBasicMaterial map={tag} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  </group>
}
