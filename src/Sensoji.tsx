import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import { field } from './Surfaces'
import signs from './signs.json'

// Baked in district coordinates. COLOR_0.w identifies woodwork, tile, paper or LEDs.
// The emissive sign on the Kaminarimon lantern follows its actual curved surface.
export function Sensoji({ atlas }: { atlas: T.Texture }) {
  const { baseUrl } = useXRift()
  const { scene } = useLoader(GLTFLoader, baseUrl + 'sensoji.glb')
  const model = scene.getObjectByName('Sensoji') as T.Mesh
  const uniforms = useMemo(() => {
    const [x, y, w, h] = signs.rects.lantern
    return {
      art: { value: atlas },
      cell: { value: new T.Vector4(x / signs.width, 1 - (y + h) / signs.height, w / signs.width, h / signs.height) },
    }
  }, [atlas])
  return (
    <mesh geometry={model.geometry}>
      <shaderMaterial
        uniforms={uniforms}
        vertexColors
        side={T.DoubleSide}
        vertexShader={`
        varying vec4 tint;
        varying vec3 p;
        void main(){
          p=position;
          tint=color;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `}
        fragmentShader={`
        varying vec4 tint;
        varying vec3 p;
        uniform sampler2D art;
        uniform vec4 cell;
        ${field}
        void main(){
          vec3 n=normalize(cross(dFdx(p),dFdy(p)));
          vec3 view=normalize(cameraPosition-p);
          vec3 base=pow(tint.rgb,vec3(2.2));
          vec2 q=vec2(p.x+p.z,p.y);
          float grain=noise(q*vec2(12.,71.));
          float wet=.76+.24*grain+.15*noise(q*vec2(8.,.7));
          float rim=pow(1.-abs(dot(view,n)),3.);
          vec3 moon=vec3(.2,.43,.95)*(.4+.6*max(0.,dot(n,vec3(.21,.79,-.57))));
          vec3 uplight=vec3(.94,.54,.22)*(.1+.6*max(0.,dot(n,vec3(.36,-.76,.55))));
          float bevel=pow(max(0.,dot(n,normalize(view+vec3(.4,-.3,.82)))),20.);
          vec3 col=base*(moon+uplight)*wet+.037*rim+vec3(.27,.07,.03)*bevel;
          if(tint.a>.95){
            col=base*1.65;
          }else if(tint.a>.61){
            vec2 uv=vec2(.5-(p.z+2.)*.875,.5+(p.y-2.705)*.508);
            if(p.x>-22.65 && all(greaterThan(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)))){
              base=texture2D(art,cell.xy+uv*cell.zw).rgb;
            }
            col=base*wet*(1.18+.13*sin(97.*p.y));
          }else if(tint.a>.25){
            float ridge=pow(.5+.5*sin((abs(n.x)>.2?p.z:p.x)*38.),3.);
            col+=vec3(.08,.13,.24)*ridge*abs(n.y);
          }else{
            vec3 lantern=p-vec3(-23.,2.71,-2.);
            col+=vec3(.68,.095,.026)*(.07+.7*max(0.,dot(n,-normalize(lantern))))/(.82+dot(lantern,lantern));
            if(p.x>-26.){
              float elevation=smoothstep(.03,.89,p.y);
              col*=.55+.45*elevation;
              col+=vec3(.18,.09,.025)*smoothstep(3.86,4.07,p.y)*(1.-smoothstep(4.12,4.7,p.y));
            }
          }
          float d=length(cameraPosition-p);
          gl_FragColor=vec4(mix(col,vec3(.037,.069,.13),1.-exp(-d*d*.00014)),1.);
          #include <colorspace_fragment>
        }`}
      />
    </mesh>
  )
}
