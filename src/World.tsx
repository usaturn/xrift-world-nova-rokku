import { machines, media } from './assets'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { Interactable, SpawnPoint, useXRift } from '@xrift/world-components'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useFrame, useLoader } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, Suspense } from 'react'
import * as T from 'three'
import { district } from './street'
import { Batch, side, type Tile } from './build'
import { kiosks, arrival, walls, type Point } from './layout'
import { Weather, Pavement } from './Weather'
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
  return (
    <group position={[x, y, z]} rotation-y={yaw}>
      <mesh position={[0, -y / 2, -0.1]}>
        <boxGeometry args={[0.14, y, 0.14]} />
        <meshBasicMaterial color="#384161" />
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
    bars = useRef<T.Group>(null),
    drone = useRef<T.Group>(null)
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
        (live ? 1.7 : 0.35) *
          (0.55 + 0.43 * Math.sin(i * 0.79 + t * 6)) *
          (0.8 + 0.2 * Math.cos(t * Math.PI * 4))
    })
    if (drone.current) {
      drone.current.position.set(
        1.7 * Math.sin(t * 0.4),
        7.43 + 0.72 * Math.cos(t * 0.54),
        -7 + 18 * Math.sin(t * 0.233),
      )
    }
  })
  return (
    <>
      <group ref={drone}>
        <mesh>
          <boxGeometry args={[0.8, 0.25, 0.57]} />
          <meshBasicMaterial color="#556787" />
        </mesh>
        <mesh position={[0, -0.1, 0.29]}>
          <boxGeometry args={[0.67, 0.088, 0.05]} />
          <meshBasicMaterial color={offWhite} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.5, 0, 0]} rotation-x={side}>
            <torusGeometry args={[0.29, 0.045, 5, 22]} />
            <meshBasicMaterial color={s === 1 ? '#ff3545' : '#3cffff'} />
          </mesh>
        ))}
      </group>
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
      <group position={[12, 2, -2]} rotation-y={-side}>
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
            <mesh position={[(i - 14) * 0.141, -0.24, 0.08]} key={i}>
              <boxGeometry args={[0.1, 1, 0.09]} />
              <meshBasicMaterial color={i % 3 ? '#1fffee' : '#ff2466'} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  )
}

function Rokku() {
  const { baseUrl } = useXRift()
  const [atlas, poster] = useLoader(T.TextureLoader, [
    baseUrl + 'signs.webp',
    baseUrl + (media.poster || 'reverb.png'),
  ])
  atlas.colorSpace = poster.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 4
  const city = useMemo(district, [])
  useEffect(
    () => () => {
      for (const g of Object.values(city)) g.dispose()
    },
    [city],
  )
  const source = useRef<T.Group>(null)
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
        {media.vending && <Machines path={baseUrl + media.vending} />}
        <mesh geometry={city.grove}>
          <meshBasicMaterial {...material} />
        </mesh>
        <mesh geometry={city.solid}>
          <meshBasicMaterial {...material} />
        </mesh>
        <mesh geometry={city.signs}>
          <meshBasicMaterial {...material} map={atlas} />
        </mesh>
        <mesh geometry={city.posters}>
          <meshBasicMaterial {...material} map={poster} />
        </mesh>
        <mesh geometry={city.light}>
          <Glow />
        </mesh>
        {online && (
          <group>
            <mesh geometry={city.web}>
              <meshBasicMaterial {...material} />
            </mesh>
            <mesh geometry={city.ads}>
              <meshBasicMaterial {...material} map={atlas} />
            </mesh>
            <mesh geometry={city.aura}>
              <Glow />
            </mesh>
          </group>
        )}
      </group>
      <Pavement source={source} online={online} />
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
        yaw={-1.22}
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
      <fogExp2 attach="fog" args={['#304979', 0.012]} />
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
