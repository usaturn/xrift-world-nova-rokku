import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { Interactable, LAYERS, useXRift } from '@xrift/world-components'
import { CanvasTexture, Color, Euler, Raycaster, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Group, type Mesh, type MeshBasicMaterial, type Object3D } from 'three'
import type { StarMode } from '../stars'
import { Batch, side } from '../build'
import { course } from '../cannonball/course'
import { styles } from '../cannonball/records'
import type { PreviewStyle } from '../cannonball/run'
import { paintRouteCard } from '../cannonball/routeCard'
import { paintPoster } from './poster'
import {
  guideButtons,
  layoutGuide,
  menuPages,
  menuTitles,
  metre,
  paintGuide,
  posterSize,
  posterLayout,
  selectorLayout,
  type MenuPage,
  type Picture,
  type Rect,
} from './howto'
import { useBlips } from './blips'
import { logoShader, logoUniforms, posterShader, posterUniforms, themePoster, type LogoUniforms, type PosterUniforms } from './posterFx'
import { Bulbs, type Lamp } from './Bulbs'
import { Hotspot } from './Hotspot'
import { TimeBoard } from './TimeBoard'
import type { Career } from '../cannonball/useCareer'
import { Stage } from './Stage'
import { clockNow, swapClock, type Theme } from './theme'
import type { Score } from './scores'
import type { Game } from './Harpo'

const previewNames = { ...styles, chorus: '海底トンネル', hound: 'ブラックハウンド' }
const ink = '#120610'

// The poster plane and its housing, in metres.
const posterW = posterSize.width * metre,
  posterH = posterSize.height * metre

function frame(theme: Theme) {
  const b = new Batch()
  b.box(0, 0, -0.16, 4.18, 2.296, 0.27, ink)
  for (const s of [-1, 1]) {
    b.box(0, s * 1.089, 0, 4.12, 0.017, 0.029, s === -1 ? theme.accent2 : theme.accent)
    b.box(s * 2.029, 0, -0.03, 0.143, 2.25, 0.152, '#2e2236')
  }
  return b.finish()
}

// Ten LEDs down each pillar, bottom to top.
const pillar: Lamp[] = []
for (const s of [-1, 1]) for (let i = 0; i < 10; i++) pillar.push([s * 2.03, i * 0.2 - 0.9, 0.05])
const ledSize = [0.036, 0.15, 0.013] as const

const black = new Color(0, 0, 0)
function ledColors(theme: Theme) {
  const a = new Color(theme.accent),
    b = new Color(theme.accent2),
    red = new Color('#ff2436').multiplyScalar(0.35),
    green = new Color('#3dff8f')
  return (i: number, t: number, out: Color) => {
    const k = i % 10
    const since = clockNow() - swapClock.at
    if (since < 0.6) {
      out.copy(Math.floor(since * 16) % 2 ? a : black)
      return
    }
    if (theme.leds === 'chase') {
      // Magenta and cyan pairs climbing the pillars, six steps a second.
      const step = (((k - Math.floor(t * 6)) % 4) + 4) % 4
      out.copy(step === 0 ? a : step === 2 ? b : black)
      if (step % 2) out.copy(step === 1 ? a : b).multiplyScalar(0.12)
      return
    }
    // Emergency: the bottom two breathe green; the rest glow dim red and drop out at random.
    if (k < 2) {
      out.copy(green).multiplyScalar(0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * Math.PI * 1.4)))
      return
    }
    const failing = Math.sin(i * 12.9898 + Math.floor(t * 7) * 78.233) * 43758.5453
    out.copy(failing - Math.floor(failing) > 0.86 ? black : red)
  }
}

/** The logo's plane: the box from howto.ts, fitted to the image's proportions (contain) */
function logoPlane(box: Rect, aspect: number) {
  const fit = box.w / box.h > aspect ? { w: box.h * aspect, h: box.h } : { w: box.w, h: box.w / aspect }
  const position: [number, number, number] = [
    (box.x + box.w / 2 - posterSize.width / 2) * metre,
    (posterSize.height / 2 - box.y - box.h / 2) * metre,
    0.008,
  ]
  const size: [number, number] = [fit.w * metre, fit.h * metre]
  return { position, size }
}

const swipe = 0.3
// Effects drawn over the poster never take a click from it.
const ignore = () => {}

type Props = {
  career: Career
  notice?: string
  games: readonly Game[]
  index: number
  choose: (index: number) => void
  mode: StarMode
  previewStyle?: PreviewStyle
  scores: Score[]
  bank: number
  sound: boolean
  start: () => void
  z: number
}

