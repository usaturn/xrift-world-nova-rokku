import { useFrame, useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { flightBoard, positionDrone } from './flight'
import { Lightbox } from './Surfaces'

// The two observation decks are at 47% and 78% of this model's height.
// Preserve the slender silhouette when the tower is seen between the cables.
export function Skytree() {
  const { baseUrl } = useXRift()
  const { scene } = useLoader(GLTFLoader, baseUrl + 'skytree.glb')
  const tower = scene.getObjectByName('skytree') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  const parameters = useMemo(
    () => ({
      uniforms: {
        paint: { value: tower.material.map },
        windows: { value: tower.material.emissiveMap },
        beacon: { value: 0 },
      },
    }),
    [tower],
  )
  useFrame(({ clock }) => {
    parameters.uniforms.beacon.value = Math.pow(Math.max(0, Math.cos(3.1 * clock.elapsedTime)), 6)
  })
  return (
    <mesh geometry={tower.geometry} position={[4, 0, -104]} scale={68 / 1268.46}>
      <shaderMaterial
        args={[parameters]}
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
    const u = positionDrone(flight, t)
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
