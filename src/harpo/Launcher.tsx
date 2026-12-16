import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Interactable } from '@xrift/world-components'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { Batch, side } from '../build'
import { surface, text } from '../stream/art'
import { coins } from './wallet'
import type { Game } from './Harpo'

const paper = '#fff4cf',
  ink = '#091121',
  red = '#ff334e',
  mint = '#70ffdd'

function poster(game: Game, bank: number, next: boolean, portrait: boolean) {
  const c = surface(1600, 880)
  c.fillStyle = ink
  c.fillRect(0, 0, 1600, 880)
  c.fillStyle = '#172945'
  for (let x = -400; x < 1800; x += 63) {
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x - 470, 880)
    c.lineTo(x - 468, 880)
    c.lineTo(x + 2, 0)
    c.fill()
  }
  c.save()
  c.translate(portrait ? 800 : 1165, portrait ? 268 : 372)
  if (portrait) c.scale(0.62, 0.62)
  game.art(c)
  c.restore()
  c.fillStyle = ink
  c.fillRect(0, portrait ? 445 : 648, 1600, 435)
  const brand = 'H A R P O   /   D R I V E'
  if (portrait) {
    text(c, brand, 800, 50, 36, mint, 510, true)
    text(c, game.subtitle, 800, 476, 44, red, 524, true)
  } else {
    text(c, brand, 69, 68, 42, mint)
    c.fillStyle = red
    for (let i = 0; i < 6; i++) c.fillRect(636 + i * 30, 51, 18, 32)
    text(c, game.subtitle, 74, 582, 70, paper, 435)
  }
  c.save()
  c.transform(1, -0.045, -0.17, 1, portrait ? 534 : 133, portrait ? 521 : 165)
  c.textBaseline = 'top'
  c.textAlign = 'left'
  c.font = '1000 ' + (portrait ? 91 : 218) + 'px Impact, "Arial Black", sans-serif'
  const lines = portrait ? [game.title] : game.title.split(/ (.*)/, 2)
  lines.forEach((line, i) => {
    const max = portrait ? 561 : 746
    c.fillStyle = red
    c.fillText(line, 8, i * 184 + 8, max)
    c.fillStyle = paper
    c.fillText(line, 0, i * 184, max)
  })
  c.restore()
  const width = portrait ? 578 : 1476
  c.fillStyle = mint
  c.fillRect(800 - width / 2, 669, width, 96)
  text(c, '▶   S T A R T', 800, 718, 62, ink, width, true)
  text(c, game.instructions, 800, 816, 38, paper, width, true)
  if (bank) {
    const { copper, silver, gold, platinum } = coins(bank)
    c.fillStyle = ink
    if (!portrait) c.fillRect(673, 536, 865, 112)
    text(
      c,
      'C ' + copper + '    S ' + silver + '    G ' + gold + '    P ' + platinum,
      portrait ? 800 : 1105,
      portrait ? 629 : 590,
      portrait ? 39 : 55,
      mint,
      portrait ? 550 : 806,
      true,
    )
  }
  if (next) {
    const x = portrait ? 800 : 1394
    const y = portrait ? 136 : 73
    c.fillStyle = mint
    c.fillRect(x - 144, y - 47, 288, 94)
    text(c, '次のゲーム ▶', x, y, 38, ink, 253, true)
  }
  c.fillStyle = '#0708281e'
  for (let y = 0; y < 880; y += 6) c.fillRect(0, y, 1600, 2)
  const map = new CanvasTexture(c.canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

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

type Props = { game: Game; bank: number; start: () => void; next?: () => void; z: number }

export function Launcher({ game, bank, start, next, z }: Props) {
  const portrait = useThree(({ size }) => size.width / size.height < 1)
  const hasNext = !!next
  const map = useMemo(() => poster(game, bank, hasNext, portrait), [game, bank, hasNext, portrait])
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
          <mesh position={[portrait ? 0 : 1.43, portrait ? 0.734 : 0.884, 0.018]}>
            <planeGeometry args={[0.704, 0.245]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        </Interactable>
      )}
    </group>
  )
}
