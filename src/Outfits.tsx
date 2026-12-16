import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DoubleSide, type BufferGeometry, type Group, type Mesh, type MeshStandardMaterial, type Texture } from 'three'
import { collections, nameplates } from './boutique'
import { BoutiqueCycle } from './BoutiqueCycle'
import { side } from './build'
import { clothingShop, shopCenter } from './layout'

// GLB nodes are centred on their display axes and face local +Z. Moving
// vertices here gives the pavement reflection exactly the same motion.
const vertex = `
  uniform float time, bay;
  varying vec2 st;
  varying vec3 p, n, eye;
  void main() {
    vec3 delta = cameraPosition - modelMatrix[3].xyz;
    eye = delta * mat3(modelMatrix) / dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
    float approach = 1. - smoothstep(1.4, 3.6, length(eye.xz));
    float turn = clamp(atan(eye.x, max(.1, eye.z)), -.56, .56);
    float angle = mix(.19 * sin(time * .65 + bay * 1.8) - .16 * bay, turn, approach);
    mat2 spin = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
    p = position;
    p.xz = spin * p.xz;
    p.y += .02 * sin(time * 1.3 + bay);
    n = normal;
    n.xz = spin * n.xz;
    st = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`

const fragment = `
  uniform sampler2D fabric;
  uniform float time, bay;
  uniform bool sunset;
  varying vec2 st;
  varying vec3 p, n, eye;
  void main() {
    vec3 view = normalize(eye - p);
    vec3 surface = normalize(n) * (gl_FrontFacing ? 1. : -1.);
    vec3 light = normalize(vec3(-.45,.72,.85));
    vec3 c = texture2D(fabric, st).rgb;
    // The vermilion silk catches moving bands of sunset along the folds.
    if (sunset) {
      float wave = .5 + .5 * sin(10.*p.y + 2.4*sin(4.*p.x + time) - 1.9*time);
      c *= mix(vec3(.9,.63,1.2), vec3(1.38,1.48,.72), wave);
      c.g += .16 * wave * wave * c.r;
    }
    vec3 edge = bay < -.5 ? vec3(.04,.93,1.) : bay > .5 ? vec3(.58,.23,1.) : vec3(1.,.26,.12);
    float shine = pow(max(0.,dot(surface,normalize(light + view))),32.);
    float rim = pow(1. - abs(clamp(dot(surface, view), -1., 1.)), 3.);
    c *= .68 + .73 * max(0.,dot(surface,light));
    c += vec3(1.,.9,.85)*shine*.095 + edge*rim*.19;
    float scan = abs(p.y + 1.3 - 4.8 * fract(.156*time + .14*bay));
    c += edge * (.24*exp(-scan*125.) + .04*exp(-scan*10.));
    float fog = 1. - exp(-.000112*dot(eye-p,eye-p));
    gl_FragColor = vec4(mix(c, vec3(.033,.063,.094), fog), 1.);
    #include <colorspace_fragment>
  }`

type Props = { scene: Group; atlas: Texture }
type Products = (typeof collections)[number]

function Collection({ scene, atlas, products }: Props & { products: Products }) {
  const plates = useMemo(() => nameplates(products), [products])
  useEffect(() => () => plates.dispose(), [plates])
  const time = useMemo(() => ({ value: 0 }), [])
  useFrame(({ clock }) => {
    time.value = clock.elapsedTime
  })
  const models = useMemo(
    () =>
      products.map((key, i) => {
        const node = scene.getObjectByName(key) as Mesh<BufferGeometry, MeshStandardMaterial>
        const bay = i - 1
        return {
          key,
          x: bay * clothingShop.spacing,
          geometry: node.geometry,
          parameters: {
            uniforms: {
              fabric: { value: node.material.map },
              time,
              bay: { value: bay },
              sunset: { value: key === 'yugiri' },
            },
          },
        }
      }),
    [products, scene, time],
  )
  return (
    <>
      <mesh geometry={plates}>
        <meshBasicMaterial map={atlas} toneMapped={false} />
      </mesh>
      {models.map(({ key, x, geometry, parameters }) => (
        <mesh key={key} name={key} position={[x, 1.41, 0]} geometry={geometry}>
          <shaderMaterial args={[parameters]} vertexShader={vertex} fragmentShader={fragment} side={DoubleSide} />
        </mesh>
      ))}
    </>
  )
}

export function Outfits(props: Props) {
  const { railX, bay } = clothingShop
  return (
    <group position={[railX, 0, shopCenter(bay)]} rotation-y={side}>
      <BoutiqueCycle
        first={<Collection {...props} products={collections[0]} />}
        second={<Collection {...props} products={collections[1]} />}
      />
    </group>
  )
}
