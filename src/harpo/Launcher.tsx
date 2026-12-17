import { useEffect, useMemo } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { Interactable, useXRift } from '@xrift/world-components'
import { CanvasTexture, SRGBColorSpace, TextureLoader } from 'three'
import type { StarMode } from '../stars'
import { Batch, side } from '../build'
import { paintPoster } from './poster'
import type { Score } from './scores'
import type { Game } from './Harpo'

const ink = '#091121',
  red = '#ff334e',
  mint = '#70ffdd'

function frame() {
  const b = new Batch()
  b.box(0, 0, -0.16, 4.18, 2.296, 0.27, ink)
  for (const s of [-1, 1]) {
    b.box(0, s * 1.089, 0, 4.12, 0.017, 0.029, s === -1 ? mint : red)
    b.box(s * 2.029, 0, -0.03, 0.143, 2.25, 0.152, '#2e3b52')
    for (let i = 0; i < 8; i++) b.box(s * 2.03, i * 0.255 - 0.895, 0.05, 0.036, 0.184, 0.013, i < 2 ? mint : red)
  }
  return b.finish()
}

/** Every game's poster art, loaded together so switching games does not suspend. Harpo may pass its own list */
const knownArt = ['harpo/night.webp', 'harpo/cannonball.webp']

type Props = {
  game: Game
  /** Poster art of all games (defaults to the known ones plus this game's) */
  arts?: string[]
  aya: number
  mode: StarMode
  scores: Score[]
  bank: number
  start: () => void
  next?: () => void
  z: number
}

export function Launcher({ game, arts, aya, mode, scores, bank, start, next, z }: Props) {
  const portrait = useThree(({ size }) => size.width / size.height < 1.08)
  const hasNext = !!next
  const { baseUrl } = useXRift()
  // A stable list: the same URLs whichever game is shown, so useLoader never suspends on a switch.
  const urls = useMemo(() => {
    const list = Array.from(new Set([...(arts ?? knownArt), game.art]))
    return [...list.map((path) => baseUrl + path), baseUrl + 'harpo/metal.png']
  }, [arts, game.art, baseUrl])
  const textures = useLoader(TextureLoader, urls)
  const art = textures[urls.indexOf(baseUrl + game.art)]
  const metal = textures[textures.length - 1]
  const map = useMemo(() => {
    const texture = new CanvasTexture(
      paintPoster(game, art.image, metal.image, scores, bank, hasNext, portrait, aya, mode),
    )
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }, [game, art, metal, scores, bank, hasNext, portrait, aya, mode])
  const housing = useMemo(frame, [])
  useEffect(() => () => map.dispose(), [map])
  useEffect(() => () => housing.dispose(), [housing])
  return (
    <group position={[5.46, 1.4, z]} rotation-y={-side}>
      <mesh geometry={housing}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <Interactable id="harpo-start" onInteract={start} interactionText={game.title + ' を開始'}>
        <mesh>
          <planeGeometry args={[3.86, 2.123]} />
          <meshBasicMaterial map={map} fog={false} toneMapped={false} />
        </mesh>
      </Interactable>
      {next && (
        <Interactable id="harpo-next" onInteract={next} interactionText="次のゲーム">
          <mesh position={[portrait ? 0.347 : 1.43, portrait ? 0.934 : 0.884, 0.018]}>
            <planeGeometry args={[0.704, 0.245]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        </Interactable>
      )}
    </group>
  )
}
