import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { BufferGeometry, Mesh, MeshStandardMaterial } from 'three'
import { side } from './build'
import { guitarOrigin } from './guitars'

// The six window instruments and the archtop share one mesh and one texture.
// Keep the case lighting local, including in the mirrored pass on the pavement.
export function Instruments({ baseUrl }: { baseUrl: string }) {
  const { scene } = useLoader(GLTFLoader, baseUrl + 'instruments.glb')
  const rack = scene.getObjectByName('Instruments') as Mesh<BufferGeometry, MeshStandardMaterial>
  const uniforms = useMemo(() => ({ finish: { value: rack.material.map } }), [rack])
  return (
    <mesh position={guitarOrigin} rotation-y={-side} geometry={rack.geometry}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`
          varying vec2 st;
          varying vec3 n,eye;
          void main(){
            st=uv;
            n=normal;
            eye=(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz-position;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`}
        fragmentShader={`
          uniform sampler2D finish;
          varying vec2 st;
          varying vec3 n,eye;
          void main(){
            vec3 surface=normalize(n);
            vec3 ray=reflect(-normalize(eye),surface);
            vec3 color=texture2D(finish,st).rgb;
            float light=max(0.,dot(surface,vec3(-.22,.56,.79)));
            float gloss=pow(max(0.,dot(ray,vec3(-.34,.7,.625))),24.);
            float rim=pow(1.-abs(dot(surface,normalize(eye))),3.);
            color*=vec3(.61,.58,.65)+vec3(1.03,.88,.69)*light;
            color+=vec3(1.,.83,.52)*gloss*.57+vec3(.08,.24,.25)*rim;
            gl_FragColor=vec4(color,1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
