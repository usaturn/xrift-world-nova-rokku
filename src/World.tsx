import { AdDrone, Skytree } from './Sky'
import { FerrisWheel } from './FerrisWheel'
import { Sensoji } from './Sensoji'
import { VendingGlass } from './VendingMachine'
import { visibility } from './visibility'
import { Beams } from './venue'
import { media } from './assets'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { Interactable, SpawnPoint, useXRift } from '@xrift/world-components'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useFrame, useLoader } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, Suspense } from 'react'
import * as T from 'three'
import { district } from './street'
import { Batch, side, type Tile } from './build'
import { kiosks, arrival, machines, walls, type Point } from './layout'
import { Weather, Pavement } from './Weather'
import { Passersby, StreetProps } from './Valley'
import { DiningSurface } from './DiningSurface'
import { Contact, Lightbox, Surface, Vapour } from './Surfaces'
import { Sound } from './Sound'

export interface WorldProps {
  position?: Point
  scale?: number
}
const offWhite = '#dcffff'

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
  const geometry = useMemo(() => {
    const b = new Batch()
    b.card(0, 0, 0.076, 1.04, 0.52, 0, tile)
    return b.finish()
  }, [tile])
  const housing = useMemo(() => {
    const b = new Batch()
    if (id !== 'ad' && id !== 'cook') {
      b.box(0, -y * 0.5, -0.1, 0.139, y, 0.14, '#222a35')
      b.box(0, 0.059 - y, -0.1, 0.374, 0.118, 0.31, '#10151d')
      b.box(0, 0.139 - y, -0.1, 0.231, 0.043, 0.223, '#4f535d')
      for (const j of [-1, 1]) {
        b.box(j * 0.053, -y * 0.5, -0.024, 0.013, y, 0.019, '#677483')
        b.box(j * 0.035, -y * 0.5, -0.021, 0.009, y * 0.54, 0.017, '#419eaa')
      }
    }
    b.box(0, 0, -0.114, 0.884, 0.47, 0.12, '#263045')
    for (const s of [-1, 1]) {
      b.box(s * 0.566, 0, -0.007, 0.046, 0.575, 0.174, '#65717b')
      for (const j of [-1, 1]) b.rod([s * 0.565, j * 0.24, 0.083], [s * 0.565, j * 0.24, 0.091], 0.012, '#101627')
      b.box(s * 0.566, 0.04, 0.082, 0.02, 0.116, 0.009, s === 1 ? '#53edda' : '#ff8633')
    }
    return b.finish()
  }, [id, y])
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
function Motion({ online, live }: { online: boolean; live: boolean }) {
  const pendant = useRef<T.Group>(null),
    show = useRef<T.Group>(null),
    bars = useRef<T.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (pendant.current) {
      pendant.current.rotation.y = t
      pendant.current.position.y = 1.35 + Math.sin(t * 1.8) * 0.105
    }
    if (show.current) show.current.rotation.z = t * (live ? 0.84 : 0.14)
    bars.current?.children.forEach((o, i) => {
      o.scale.y =
        0.05 +
        (live ? 0.77 : 0.19) * (0.55 + 0.43 * Math.sin(i * 0.79 + t * 6)) * (0.8 + 0.2 * Math.cos(t * Math.PI * 4))
    })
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
      <group position={[13.84, 2.19, -2]} rotation-y={-side}>
        <group ref={show}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation-z={i * 0.42}>
              <ringGeometry args={[0.78 + i * 0.17, 0.81 + i * 0.17, 6]} />
              <meshBasicMaterial color={i === 1 ? '#ff1758' : offWhite} side={T.DoubleSide} />
            </mesh>
          ))}
        </group>
        <group ref={bars}>
          {Array.from({ length: 29 }, (_, i) => (
            <mesh position={[(i - 14) * 0.092, 0.22, 0.08]} key={i}>
              <boxGeometry args={[0.04, 1, 0.04]} />
              <meshBasicMaterial color={i % 3 ? '#4ebcc9' : '#ed1957'} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  )
}

function Rokku() {
  const { baseUrl } = useXRift()
  const [atlas, poster, textures, plants, rain, asphalt, dining, labels] = useLoader(T.TextureLoader, [
    baseUrl + 'signs.webp',
    baseUrl + (media.poster || 'reverb.png'),
    baseUrl + 'market.webp',
    baseUrl + 'plants.webp',
    baseUrl + 'rain.webp',
    baseUrl + 'valley/asphalt.webp',
    baseUrl + 'dining.webp',
    ...(media.vending ? [] : [baseUrl + 'vending.webp']),
  ])
  asphalt.wrapS = asphalt.wrapT = T.RepeatWrapping
  asphalt.anisotropy = 4
  for (const t of [atlas, poster, textures, plants, rain, dining]) t.colorSpace = T.SRGBColorSpace
  if (labels) {
    labels.colorSpace = T.SRGBColorSpace
    labels.anisotropy = 4
  }
  dining.anisotropy = atlas.anisotropy = rain.anisotropy = textures.anisotropy = 4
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
    [live, setLive] = useState(false),
    [sound, setSound] = useState(true),
    [order, setOrder] = useState(0)
  const [chime, setChime] = useState(0)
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
  const music = {
    map: atlas,
    tile: live ? ('stop' as const) : ('play' as const),
    action: () => {
      setLive((v) => !v)
      setSound(true)
      beep()
    },
    hint: live ? '試聴を止める' : 'REVERB を試聴',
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
            <mesh geometry={city.shield}>
              <Surface textures={rain} kind="canopy" />
            </mesh>
            <mesh geometry={city.web}>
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
      <Contact geometry={city.contact} />
      {online && <Contact geometry={city.feet} />}
      <mesh geometry={city.air}>
        <Vapour />
      </mesh>
      {online && <Passersby rain={rain} />}
      <Pavement rain={rain} asphalt={asphalt} source={source} online={online} />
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
      <Pad id="band" yaw={-side} {...music} />
      <Pad id="mix" yaw={-side} {...music} />
      <Beams live={live} />
      <AdDrone atlas={atlas} online={online} />
      <Motion online={online} live={live} />
      <Suspense fallback={null}>
        <Sound enabled={sound} live={live} chime={chime} online={online} />
      </Suspense>
    </>
  )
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
          <SpawnPoint position={arrival} yaw={0} />
        </group>
        <Suspense fallback={null}>
          <Rokku />
        </Suspense>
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
