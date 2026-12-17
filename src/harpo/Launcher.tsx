import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { Interactable, useXRift } from '@xrift/world-components'
import { CanvasTexture, SRGBColorSpace, TextureLoader, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { starTotal, type StarMode } from '../stars'
import { Batch, side } from '../build'
import { paintPoster } from './poster'
import { guideButtons, howtoButton, layoutGuide, metre, paintGuide, posterSize, selectorLayout, type Picture, type Rect } from './howto'
import { useBlips } from './blips'
import type { Score } from './scores'
import type { Game } from './Harpo'

const ink = '#091121',
  red = '#ff334e',
  mint = '#70ffdd'

// The poster plane and its housing, in metres.
const posterW = posterSize.width * metre,
  posterH = posterSize.height * metre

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

// Development: &hotspots tints the click targets so their placement can be checked.
const showHotspots = () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('hotspots')

/** An invisible click target over a button painted on the poster */
function Hotspot(props: { id: string; rect: Rect; label: string; act: () => void }) {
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

const swipe = 0.3
// Effects drawn over the poster never take a click from it.
const ignore = () => {}

type Props = {
  games: readonly Game[]
  index: number
  choose: (index: number) => void
  /** Lit stars of the selected game's guard artist */
  guarded: number
  mode: StarMode
  scores: Score[]
  bank: number
  sound: boolean
  start: () => void
  z: number
}

export function Launcher({ games, index, choose, guarded, mode, scores, bank, sound, start, z }: Props) {
  const game = games[index]
  const portrait = useThree(({ size }) => size.width / size.height < 1.08)
  const { baseUrl } = useXRift()
  const blip = useBlips(sound)
  // Every game's art loads together, so switching games never suspends.
  const urls = useMemo(
    () => [...new Set(games.map((entry) => baseUrl + entry.art)), baseUrl + 'harpo/metal.png'],
    [games, baseUrl],
  )
  const textures = useLoader(TextureLoader, urls)
  const art = textures[urls.indexOf(baseUrl + game.art)]
  const metal = textures[textures.length - 1]
  // null: the poster with START. A number: the how-to page on show.
  const [page, setPage] = useState<number | null>(null)
  const guide = useMemo(() => layoutGuide(game.guide, portrait), [game, portrait])
  const shown = page === null ? null : Math.min(page, guide.pages.length - 1)
  const map = useMemo(() => {
    const canvas =
      shown === null
        ? paintPoster(
            game,
            art.image,
            metal.image,
            scores,
            bank,
            portrait,
            { name: game.guard.artist, count: guarded, total: starTotal(game.guard.artist) },
            mode,
            games,
            games.map((entry) => textures[urls.indexOf(baseUrl + entry.art)]?.image as Picture | undefined),
            index,
          )
        : paintGuide(game.title + '　' + game.subtitle, art.image, guide, shown)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }, [game, art, metal, scores, bank, portrait, guarded, mode, guide, shown, games, index, textures, urls, baseUrl])
  const selector = useMemo(() => selectorLayout(games.length, index, portrait), [games.length, index, portrait])
  const housing = useMemo(frame, [])
  useEffect(() => () => map.dispose(), [map])
  useEffect(() => () => housing.dispose(), [housing])

  // Switching a game or a page squeezes the poster open from its centre line and flashes it.
  const swap = useRef(-1)
  const poster = useRef<Mesh>(null)
  const flash = useRef<MeshBasicMaterial>(null)
  const cursor = useRef<Group>(null)
  const bars = useRef<(Mesh | null)[]>([])
  const glide = useRef<Rect | null>(null)
  const now = () => performance.now() / 1000
  function turn(kind: 'switch' | 'page' | 'open' | 'close') {
    swap.current = now()
    blip(kind)
  }
  function pick(next: number) {
    const target = ((next % games.length) + games.length) % games.length
    if (target === index) {
      blip('page')
      return
    }
    choose(target)
    setPage((current) => (current === null ? null : 0))
    turn('switch')
  }
  function turnPage(step: 1 | -1) {
    if (shown === null) return
    const target = shown + step
    if (target < 0) return
    if (target >= guide.pages.length) {
      setPage(null)
      turn('close')
      return
    }
    setPage(target)
    turn('page')
  }
  // Development: window.harpo.pick(i) and window.harpo.guide(page | null) drive the cabinet for screenshots.
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { harpo: { pick, guide: setPage } })
  })
  useFrame((_, delta) => {
    const k = Math.min(1, Math.max(0, (now() - swap.current) / swipe))
    const ease = 1 - (1 - k) ** 3
    if (poster.current) poster.current.scale.set(0.06 + 0.94 * ease, 0.9 + 0.1 * ease, 1)
    if (flash.current) flash.current.opacity = 0.45 * (1 - k) ** 2
    // The lit frame glides to the selected tab and breathes.
    const target = selector.tabs.find((tab) => tab.index === index)?.rect
    if (!target || !cursor.current) return
    const r = (glide.current ??= { ...target })
    const f = 1 - Math.exp(-delta * 14)
    r.x += (target.x - r.x) * f
    r.y += (target.y - r.y) * f
    r.w += (target.w - r.w) * f
    r.h += (target.h - r.h) * f
    const t = 0.012
    const cx = (r.x + r.w / 2 - posterSize.width / 2) * metre
    const cy = (posterSize.height / 2 - r.y - r.h / 2) * metre
    const w = r.w * metre + 2 * t,
      h = r.h * metre + 2 * t
    cursor.current.position.set(cx, cy, 0.012)
    const [top, bottom, left, right] = bars.current
    top?.position.set(0, h / 2 - t / 2, 0)
    top?.scale.set(w, t, 1)
    bottom?.position.set(0, -h / 2 + t / 2, 0)
    bottom?.scale.set(w, t, 1)
    left?.position.set(-w / 2 + t / 2, 0, 0)
    left?.scale.set(t, h, 1)
    right?.position.set(w / 2 - t / 2, 0, 0)
    right?.scale.set(t, h, 1)
    const pulse = 0.65 + 0.35 * Math.sin(now() * 5)
    for (const bar of bars.current) (bar?.material as MeshBasicMaterial | undefined)?.color.setRGB(pulse, 1, 0.3 + 0.6 * pulse)
  })

  const buttons = guideButtons(portrait)
  return (
    <group position={[5.46, 1.4, z]} rotation-y={-side}>
      <mesh geometry={housing}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      {shown === null ? (
        <Interactable id="harpo-start" onInteract={start} interactionText={game.title + ' を開始'}>
          <mesh ref={poster}>
            <planeGeometry args={[posterW, posterH]} />
            <meshBasicMaterial map={map} fog={false} toneMapped={false} />
          </mesh>
        </Interactable>
      ) : (
        <Interactable
          id="harpo-guide-page"
          onInteract={() => turnPage(1)}
          interactionText={shown < guide.pages.length - 1 ? '次のページ' : '遊び方を閉じる'}
        >
          <mesh ref={poster}>
            <planeGeometry args={[posterW, posterH]} />
            <meshBasicMaterial map={map} fog={false} toneMapped={false} />
          </mesh>
        </Interactable>
      )}
      <mesh position-z={0.004} raycast={ignore}>
        <planeGeometry args={[posterW, posterH]} />
        <meshBasicMaterial ref={flash} color="#bff9ff" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      {shown === null ? (
        <Hotspot
          id="harpo-howto"
          rect={howtoButton(portrait)}
          label={game.title + ' の遊び方'}
          act={() => {
            setPage(0)
            turn('open')
          }}
        />
      ) : (
        <group>
          <Hotspot
            id="harpo-guide-close"
            rect={buttons.close}
              label="遊び方を閉じる"
            act={() => {
              setPage(null)
              turn('close')
            }}
          />
          {shown > 0 && (
            <Hotspot id="harpo-guide-prev" rect={buttons.prev} label="前のページ" act={() => turnPage(-1)} />
          )}
          <Hotspot
            id="harpo-guide-next"
            rect={buttons.next}
              label={shown < guide.pages.length - 1 ? '次のページ' : '遊び方を閉じる'}
            act={() => turnPage(1)}
          />
        </group>
      )}
      <group ref={cursor} visible={shown === null}>
        {[0, 1, 2, 3].map((i) => (
          <mesh
            key={i}
            raycast={ignore}
            ref={(mesh) => {
              bars.current[i] = mesh
            }}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial color={mint} fog={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {shown === null && games.length > 1 && (
        <group>
          <Hotspot id="harpo-prev-game" rect={selector.prev} label="前のゲーム" act={() => pick(index - 1)} />
          <Hotspot id="harpo-next-game" rect={selector.next} label="次のゲーム" act={() => pick(index + 1)} />
          {selector.tabs.map(({ index: i, rect }) => (
            <Hotspot
              key={games[i].id}
              id={'harpo-game-' + games[i].id}
              rect={rect}
              label={i === index ? games[i].title + '（選択中）' : games[i].title + ' に切り替え'}
              act={() => pick(i)}
            />
          ))}
        </group>
      )}
    </group>
  )
}
