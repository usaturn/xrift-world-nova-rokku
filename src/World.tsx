import { StarLights } from './StarLights'
import { ayaCount, lightStars } from './stars'
import { PauseKey } from './harpo/PauseKey'
import { useHarpo, lobby } from './harpo/Harpo'
import { AdDrone, Skytree } from './Sky'
import { FerrisWheel } from './FerrisWheel'
import { Sensoji } from './Sensoji'
import { VendingGlass } from './VendingMachine'
import { visibility } from './visibility'
import { Beams } from './venue'
import { Directions, Stream, useStreamPlayer } from './stream/Stream'
import { media } from './assets'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { Interactable, SpawnPoint, useUsers, useXRift } from '@xrift/world-components'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useFrame, useLoader } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, Suspense } from 'react'
import * as T from 'three'
import { district } from './street'
import { Batch, side, type Tile } from './build'
import { kiosks, arrival, machines, walls, type Point } from './layout'
import { Weather, Pavement } from './Weather'
import { Passersby, StreetProps } from './Valley'
import { FixtureSurfaces } from './FixtureSurfaces'
import { Instruments } from './Instruments'
import { DiningSurface } from './DiningSurface'
import { Contact, Lightbox, Surface, Vapour } from './Surfaces'
import { Sound } from './Sound'

export interface WorldProps {
  position?: Point
  scale?: number
}

