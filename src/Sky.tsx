import { useFrame, useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Batch, Screens, type Reel } from './build'
import { Lightbox } from './Surfaces'

// The two observation decks are at 47% and 78% of this model's height.
// Preserve the slender silhouette when the tower is seen between the cables.
export function Skytree() {
  const { baseUrl } = useXRift()
  const { scene } = useLoader(GLTFLoader, baseUrl + 'skytree.glb')
  const tower = scene.getObjectByName('skytree') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  const uniforms = useMemo(
    () => ({
      paint: { value: tower.material.map },
      windows: { value: tower.material.emissiveMap },
      beacon: { value: 0 },
    }),
    [tower],
  )
  useFrame(({ clock }) => {
    uniforms.beacon.value = Math.pow(Math.max(0, Math.cos(3.1 * clock.elapsedTime)), 6)
  })
  return (
    <mesh geometry={tower.geometry} position={[4, 0, -104]} scale={68 / 1268.46}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`
      varying vec2 st;
      varying float h;
      varying vec3 n;
      void main(){
        st=uv; h=position.y/1268.46; n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`}
        fragmentShader={`
      uniform sampler2D paint, windows;
      uniform float beacon;
      varying vec2 st;
      varying float h;
      varying vec3 n;
      float band(float y,float radius){
        return 1.-smoothstep(radius,radius+max(.0007,fwidth(h)),abs(h-y));
      }
      void main(){
        vec3 surface=texture2D(paint,st).rgb;
        vec3 glass=texture2D(windows,st).rgb;
        vec3 rim=mix(vec3(.28,.72,1.),vec3(.76,.39,1.),smoothstep(.36,.74,h));
        float light=.34+.62*max(0.,dot(normalize(n),vec3(-.53,-.66,.53)));
        vec3 metal=(surface+.057)*rim*light+glass*1.9;
        metal+=vec3(.28,.92,1.)*(band(.494,.002)+band(.79,.002));
        metal+=vec3(.99,.27,.45)*(band(.456,.001)+band(.765,.001));
        metal+=vec3(1.,.04,.11)*(.24+beacon)*(band(.994,.006)+band(.922,.002)+band(.665,.002));
        gl_FragColor=vec4(mix(vec3(.033,.075,.135),metal,.46+.46*smoothstep(.29,.96,h)),1.);
        #include <colorspace_fragment>
      }`}
      />
    </mesh>
  )
}

const campaign: Reel = ['adSushi', 'adGalapagos', 'adSprite']
function flightBoard() {
  const frame = new Batch(),
    faces = new Screens()
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) frame.rod([s * 0.51, 0.28, end * 0.42], [s * 0.51, -0.25, 0], 0.011, '#a1bbbc')
    frame.box(s * 0.628, -0.55, 0, 0.023, 0.65, 0.035, '#ff922e')
    frame.box(s * 0.519, 0.276, 0.467, 0.087, 0.032, 0.043, s === 1 ? '#ff394e' : '#45feff')
    frame.box(s * 0.519, 0.276, -0.467, 0.087, 0.032, 0.043, '#ffb354')
    frame.box(0, -0.551 + s * 0.31, 0, 1.24, 0.027, 0.038, '#151928')
  }
  faces.add(campaign, 0, 0, -0.55, 0.005, 1.21, 0.605)
  faces.add(campaign, 0, 0, -0.55, -0.005, 1.21, 0.605, Math.PI)
  return { frame: frame.finish(), faces: faces.finish() }
}

export function AdDrone({ atlas, online }: { atlas: T.Texture; online: boolean }) {
  const { baseUrl } = useXRift()
  const { scene } = useLoader(GLTFLoader, baseUrl + 'drone.glb')
  const craft = useMemo(() => scene.clone(), [scene])
  const blades = useMemo(() => craft.children.filter((o) => o.name.startsWith('Rotor')), [craft])
  const gimbal = useRef<T.Group>(null)
  const board = useMemo(flightBoard, [])
  useFrame(({ clock }) => {
    const flight = gimbal.current
    if (!flight) return
    const t = clock.elapsedTime
    // Smooth turnarounds before the arch. Both faces of the gondola face along the street.
    const u = t * 0.29 - 0.6
    const lift = Math.max(0, -Math.sin(u)) ** 2
    flight.position.set(
      1.35 * Math.cos(u),
      4.95 + 0.16 * Math.cos(2 * u) + 0.055 * Math.sin(t * 1.87) + 0.75 * lift,
      4 + 6.55 * Math.sin(u) + 1.84 * lift,
    )
    flight.rotation.set(0.024 * Math.sin(u - 0.4), -0.22 * Math.sin(u), 0.035 * Math.cos(u - 0.7))
    craft.rotation.x = 0.095 * Math.cos(u)
    craft.rotation.z = 0.046 * Math.cos(u) + 0.012 * Math.sin(4 * t)
    for (const rotor of blades) {
      const direction = rotor.position.x * rotor.position.z < 0 ? 1 : -1
      rotor.rotation.y = direction * (t * 57 + 0.24 * Math.sin(t * 4))
    }
  })
  return (
    <group ref={gimbal}>
      <primitive object={craft} />
      <mesh geometry={board.frame}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {online && (
        <mesh geometry={board.faces}>
          <Lightbox map={atlas} cycle />
        </mesh>
      )}
    </group>
  )
}