export function Launcher({ career, notice, games, index, choose, mode, previewStyle, scores, bank, sound, start, z }: Props) {
  const previewLabel = previewStyle && 'デバッグ　' + previewNames[previewStyle] + '（記録なし）'
  const game = games[index]
  const theme = game.theme
  const portrait = useThree(({ size }) => size.width / size.height < 1.08)
  const { baseUrl } = useXRift()
  const blip = useBlips(sound)
  // Every game's art and logo loads together, so switching games never suspends.
  const urls = useMemo(
    () => [
      ...new Set(games.flatMap((entry) => [baseUrl + entry.art, baseUrl + entry.logo])),
      baseUrl + 'harpo/marquee.webp',
    ],
    [games, baseUrl],
  )
  const textures = useLoader(TextureLoader, urls)
  const art = textures[urls.indexOf(baseUrl + game.art)]
  const logo = textures[urls.indexOf(baseUrl + game.logo)]
  const shopName = textures[textures.length - 1]
  useMemo(() => {
    for (const texture of textures) texture.colorSpace = SRGBColorSpace
  }, [textures])
  const { setup, profile, read } = career
  const kaze = game.id === 'cannonball'
  const showMenu = kaze && profile.played
  const layout = useMemo(() => posterLayout(portrait, showMenu), [portrait, showMenu])
  const [menu, setMenu] = useState<MenuPage | null>(null)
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
            shopName.image as Picture | undefined,
            scores,
            bank,
            portrait,
            layout,
            mode,
            games,
            games.map((entry) => textures[urls.indexOf(baseUrl + entry.art)]?.image as Picture | undefined),
            index,
            setup,
            profile,
            previewLabel ?? notice,
            career.unread,
          )
        : paintGuide(game.title + '　' + game.subtitle, art.image, guide, shown, game.theme, {
            route: (c, box) => paintRouteCard(c, box, course, undefined, 0, portrait ? 22 : 20),
          })
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }, [game, art, shopName, scores, bank, portrait, layout, mode, guide, shown, games, index, textures, urls, baseUrl, setup, profile, previewLabel, notice, career.unread])
  const selector = useMemo(() => selectorLayout(games.length, index, portrait), [games.length, index, portrait])
  const housing = useMemo(() => frame(theme), [theme])
  const leds = useMemo(() => ledColors(theme), [theme])
  useEffect(() => () => map.dispose(), [map])
  useEffect(() => () => housing.dispose(), [housing])

  // The poster's and the logo's shaders. The canvas is repainted only when its contents change.
  // The materials are made here (not as JSX) so their uniforms stay these objects: R3F copies a `uniforms` prop.
  const posterMaterial = useMemo(
    () => new ShaderMaterial({ ...posterShader, uniforms: posterUniforms(map), toneMapped: false }),
    [],
  )
  const logoMaterial = useMemo(
    () =>
      new ShaderMaterial({ ...logoShader, uniforms: logoUniforms(logo), transparent: true, depthWrite: false, toneMapped: false }),
    [],
  )
  useEffect(() => () => posterMaterial.dispose(), [posterMaterial])
  useEffect(() => () => logoMaterial.dispose(), [logoMaterial])
  const fx = posterMaterial.uniforms as PosterUniforms
  const logoFx = logoMaterial.uniforms as LogoUniforms
  useLayoutEffect(() => {
    fx.map.value = map
    logoFx.map.value = logo
    // START only blinks on the poster, and the sky's planes only fly over the art.
    themePoster(fx, theme, shown === null ? layout.start : { x: -99, y: -99, w: 1, h: 1 }, portrait || shown !== null)
  }, [fx, logoFx, map, logo, theme, portrait, shown, layout])
  const logoAspect = (logo.image as Picture | undefined)?.width ? (logo.image as Picture).width / (logo.image as Picture).height : 1200 / 520
  const plane = logoPlane(layout.logo, logoAspect)

  const buttons = guideButtons(portrait)
  // Switching a game or a page squeezes the poster open from its centre line and flashes it.
  const swap = useRef(-1)
  const poster = useRef<Group>(null)
  const logoMesh = useRef<Mesh>(null)
  const flash = useRef<MeshBasicMaterial>(null)
  const cursor = useRef<Group>(null)
  const bars = useRef<(Mesh | null)[]>([])
  const glide = useRef<Rect | null>(null)
  const accent2 = useMemo(() => new Color(theme.accent2), [theme])
  const turn = useCallback((kind: 'switch' | 'page' | 'open' | 'close') => {
    swap.current = clockNow()
    blip(kind)
  }, [blip])
  const closeMenu = useCallback(() => {
    if (menu) read(menu)
    setMenu(null)
    turn('close')
  }, [menu, read, turn])
  function pick(next: number) {
    const target = ((next % games.length) + games.length) % games.length
    if (target === index) {
      blip('page')
      return
    }
    setMenu(null)
    choose(target)
    setPage((current) => (current === null ? null : 0))
    turn('switch')
    swapClock.at = clockNow()
    blip(games[target].theme.sounds.pick, 0.12)
  }
  function begin() {
    blip(theme.sounds.start)
    start()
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
  // Development: window.harpo.pick(i) and window.harpo.guide(page | null) drive the cabinet for screenshots;
  // window.harpo.ndc(name) gives a button's centre in the camera's view (x, y in -1..1) and window.harpo.look(name)
  // the turn to it, to aim the reticle at it; window.harpo.hit() lists what the reticle points at.
  const camera = useThree((state) => state.camera)
  const scene = useThree((state) => state.scene)
  const cabinet = useRef<Group>(null)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const targets: Record<string, Rect | undefined> = {
      ...layout.menu,
      start: layout.start,
      howto: layout.howto,
      prev: selector.prev,
      next: selector.next,
      close: buttons.close,
      back: buttons.prev,
      forward: buttons.next,
      body: { x: 760, y: 420, w: 80, h: 40 },
    }
    selector.tabs.forEach(({ index: i, rect }) => (targets['tab' + i] = rect))
    const ndc = (name: string) => {
      const r = targets[name]
      const group = cabinet.current
      if (!r || !group) return null
      const v = new Vector3((r.x + r.w / 2 - posterSize.width / 2) * metre, (posterSize.height / 2 - r.y - r.h / 2) * metre, 0.02)
      v.applyMatrix4(group.matrixWorld).project(camera)
      return [v.x, v.y, v.z]
    }
    // How far to turn (yaw, pitch in radians, current minus wanted) so the reticle sits on a button.
    const look = (name: string) => {
      const r = targets[name]
      const group = cabinet.current
      if (!r || !group) return null
      const goal = new Vector3((r.x + r.w / 2 - posterSize.width / 2) * metre, (posterSize.height / 2 - r.y - r.h / 2) * metre, 0.02)
      const to = goal.applyMatrix4(group.matrixWorld).sub(camera.getWorldPosition(new Vector3()))
      const now = new Euler().setFromQuaternion(camera.quaternion, 'YXZ')
      const yaw = Math.atan2(-to.x, -to.z)
      const pitch = Math.atan2(to.y, Math.hypot(to.x, to.z))
      const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
      return [wrap(now.y - yaw), now.x - pitch]
    }
    // What the reticle points at, nearest first: the interactable's id and the distance.
    const hit = () => {
      const ray = new Raycaster()
      ray.layers.set(LAYERS.INTERACTABLE)
      ray.setFromCamera(new Vector2(0, 0), camera)
      return ray.intersectObjects(scene.children, true).map((h) => {
        let node: Object3D | null = h.object
        while (node && typeof node.userData.onInteract !== 'function') node = node.parent
        return [node?.userData.id, +h.distance.toFixed(2)]
      })
    }
    Object.assign(window, { harpo: { pick, guide: setPage, ndc, look, hit, menu, page: shown, game: game.id } })
  })
  useFrame((_, delta) => {
    const t = clockNow()
    const k = Math.min(1, Math.max(0, (t - swap.current) / swipe))
    const ease = 1 - (1 - k) ** 3
    if (poster.current) poster.current.scale.set(0.06 + 0.94 * ease, 0.9 + 0.1 * ease, 1)
    if (flash.current) flash.current.opacity = 0.45 * (1 - k) ** 2
    fx.time.value = t % 1000
    logoFx.time.value = t % 1000
    // A new game's logo lands: it shrinks from 1.25x into place, then CANNONBALL's neon catches with a stutter
    // and DEAD SIGNAL's lettering glitches.
    const since = t - swapClock.at
    const land = Math.min(1, Math.max(0, (since - 0.15) / 0.3))
    const grow = 1.25 - 0.25 * (1 - (1 - land) ** 3)
    logoMesh.current?.scale.set(grow, grow, 1)
    const neon = theme.leds === 'chase'
    const tick = Math.floor((since - 0.15) / 0.05)
    logoFx.opacity.value = since < 0.15 ? 0 : neon ? ([0, 1, 0.3, 1][tick] ?? 1) : 1
    const glitch = !neon && since > 0.15 && since < 0.55 ? 1 - (since - 0.15) / 0.4 : 0
    logoFx.glitch.value = glitch
    fx.glitch.value = glitch * 0.6
    // The lit frame glides to the selected tab and breathes.
    const target = selector.tabs.find((tab) => tab.index === index)?.rect
    if (!target || !cursor.current) return
    const r = (glide.current ??= { ...target })
    const f = 1 - Math.exp(-delta * 14)
    r.x += (target.x - r.x) * f
    r.y += (target.y - r.y) * f
    r.w += (target.w - r.w) * f
    r.h += (target.h - r.h) * f
    const thick = 0.012
    const cx = (r.x + r.w / 2 - posterSize.width / 2) * metre
    const cy = (posterSize.height / 2 - r.y - r.h / 2) * metre
    const w = r.w * metre + 2 * thick,
      h = r.h * metre + 2 * thick
    cursor.current.position.set(cx, cy, 0.012)
    const [top, bottom, left, right] = bars.current
    top?.position.set(0, h / 2 - thick / 2, 0)
    top?.scale.set(w, thick, 1)
    bottom?.position.set(0, -h / 2 + thick / 2, 0)
    bottom?.scale.set(w, thick, 1)
    left?.position.set(-w / 2 + thick / 2, 0, 0)
    left?.scale.set(thick, h, 1)
    right?.position.set(w / 2 - thick / 2, 0, 0)
    right?.scale.set(thick, h, 1)
    const pulse = 0.55 + 0.45 * Math.sin(t * 5)
    for (const bar of bars.current) (bar?.material as MeshBasicMaterial | undefined)?.color.copy(accent2).multiplyScalar(pulse)
  })

  const surfaceMesh = (
    <mesh material={posterMaterial}>
      <planeGeometry args={[posterW, posterH]} />
    </mesh>
  )
  return (
    <group>
      <group ref={cabinet} position={[5.46, 1.4, z]} rotation-y={-side}>
        <mesh geometry={housing}>
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
        <Bulbs points={pillar} color={leds} size={ledSize} />
        {menu && layout.menu ? (
          <TimeBoard page={menu} portrait={portrait} career={career} sound={sound} close={closeMenu} />
        ) : <group>
          {shown === null && kaze && (
            <Hotspot id="harpo-start" rect={layout.start} label={(previewLabel ?? game.title) + ' を開始'} act={begin} />
          )}
          {shown === null && layout.menu && (
            <group>
              {menuPages.map((key) => (
                <Hotspot
                  key={key}
                  id={'kaze-' + key}
                  rect={layout.menu[key]}
                  label={menuTitles[key] + 'を開く'}
                  act={() => {
                    if (key === 'ranking') career.refresh()
                    setMenu(key)
                    blip('open')
                  }}
                />
              ))}
            </group>
          )}
          <group ref={poster}>
            {shown === null && kaze ? surfaceMesh : shown === null ? (
              <Interactable id="harpo-start" onInteract={begin} interactionText={game.title + ' を開始'}>
                {surfaceMesh}
              </Interactable>
            ) : (
              <Interactable
                id="harpo-guide-page"
                onInteract={() => turnPage(1)}
                interactionText={shown < guide.pages.length - 1 ? '次のページ' : '遊び方を閉じる'}
              >
                {surfaceMesh}
              </Interactable>
            )}
            <mesh ref={logoMesh} material={logoMaterial} position={plane.position} visible={shown === null} raycast={ignore}>
              <planeGeometry args={plane.size} />
            </mesh>
          </group>
          <mesh position-z={0.004} raycast={ignore}>
            <planeGeometry args={[posterW, posterH]} />
            <meshBasicMaterial ref={flash} color="#fff0ff" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
          </mesh>
          {shown === null ? (
            <Hotspot
              id="harpo-howto"
              rect={layout.howto}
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
              {shown > 0 && <Hotspot id="harpo-guide-prev" rect={buttons.prev} label="前のページ" act={() => turnPage(-1)} />}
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
                <meshBasicMaterial color={theme.accent2} fog={false} toneMapped={false} />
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
        </group>}
      </group>
      <Stage paint={career.setup.paint} theme={theme} z={z} />
    </group>
  )
}