function Glow() {
  return (
    <shaderMaterial
      vertexColors
      transparent
      blending={T.AdditiveBlending}
      depthWrite={false}
      side={T.DoubleSide}
      vertexShader={`varying vec3 tint;varying vec2 p;
 void main(){tint=color;p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`varying vec3 tint;varying vec2 p;
 void main(){float a=max(0.,1.-dot(p,p));gl_FragColor=vec4(tint,.32*a*a*a);}`}
    />
  )
}
type PadProps = {
  id: keyof typeof kiosks
  tile: Tile
  map: T.Texture
  action: () => void
  hint: string
  yaw?: number
}
function Pad({ id, tile, map, action, hint, yaw = 0 }: PadProps) {
  const [x, y, z] = kiosks[id]
  const twoSided = id === 'ad' || id === 'audio' || id === 'adNorth'
  const geometry = useMemo(() => {
    const b = new Batch()
    b.card(0, 0, 0.076, 1.04, 0.52, 0, tile)
    if (twoSided) b.card(0, 0, -0.18, 1.04, 0.52, Math.PI, tile)
    return b.finish()
  }, [tile, twoSided])
  const housing = useMemo(() => {
    const b = new Batch()
    if (id !== 'ad' && id !== 'cook' && id !== 'mix') {
      b.box(0, -y * 0.5, -0.1, 0.139, y, 0.14, '#222a35')
      b.box(0, 0.059 - y, -0.1, 0.374, 0.118, 0.31, '#10151d')
      b.box(0, 0.139 - y, -0.1, 0.231, 0.043, 0.223, '#4f535d')
      for (const j of [-1, 1]) {
        b.box(j * 0.053, -y * 0.5, -0.024, 0.013, y, 0.019, '#677483')
        b.box(j * 0.035, -y * 0.5, -0.021, 0.009, y * 0.54, 0.017, '#419eaa')
      }
    }
    if (twoSided) b.box(0, 0, -0.114, 1.12, 0.56, 0.12, '#263045')
    else b.box(0, 0, -0.114, 0.884, 0.47, 0.12, '#263045')
    for (const s of [-1, 1]) {
      b.box(s * 0.566, 0, -0.007, 0.046, 0.575, 0.174, '#65717b')
      for (const j of [-1, 1]) b.rod([s * 0.565, j * 0.24, 0.083], [s * 0.565, j * 0.24, 0.091], 0.012, '#101627')
      b.box(s * 0.566, 0.04, 0.082, 0.02, 0.116, 0.009, s === 1 ? '#53edda' : '#ff8633')
    }
    return b.finish()
  }, [id, y, twoSided])
  return (
    <group position={[x, y, z]} rotation-y={yaw}>
      <mesh geometry={housing}>
        <meshBasicMaterial vertexColors side={T.DoubleSide} />
      </mesh>
      <Interactable id={'rokku-' + id} onInteract={action} interactionText={hint}>
        <mesh>
          <boxGeometry args={[1.12, 0.56, 0.14]} />
          <meshBasicMaterial color="#182540" />
        </mesh>
        <mesh geometry={geometry}>
          <meshBasicMaterial map={map} toneMapped={false} />
        </mesh>
      </Interactable>
    </group>
  )
}
function Motion({ online }: { online: boolean }) {
  const pendant = useRef<T.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (pendant.current) {
      pendant.current.rotation.y = t
      pendant.current.position.y = 1.35 + Math.sin(t * 1.8) * 0.105
    }
  })
  return (
    <>
      {online && (
        <group ref={pendant} position={[-4.89, 1.35, -8.16]}>
          <mesh>
            <octahedronGeometry args={[0.55]} />
            <meshNormalMaterial flatShading />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[i * 0.53, 0, i]}>
              <torusGeometry args={[0.68, 0.014, 5, 40]} />
              <meshBasicMaterial color={i === 0 ? '#fb2baf' : '#2bffff'} />
            </mesh>
          ))}
        </group>
      )}
    </>
  )
}

function Rokku({ position, scale }: Required<WorldProps>) {
  const { baseUrl } = useXRift()
  const [atlas, poster, textures, plants, rain, asphalt, dining, frontage, optics, labels] = useLoader(T.TextureLoader, [
    baseUrl + 'signs.webp',
    baseUrl + (media.poster || 'reverb.png'),
    baseUrl + 'market.webp',
    baseUrl + 'plants.webp',
    baseUrl + 'rain.webp',
    baseUrl + 'valley/asphalt.webp',
    baseUrl + 'dining.webp',
    baseUrl + 'frontage.webp',
    baseUrl + 'optics.webp',
    ...(media.vending ? [] : [baseUrl + 'vending.webp']),
  ])
  asphalt.wrapS = asphalt.wrapT = T.RepeatWrapping
  asphalt.anisotropy = 4
  for (const t of [atlas, poster, textures, plants, rain, dining, frontage, optics]) t.colorSpace = T.SRGBColorSpace
  if (labels) {
    labels.colorSpace = T.SRGBColorSpace
    labels.anisotropy = 4
  }
  for (const t of [frontage, dining, atlas, rain, textures, optics]) t.anisotropy = 4
  const city = useMemo(district, [])
  useEffect(
    () => () => {
      for (const g of Object.values(city)) g.dispose()
    },
    [city],
  )
  const source = useRef<T.Group>(null)
  const clip = useMemo(() => visibility(city), [city])
  useFrame(({ camera, gl }) => {
    if (!source.current) return
    camera.updateMatrixWorld()
    source.current.updateWorldMatrix(true, false)
    clip(camera.matrixWorldInverse, camera.projectionMatrix, source.current.matrixWorld, gl.xr.isPresenting)
  })
  const [online, setOnline] = useState(true),
    [sound, setSound] = useState(true),
    [order, setOrder] = useState(0)
  const [chime, setChime] = useState(0)
  const { getLocalMovement } = useUsers()
  const [lit, setLit] = useState<ReadonlySet<number>>(() => new Set())
  const feet = useMemo(() => new T.Vector3(), [])
  const previous = useRef<T.Vector3 | undefined>(undefined)
  const { playing, arcade } = useHarpo(sound, position, scale, ayaCount(lit))
  useFrame(() => {
    if (!source.current) return
    const { x, y, z } = getLocalMovement().position
    source.current.worldToLocal(feet.set(x, y, z))
    const next = lightStars(lit, feet, previous.current)
    if (next !== lit) {
      setLit(next)
      setChime((i) => i + 1)
    }
    if (!previous.current) previous.current = new T.Vector3()
    previous.current.copy(feet)
  })
  const { live, face, hud } = useStreamPlayer(sound && !playing, () => setSound(true))
  const beep = () => setChime((i) => i + 1)
  const ad = {
    map: atlas,
    tile: online ? ('on' as const) : ('off' as const),
    action: () => {
      setOnline((v) => !v)
      beep()
    },
    hint: online ? '電脳広告を切る' : '電脳広告をつなぐ',
  }
  const material = { toneMapped: false, vertexColors: true, side: T.DoubleSide }
  return (
    <>
      <group ref={source}>
        <StreetProps />
        <Skytree />
        <FerrisWheel />
        <Sensoji atlas={atlas} />
        {media.vending ? (
          <Machines path={baseUrl + media.vending} />
        ) : (
          <>
            <mesh geometry={city.labels}>
              <Lightbox map={labels} />
            </mesh>
            <mesh geometry={city.glass}>
              <VendingGlass />
            </mesh>
          </>
        )}
        <mesh geometry={city.grove} renderOrder={3}>
          <Surface textures={plants} kind="leaves" />
        </mesh>
        <mesh geometry={city.solid} renderOrder={1}>
          <Surface textures={textures} />
        </mesh>
        <FixtureSurfaces city={city} map={frontage} optics={optics} signs={atlas} live={live} />
        <Instruments baseUrl={baseUrl} />
        <mesh geometry={city.dining}>
          <DiningSurface map={dining} />
        </mesh>
        <mesh geometry={city.detail} renderOrder={-1}>
          <meshBasicMaterial {...material} map={textures} />
        </mesh>
        <mesh geometry={city.rain} renderOrder={-2}>
          <meshBasicMaterial {...material} map={rain} />
        </mesh>
        <mesh geometry={city.signs}>
          <Lightbox map={atlas} />
        </mesh>
        <mesh geometry={city.screens}>
          <Lightbox map={atlas} cycle />
        </mesh>
        <mesh geometry={city.posters}>
          <Lightbox map={poster} programme={atlas} />
        </mesh>
        <mesh geometry={city.light}>
          <Glow />
        </mesh>
        {online && (
          <group>
            <mesh geometry={city.shield} visible={!playing}>
              <Surface textures={rain} kind="canopy" />
            </mesh>
            <mesh geometry={city.web} visible={!playing}>
              <Surface textures={rain} kind="ghost" />
            </mesh>
            <mesh geometry={city.ads}>
              <Lightbox map={atlas} />
            </mesh>
            <mesh geometry={city.ar}>
              <Lightbox map={atlas} cycle />
            </mesh>
            <mesh geometry={city.aura}>
              <Glow />
            </mesh>
          </group>
        )}
      </group>
      <StarLights lit={lit} />
      <Contact geometry={city.contact} />
      {online && !playing && <Contact geometry={city.feet} />}
      <mesh geometry={city.air}>
        <Vapour />
      </mesh>
      {online && !playing && <Passersby rain={rain} />}
      <Pavement rain={rain} asphalt={asphalt} source={source} online={online} playing={playing} />
      <Pad id="ad" {...ad} />
      <Pad id="adWest" yaw={side} {...ad} />
      <Pad id="adNorth" {...ad} />
      <Pad
        id="audio"
        map={atlas}
        tile={sound ? 'audio' : 'silent'}
        hint={sound ? '音を消す' : '音を出す'}
        action={() => {
          setSound((v) => !v)
          beep()
        }}
      />
      <Pad
        id="cook"
        yaw={-side}
        map={atlas}
        tile={(['order', 'mint', 'curry', 'bean'] as const)[order]}
        hint="ニンキョウ焼きを頼む"
        action={() => {
          setOrder((i) => (i % 3) + 1)
          beep()
        }}
      />
      <Directions />
      <Stream face={face} />
      {arcade}
      {!playing && hud}
      <Beams live={live} />
      <AdDrone atlas={atlas} online={online} />
      <Motion online={online} />
      <Suspense fallback={null}>
        <Sound enabled={sound} live={live || playing} chime={chime} online={online} />
      </Suspense>
    </>
  )
}

function Entrance() {
  if (import.meta.env.DEV) {
    if (new URLSearchParams(window.location.search).has('harpo')) return <SpawnPoint {...lobby} />
    const preview = new URLSearchParams(window.location.search).get('stream')
    if (preview === 'stage') return <SpawnPoint position={[9.02, 0.01, -1.46]} yaw={-40} />
    if (preview === '') return <SpawnPoint position={[3.13, 0.01, kiosks.band[2]]} yaw={-90} />
  }
  return <SpawnPoint position={arrival} yaw={0} />
}

export const World = ({ position = [0, 0, 0], scale = 1 }: WorldProps) => {
  return (
    <>
      <color attach="background" args={['#26335f']} />
      <fogExp2 attach="fog" args={['#385066', 0.013]} />
      <ambientLight intensity={1.35} color="#bcdcff" />
      <directionalLight position={[3, 10, -8]} intensity={2.2} color="#ffd8cc" />
      <group position={position} scale={scale}>
        <Weather />
        <RigidBody type="fixed" colliders={false}>
          {walls.map(([x, y, z, w, h, d], i) => (
            <CuboidCollider key={i} position={[x, y, z]} args={[w / 2, h / 2, d / 2]} />
          ))}
        </RigidBody>
        <group visible={false}>
          <Entrance />
        </group>
        <PauseKey>
          <Suspense fallback={null}>
            <Rokku position={position} scale={scale} />
          </Suspense>
        </PauseKey>
      </group>
    </>
  )
}
function Machines({ path }: { path: string }) {
  const { scene } = useLoader(GLTFLoader, path)
  const copies = useMemo(() => {
    const bounds = new T.Box3().setFromObject(scene)
    const center = bounds.getCenter(new T.Vector3())
    const size = bounds.getSize(new T.Vector3())
    const factor = Math.min(1.64 / size.x, 2.1 / size.y, 0.94 / size.z)
    return machines.map(([x, z]) => {
      const obj = scene.clone()
      obj.position.sub(new T.Vector3(center.x, bounds.min.y, center.z))
      return (
        <group key={z} scale={factor} position={[x, 0, z]} rotation-y={-Math.sign(x) * side}>
          <primitive object={obj} />
        </group>
      )
    })
  }, [scene])
  return <>{copies}</>
}
